/**
 * Progress of a booked order in five steps, each with what is still missing in plain words:
 * trip details complete, balance paid, suppliers booked, final confirmation released, documents
 * sent. Deadlines (owner, 2026-12-21): passport details 30 days before departure; flights, food,
 * health, room type and contacts 25 days; final confirmation released 7 days before (warning from 9).
 * Pure functions: the list, the detail strip, the WhatsApp messages and the mock all use them.
 */
import type { Translate } from '../resource/costing';
import { plainT } from '../resource/costing';
import type { BookingCountsVO, OrderTripDetailsVO, OrderTripVO, TravelLegVO, TravellerTripVO, TripChangeVO } from './types';

export const PASSPORT_DAYS_BEFORE = 30;
/**
 * Customers cannot change saved trip details from this many days before departure (empty items can
 * still be filled once; staff can always edit and can move the date). Owner, 2026-12-21: 25 days.
 */
export const EDIT_UNTIL_DAYS_BEFORE = 25;
/** Flights, food, health, room type and contacts */
export const FLIGHTS_DAYS_BEFORE = 25;
export const DETAILS_DAYS_BEFORE = 25;
/** Final trip confirmation promised about 7 days before departure; staff are warned from 9 days */
export const RELEASE_DAYS_BEFORE = 7;
export const RELEASE_WARN_DAYS_BEFORE = 9;

const DAY = 86_400_000;
const utc = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));

export const addDays = (date: string, days: number): string => new Date(utc(date) + days * DAY).toISOString().slice(0, 10);
/** Whole days from a to b (b later = positive) */
export const daysFrom = (a: string, b: string): number => Math.round((utc(b) - utc(a)) / DAY);

export const tripDeadlines = (departureDate?: string) => {
  const dep = String(departureDate || '').slice(0, 10);
  return dep
    ? { passport: addDays(dep, -PASSPORT_DAYS_BEFORE), flights: addDays(dep, -FLIGHTS_DAYS_BEFORE), details: addDays(dep, -DETAILS_DAYS_BEFORE), release: addDays(dep, -RELEASE_DAYS_BEFORE) }
    : { passport: undefined, flights: undefined, details: undefined, release: undefined };
};

/** The saved edit cut-off, else departure − 25 days */
export const editUntilOf = (departureDate?: string, saved?: string): string | undefined => {
  if (saved) return saved;
  const dep = String(departureDate || '').slice(0, 10);
  return dep ? addDays(dep, -EDIT_UNTIL_DAYS_BEFORE) : undefined;
};

export type MissingKind = 'PASSPORT' | 'ARRIVAL' | 'DEPARTURE' | 'FOOD' | 'HEALTH' | 'ROOM' | 'CONTACT' | 'EMERGENCY';

export interface MissingItem {
  kind: MissingKind;
  /** Travellers it is missing for (empty for order-wide items) */
  names: string[];
  due?: string;
  late: boolean;
}

export interface TravellerName {
  travelerNo: number;
  name: string;
}

const legGiven = (leg?: TravelLegVO) => !!(leg?.date && (leg.number || leg.mode === 'OTHER'));

/** Travellers of the order with the details entered for them (details for removed travellers are dropped) */
export const travellersWithDetails = (names: TravellerName[], details?: OrderTripDetailsVO | null): TravellerTripVO[] => {
  const saved = new Map((details?.travellers || []).map(t => [Number(t.travelerNo), t]));
  const list = names.length ? names : (details?.travellers || []).map(t => ({ travelerNo: t.travelerNo, name: t.name || `#${t.travelerNo}` }));
  return list.map(n => ({ passportStatus: 'MISSING', ...saved.get(Number(n.travelerNo)), travelerNo: n.travelerNo, name: n.name }));
};

/** What the customer still has to enter, grouped by kind, with the deadline */
export const missingDetails = (names: TravellerName[], details: OrderTripDetailsVO | null | undefined, departureDate: string | undefined, today: string): MissingItem[] => {
  const travellers = travellersWithDetails(names, details);
  const due = tripDeadlines(departureDate);
  const late = (date?: string) => !!date && today > date;
  const items: MissingItem[] = [];
  const add = (kind: MissingKind, who: TravellerTripVO[], deadline?: string) => {
    if (who.length) items.push({ kind, names: who.map(t => t.name || `#${t.travelerNo}`), due: deadline, late: late(deadline) });
  };
  add('PASSPORT', travellers.filter(t => t.passportStatus === 'MISSING'), due.passport);
  add('ARRIVAL', travellers.filter(t => !t.ownArrival && !legGiven(t.arrival)), due.flights);
  add('DEPARTURE', travellers.filter(t => !t.ownDeparture && !legGiven(t.departure)), due.flights);
  add('FOOD', travellers.filter(t => !t.diet), due.details);
  // Health and mobility: answered when either is given ('' = "nothing to tell")
  add('HEALTH', travellers.filter(t => (t.health === undefined || t.health === null) && !t.mobility), due.details);
  const order = (kind: MissingKind) => items.push({ kind, names: [], due: due.details, late: late(due.details) });
  if (!details?.roomType) order('ROOM');
  if (!details?.contactWhileTravelling?.phone) order('CONTACT');
  if (!details?.emergencyContact?.name || !details.emergencyContact.phone) order('EMERGENCY');
  return items;
};

/** "Passport details: Anna Lee, Tom Lee (due 2027-02-01, 3 days late)" */
export const missingText = (item: MissingItem, today: string, t: Translate = plainT): string => {
  const names = item.names.join(', ');
  const what = t(`tpMiss${item.kind}`);
  const who = names ? `${what}: ${names}` : what;
  if (!item.due) return who;
  const days = daysFrom(item.due, today);
  if (item.late) return `${who} (${t('tpLate', { due: item.due, days })})`;
  return `${who} (${t('tpDue', { due: item.due, days: -days })})`;
};

export type StepKey = 'DETAILS' | 'BALANCE' | 'SUPPLIERS' | 'CONFIRMATION' | 'DOCUMENTS';
export type StepState = 'done' | 'todo' | 'late' | 'na';

export interface TripStep {
  key: StepKey;
  state: StepState;
  /** Plain words: what is missing (empty when done) */
  missing: string[];
  /** Short status under the step name */
  summary: string;
}

export interface ProgressOrder {
  status?: number;
  departureDate?: string;
  totalAmount?: number | string;
  paidAmount?: number | string;
  refundedAmount?: number | string;
  currency?: string;
  travelers?: Array<{ travelerNo: number; firstName?: string; lastName?: string }>;
}

/** Order statuses that have a trip to prepare: paid, confirmed, completed */
export const TRIP_STATUSES = [1, 2, 3];

export const travellerNames = (order: ProgressOrder): TravellerName[] =>
  (order.travelers || []).toSorted((a, b) => a.travelerNo - b.travelerNo).map(tr => ({ travelerNo: tr.travelerNo, name: `${tr.firstName || ''} ${tr.lastName || ''}`.trim() || `#${tr.travelerNo}` }));

export const balanceDue = (order: ProgressOrder): number => Math.max(0, Math.round((Number(order.totalAmount || 0) - Number(order.paidAmount || 0)) * 100) / 100);

export const openChanges = (details?: OrderTripDetailsVO | null): TripChangeVO[] => (details?.changes || []).filter(c => !c.acknowledgedAt);

const money = (amount: number, currency?: string) => {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD' }).format(amount);
  } catch {
    return `${currency || ''} ${amount.toFixed(2)}`.trim();
  }
};

const bookingMissing = (b: BookingCountsVO, t: Translate): string[] => {
  if (!b.total) return [t('tpBookingNotSaved')];
  const out: string[] = [];
  if (b.toBook) out.push(t('tpToBook', { n: b.toBook }));
  if (b.requested) out.push(t('tpRequested', { n: b.requested }));
  return out;
};

export const computeProgress = (order: ProgressOrder, trip: Omit<OrderTripVO, 'orderId'> | null | undefined, today: string, t: Translate = plainT): TripStep[] => {
  const keys: StepKey[] = ['DETAILS', 'BALANCE', 'SUPPLIERS', 'CONFIRMATION', 'DOCUMENTS'];
  if (!TRIP_STATUSES.includes(Number(order.status))) return keys.map(key => ({ key, state: 'na', missing: [], summary: '-' }));
  const steps: TripStep[] = [];

  const missing = missingDetails(travellerNames(order), trip?.details, order.departureDate, today);
  steps.push({
    key: 'DETAILS',
    state: !missing.length ? 'done' : missing.some(m => m.late) ? 'late' : 'todo',
    missing: missing.map(m => missingText(m, today, t)),
    summary: !missing.length ? t('tpComplete') : t('tpItemsMissing', { n: missing.length })
  });

  const due = balanceDue(order);
  steps.push({ key: 'BALANCE', state: due > 0 ? 'todo' : 'done', missing: due > 0 ? [t('tpBalanceDue', { amount: money(due, order.currency) })] : [], summary: due > 0 ? money(due, order.currency) : t('tpPaid') });

  const booking = trip?.booking || { total: 0, toBook: 0, requested: 0, confirmed: 0 };
  const resend = Number(trip?.docsToResend || 0);
  const booked = booking.total > 0 && booking.confirmed === booking.total && !resend;
  const supplierMissing = [...(booking.total > 0 && booking.confirmed === booking.total ? [] : bookingMissing(booking, t)), ...(resend ? [t('tpDocsResend', { n: resend })] : [])];
  steps.push({ key: 'SUPPLIERS', state: booked ? 'done' : 'todo', missing: supplierMissing, summary: booking.total ? `${booking.confirmed}/${booking.total}` : '-' });

  const released = trip?.confirmation?.releasedAt;
  const releaseDue = tripDeadlines(order.departureDate).release;
  const releaseIn = releaseDue ? daysFrom(today, releaseDue) : undefined;
  const releaseLate = !released && releaseIn !== undefined && releaseIn < 0;
  const releaseSoon = !released && releaseIn !== undefined && releaseIn >= 0 && releaseIn <= RELEASE_WARN_DAYS_BEFORE - RELEASE_DAYS_BEFORE;
  const releaseWords = releaseLate ? [t('tpReleaseLate', { due: releaseDue, days: -Number(releaseIn) })] : releaseSoon ? [t('tpReleaseBy', { due: releaseDue, days: releaseIn })] : [t('tpNotReleased')];
  steps.push({ key: 'CONFIRMATION', state: released ? 'done' : releaseLate ? 'late' : 'todo', missing: released ? [] : releaseWords, summary: released ? String(released).slice(0, 10) : t('tpNotYet') });

  steps.push({ key: 'DOCUMENTS', state: trip?.documentsSentAt ? 'done' : 'todo', missing: trip?.documentsSentAt ? [] : [t('tpDocsNotSent')], summary: trip?.documentsSentAt ? String(trip.documentsSentAt).slice(0, 10) : t('tpNotYet') });
  return steps;
};

/** Filters of the order list ("show orders where …") */
export type ProgressFilter = 'DETAILS_MISSING' | 'DETAILS_LATE' | 'BALANCE_DUE' | 'TO_BOOK' | 'NOT_RELEASED' | 'DOCS_NOT_SENT' | 'CHANGED' | 'ALL_DONE';
export const PROGRESS_FILTERS: ProgressFilter[] = ['DETAILS_MISSING', 'DETAILS_LATE', 'BALANCE_DUE', 'TO_BOOK', 'NOT_RELEASED', 'DOCS_NOT_SENT', 'CHANGED', 'ALL_DONE'];

export const matchesProgressFilter = (filter: ProgressFilter | undefined, steps: TripStep[], changes: number): boolean => {
  if (!filter) return true;
  const state = (key: StepKey) => steps.find(s => s.key === key)?.state;
  if (state('DETAILS') === 'na') return false;
  switch (filter) {
    case 'DETAILS_MISSING':
      return state('DETAILS') !== 'done';
    case 'DETAILS_LATE':
      return state('DETAILS') === 'late';
    case 'BALANCE_DUE':
      return state('BALANCE') !== 'done';
    case 'TO_BOOK':
      return state('SUPPLIERS') !== 'done';
    case 'NOT_RELEASED':
      return state('CONFIRMATION') !== 'done';
    case 'DOCS_NOT_SENT':
      return state('DOCUMENTS') !== 'done';
    case 'CHANGED':
      return changes > 0;
    case 'ALL_DONE':
      return steps.every(s => s.state === 'done') && changes === 0;
    default:
      return true;
  }
};

/* ---------------- changes after booking ---------------- */

/** "VN 254 · 2027-03-02 14:35 · HAN T2" */
export const legText = (leg?: TravelLegVO, own?: boolean): string => {
  if (own) return 'own arrangements';
  if (!leg || (!leg.number && !leg.date)) return '';
  return [leg.number, [leg.date, leg.time].filter(Boolean).join(' '), [leg.place, leg.terminal].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
};

/**
 * Differences between two versions of the trip details that matter to suppliers (flights, food,
 * health, mobility, room, contact). The backend records these when the customer saves after an
 * item of the to-book list was requested or confirmed; staff see "changed since booked".
 */
export const diffTripDetails = (before: OrderTripDetailsVO | null | undefined, after: OrderTripDetailsVO, by: 'CUSTOMER' | 'STAFF', at: string, byName?: string): TripChangeVO[] => {
  const changes: TripChangeVO[] = [];
  const push = (field: string, label: string, oldValue?: string, newValue?: string) => {
    if ((oldValue || '') !== (newValue || '')) changes.push({ field, label, oldValue: oldValue || '', newValue: newValue || '', changedAt: at, changedBy: by, changedByName: byName });
  };
  const old = new Map((before?.travellers || []).map(t => [Number(t.travelerNo), t]));
  after.travellers.forEach(tr => {
    const prev = old.get(Number(tr.travelerNo));
    const who = tr.name || `#${tr.travelerNo}`;
    push(`traveller.${tr.travelerNo}.arrival`, `Arrival: ${who}`, legText(prev?.arrival, prev?.ownArrival), legText(tr.arrival, tr.ownArrival));
    push(`traveller.${tr.travelerNo}.departure`, `Departure: ${who}`, legText(prev?.departure, prev?.ownDeparture), legText(tr.departure, tr.ownDeparture));
    push(`traveller.${tr.travelerNo}.diet`, `Food: ${who}`, [prev?.diet, prev?.allergies].filter(Boolean).join(', '), [tr.diet, tr.allergies].filter(Boolean).join(', '));
    push(`traveller.${tr.travelerNo}.mobility`, `Health and mobility: ${who}`, [prev?.health, prev?.mobility].filter(Boolean).join(', '), [tr.health, tr.mobility].filter(Boolean).join(', '));
  });
  push('roomType', 'Room type', [before?.roomType, before?.roomNote].filter(Boolean).join(', '), [after.roomType, after.roomNote].filter(Boolean).join(', '));
  push('contactWhileTravelling', 'Contact while travelling', before?.contactWhileTravelling?.phone, after.contactWhileTravelling?.phone);
  return changes;
};

/** Is it a change of flights / trains (transfers must be checked)? */
export const isTransferChange = (change: TripChangeVO) => /\.(arrival|departure)$/.test(change.field);
