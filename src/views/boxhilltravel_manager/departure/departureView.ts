/** Departure statuses (same values as the backend). */
export const DEPARTURE_STATUS_AVAILABLE = 1;
export const DEPARTURE_STATUS_FULL = 2;
export const DEPARTURE_STATUS_ENDED = 3;
export const DEPARTURE_STATUS_CANCELLED = 4;

/** Bookings close this many days before departure: leaves on the 15th → the 8th is the last day to book. */
export const BOOKING_CUTOFF_DAYS = 7;
/** The backend counts booking and cancellation days in this timezone. */
const BOOKING_TIME_ZONE = 'America/New_York';

/** Today (yyyy-mm-dd) as the booking system counts it. */
export const bookingToday = (now: Date = new Date()): string => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: BOOKING_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

export type DepartureState = 'available' | 'full' | 'ended' | 'cancelled' | 'salesClosed' | 'cutoff';

/** Element Plus tag colour for each state. */
export const DEPARTURE_STATE_TAG: Record<DepartureState, 'success' | 'warning' | 'info' | 'danger'> = {
  available: 'success',
  full: 'warning',
  ended: 'info',
  cancelled: 'danger',
  salesClosed: 'warning',
  cutoff: 'info'
};

/**
 * What the website does with this date today: a date that has passed counts as Ended, and an
 * Available date that stopped sales or leaves in under 7 days counts as closed. Undefined when the
 * status is unknown.
 */
export const departureState = (
  row: { status?: number | string; departureDate?: string; salesClosed?: boolean },
  today: string = bookingToday()
): DepartureState | undefined => {
  const status = Number(row.status);
  if (status === DEPARTURE_STATUS_CANCELLED) return 'cancelled';
  if (status === DEPARTURE_STATUS_ENDED) return 'ended';
  const day = dayNumber(row.departureDate);
  const todayNumber = dayNumber(today);
  if (day !== undefined && todayNumber !== undefined && day < todayNumber) return 'ended';
  if (status === DEPARTURE_STATUS_FULL) return 'full';
  if (status !== DEPARTURE_STATUS_AVAILABLE) return undefined;
  if (row.salesClosed) return 'salesClosed';
  if (day !== undefined && todayNumber !== undefined && day - todayNumber < BOOKING_CUTOFF_DAYS) return 'cutoff';
  return 'available';
};

const dayNumber = (value?: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value ?? ''));
  if (!match) return undefined;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 86_400_000;
};

/**
 * Days of a trip counted the way the tour editor does: departure and return day both count
 * (12 Mar → 23 Mar is 12 days). Undefined when a date is missing or the return is before the departure.
 */
export const tripDays = (departureDate?: string, returnDate?: string): number | undefined => {
  const from = dayNumber(departureDate);
  const to = dayNumber(returnDate);
  if (from === undefined || to === undefined || to < from) return undefined;
  return Math.round(to - from) + 1;
};

/** True when the departure date is before today (local date). */
export const isPastDeparture = (departureDate: string | undefined, today: Date): boolean => {
  const day = dayNumber(departureDate);
  if (day === undefined) return false;
  return day < Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86_400_000;
};

/** Soonest departure first; rows without a date last. */
export const sortByDepartureDate = <T extends { departureDate?: string; id?: string | number }>(rows: T[]): T[] =>
  rows.toSorted((a, b) => {
    const da = dayNumber(a.departureDate);
    const db = dayNumber(b.departureDate);
    if (da === undefined && db === undefined) return Number(a.id) - Number(b.id);
    if (da === undefined) return 1;
    if (db === undefined) return -1;
    return da - db || Number(a.id) - Number(b.id);
  });

/**
 * Sale price as a share of the base price, in whole percent: 85 means the customer pays 85 %
 * (15 % off). Undefined when a price is missing or the base price is not above 0.
 */
export const payPercent = (basePrice?: number | string, salePrice?: number | string): number | undefined => {
  if (basePrice === undefined || basePrice === null || basePrice === '') return undefined;
  if (salePrice === undefined || salePrice === null || salePrice === '') return undefined;
  const base = Number(basePrice);
  const sale = Number(salePrice);
  if (!Number.isFinite(base) || !Number.isFinite(sale) || base <= 0) return undefined;
  return Math.round((sale / base) * 100);
};

export type DiscountText =
  | { kind: 'none' }
  | { kind: 'off'; off: number; zhe: string }
  | { kind: 'above'; above: number }
  | undefined;

/**
 * How to show a discount: "15% off" in English, "85折（省15%）" in Chinese.
 * `zhe` is the Chinese 折 number: 85 → "85", 90 → "9".
 */
export const discountOf = (basePrice?: number | string, salePrice?: number | string): DiscountText => {
  const pay = payPercent(basePrice, salePrice);
  if (pay === undefined) return undefined;
  if (pay === 100) return { kind: 'none' };
  if (pay > 100) return { kind: 'above', above: pay - 100 };
  return { kind: 'off', off: 100 - pay, zhe: pay % 10 === 0 ? String(pay / 10) : String(pay) };
};

export interface DepartureDraft {
  departureDate?: string;
  returnDate?: string;
  maxCapacity?: number;
  minCapacity?: number;
  basePrice?: number;
  salePrice?: number;
}

/**
 * Checks on the departure form. Returns i18n keys per field; empty when all is fine.
 * A sale price above the base price is not an error (see `salePriceAboveBase`).
 */
export const departureErrors = (draft: DepartureDraft): Partial<Record<keyof DepartureDraft, string>> => {
  const errors: Partial<Record<keyof DepartureDraft, string>> = {};
  const from = dayNumber(draft.departureDate);
  const to = dayNumber(draft.returnDate);
  if (from !== undefined && to !== undefined && to < from) errors.returnDate = 'returnBeforeDeparture';
  const max = draft.maxCapacity;
  const min = draft.minCapacity;
  if (max !== undefined && max !== null && !(Number(max) >= 1)) errors.maxCapacity = 'capacityAtLeastOne';
  if (min !== undefined && min !== null) {
    if (Number(min) < 0) errors.minCapacity = 'minCapacityNotNegative';
    else if (max !== undefined && max !== null && Number(min) > Number(max)) errors.minCapacity = 'minCapacityAboveMax';
  }
  if (draft.basePrice !== undefined && draft.basePrice !== null && Number(draft.basePrice) < 0) errors.basePrice = 'priceNotNegative';
  if (draft.salePrice !== undefined && draft.salePrice !== null && Number(draft.salePrice) < 0) errors.salePrice = 'priceNotNegative';
  return errors;
};

/** Sale price higher than the base price (allowed, but worth a warning). */
export const salePriceAboveBase = (draft: DepartureDraft): boolean => {
  const pay = payPercent(draft.basePrice, draft.salePrice);
  return pay !== undefined && Number(draft.salePrice) > Number(draft.basePrice);
};

export interface DepartureBookings {
  orders: number;
  travellers: number;
}

/**
 * Adds up the active orders and travellers the backend returns with each departure (GET /{id}).
 * Undefined when any departure could not be read or the backend did not return the counts.
 */
export const sumDepartureBookings = (
  details: Array<{ activeOrderCount?: number | null; activeTravelerCount?: number | null } | undefined>
): DepartureBookings | undefined => {
  let orders = 0;
  let travellers = 0;
  for (const detail of details) {
    if (!detail || detail.activeOrderCount == null) return undefined;
    orders += Number(detail.activeOrderCount) || 0;
    travellers += Number(detail.activeTravelerCount) || 0;
  }
  return { orders, travellers };
};
