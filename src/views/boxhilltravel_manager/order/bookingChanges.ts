import type { OrderAmount, OrderVO } from '@/api/boxhilltravel_manager/order/types';

/**
 * Free booking changes (holidays#137): client-side previews of what the backend will do.
 *
 * The backend has no "preview" endpoint for these changes, so the price difference shown before
 * confirming is computed here with the same formula the backend uses
 * (HolidaysOrderServiceImpl + RoomPricing on bohilltravel_6.X_prod):
 *   newTotal = unitPrice x travellers + singleRooms x singleSupplement + extrasAmount
 *   difference = newTotal - current totalAmount
 * A positive difference becomes a pending AMENDMENT payment the customer pays themselves (never
 * charged automatically); a negative one is refunded automatically. Removing a traveller is not
 * part of this: it follows the cancellation policy (see the cancellationQuote endpoint).
 */

/** Order statuses that can no longer be changed: completed, cancelled, refunded. */
const NOT_AMENDABLE = [3, 4, 5];

export const isAmendable = (order?: Pick<OrderVO, 'status'>) => order != null && !NOT_AMENDABLE.includes(Number(order.status));

export type PriceOutcome = 'none' | 'payLink' | 'refund';

export interface PricePreview {
  oldTotal: number;
  newTotal: number;
  /** newTotal - oldTotal, rounded to cents. */
  difference: number;
  outcome: PriceOutcome;
}

const num = (value?: OrderAmount | null) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

export const travellerCount = (order: Pick<OrderVO, 'travelerCount'>, fallback = 1) =>
  order.travelerCount == null ? fallback : Number(order.travelerCount);

export const singleRoomCount = (order: Pick<OrderVO, 'singleRooms'>) => Number(order.singleRooms || 0);

/** True when one traveller is left over after single rooms and must share (same-gender pairing). */
export const isOddRoomShare = (travellers: number, singleRooms: number) => (travellers - singleRooms) % 2 === 1;

export const pricePreview = (order: Pick<OrderVO, 'totalAmount' | 'extrasAmount'>, newTotalBeforeExtras: number): PricePreview => {
  const oldTotal = round2(num(order.totalAmount));
  const newTotal = round2(newTotalBeforeExtras + num(order.extrasAmount));
  const difference = round2(newTotal - oldTotal);
  return {
    oldTotal,
    newTotal,
    difference,
    outcome: difference > 0 ? 'payLink' : difference < 0 ? 'refund' : 'none'
  };
};

/** Single rooms need a supplement configured on the order; the backend rejects them otherwise. */
export const singleRoomsUnavailable = (order: Pick<OrderVO, 'singleSupplement'>, singleRooms: number) =>
  singleRooms > 0 && (order.singleSupplement == null || order.singleSupplement === '');

/** Add one traveller at the per-person price the order was booked at (not today's price). */
export const previewAddTraveller = (order: OrderVO): PricePreview => {
  const count = travellerCount(order, 0) + 1;
  return pricePreview(order, num(order.unitPrice) * count + singleRoomCount(order) * num(order.singleSupplement));
};

/** Change the number of single rooms; everything else stays the same. */
export const previewRoomArrangement = (order: OrderVO, singleRooms: number): PricePreview => {
  const count = travellerCount(order);
  return pricePreview(order, num(order.unitPrice) * count + singleRooms * num(order.singleSupplement));
};

export interface DeparturePriceSource {
  salePrice?: OrderAmount | null;
  basePrice?: OrderAmount | null;
}

/** Per-person price on another departure: its sale price, else its base price. */
export const departureUnitPrice = (departure: DeparturePriceSource) =>
  departure.salePrice != null && departure.salePrice !== '' ? num(departure.salePrice) : num(departure.basePrice);

/**
 * Move to another departure: the new departure's per-person price for every traveller. The
 * backend takes the single supplement from the tour's current setting; the order's own
 * supplement is used here, so this is an estimate when the tour's supplement has since changed.
 */
export const previewChangeDeparture = (order: OrderVO, departure: DeparturePriceSource): PricePreview => {
  const count = travellerCount(order);
  return pricePreview(order, departureUnitPrice(departure) * count + singleRoomCount(order) * num(order.singleSupplement));
};

export interface RemovalRoomCheck {
  remaining: number;
  singleRooms: number;
  /** Single rooms were more than the travellers left and are reduced to fit. */
  roomsReduced: boolean;
  /** The remaining travellers no longer pair up evenly. */
  oddRooms: boolean;
}

/** What removing one traveller does to the rooms (same rule as the backend). */
export const removalRoomCheck = (order: OrderVO): RemovalRoomCheck => {
  const remaining = travellerCount(order) - 1;
  const current = singleRoomCount(order);
  const singleRooms = Math.min(current, Math.max(remaining, 0));
  return {
    remaining,
    singleRooms,
    roomsReduced: current > singleRooms,
    oddRooms: remaining > 0 && isOddRoomShare(remaining, singleRooms)
  };
};

/** Seats needed on another departure: the whole party moves. */
export const enoughSeats = (availableCount: number | string | undefined | null, needed: number) =>
  availableCount == null || availableCount === '' ? true : Number(availableCount) >= needed;

/** Booking-change event types (#137) -> i18n keys for the order history. */
export const BOOKING_CHANGE_EVENT_KEYS: Record<string, string> = {
  TRAVELER_REPLACED: 'eventTravelerReplaced',
  TRAVELER_ADDED: 'eventTravelerAdded',
  TRAVELER_REMOVED: 'eventTravelerRemoved',
  DEPARTURE_CHANGED: 'eventDepartureChanged',
  ROOM_ARRANGEMENT_CHANGED: 'eventRoomArrangementChanged',
  DATES_ADJUSTED: 'eventDatesAdjusted'
};
