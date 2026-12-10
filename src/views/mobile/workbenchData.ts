import type { DepartureVO } from '@/api/boxhilltravel_manager/departure/types';
import type { OrderTravelerVO, OrderVO } from '@/api/boxhilltravel_manager/order/types';
import { DEPARTURE_STATUS_CANCELLED, sortByDepartureDate } from '@/views/boxhilltravel_manager/departure/departureView';
import { daysFromToday } from '@/views/boxhilltravel_manager/order/orderView';

/** How many days ahead the "Upcoming departures" tab looks. */
export const UPCOMING_DAYS = 60;

/** Order tabs on the workbench: an order status, or a view computed in the browser. */
export type OrderTab =
  | 'paid'
  | 'confirmed'
  | 'departing'
  | 'toMark'
  | 'pending'
  | 'completed'
  | 'cancelled'
  | 'refunded'
  | 'all';

export const ORDER_TABS: OrderTab[] = [
  'paid',
  'confirmed',
  'departing',
  'toMark',
  'pending',
  'completed',
  'cancelled',
  'refunded',
  'all'
];

/** Backend status of a tab, or undefined for the computed / all tabs. */
export const ORDER_TAB_STATUS: Partial<Record<OrderTab, number>> = {
  pending: 0,
  paid: 1,
  confirmed: 2,
  completed: 3,
  cancelled: 4,
  refunded: 5
};

export const isOrderTab = (value: unknown): value is OrderTab => ORDER_TABS.includes(value as OrderTab);

export interface UpcomingDeparture extends DepartureVO {
  tourId?: string | number;
  tourName: string;
  daysLeft: number;
}

/**
 * Departures from today up to `days` ahead, soonest first, with the tour name filled in.
 * Cancelled departures are left out. `tourNames` maps tour id → name (may be incomplete).
 */
export const upcomingDepartures = (
  departures: Array<DepartureVO & { tourId?: string | number }>,
  tourNames: Map<string, string>,
  today: Date,
  days = UPCOMING_DAYS
): UpcomingDeparture[] =>
  sortByDepartureDate(departures)
    .filter(departure => departure.status !== DEPARTURE_STATUS_CANCELLED)
    .map(departure => ({
      ...departure,
      tourName: tourNames.get(String(departure.tourId)) ?? '',
      daysLeft: daysFromToday(departure.departureDate, today) ?? -1
    }))
    .filter(departure => departure.daysLeft >= 0 && departure.daysLeft <= days);

/** Seats left on a departure: the stored count, else capacity minus booked; never below 0. */
export const seatsLeft = (
  departure: Pick<DepartureVO, 'availableCount' | 'maxCapacity' | 'bookedCount'>
): number | undefined => {
  if (departure.availableCount !== undefined && departure.availableCount !== null)
    return Math.max(0, Number(departure.availableCount));
  if (departure.maxCapacity === undefined || departure.maxCapacity === null) return undefined;
  return Math.max(0, Number(departure.maxCapacity) - Number(departure.bookedCount || 0));
};

/** Orders found by order number and by customer, without duplicates, newest first. */
export const mergeOrderResults = (...lists: OrderVO[][]): OrderVO[] => {
  const seen = new Set<string>();
  const merged: OrderVO[] = [];
  for (const order of lists.flat()) {
    const key = String(order.id);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(order);
  }
  return merged.toSorted(
    (a, b) => String(b.createTime ?? '').localeCompare(String(a.createTime ?? '')) || Number(b.id) - Number(a.id)
  );
};

/** tel: link for a phone number, or '' when it has no digits. */
export const telLink = (phone?: string): string => {
  const raw = String(phone ?? '').trim();
  const digits = raw.replace(/[^\d+]/g, '');
  if (!/\d{3,}/.test(digits)) return '';
  return `tel:${digits.startsWith('+') ? '+' + digits.slice(1).replace(/\+/g, '') : digits.replace(/\+/g, '')}`;
};

/** "Mr John Smith". */
export const travellerName = (
  traveller: Pick<OrderTravelerVO, 'title' | 'firstName' | 'middleName' | 'lastName'>
): string =>
  [traveller.title, traveller.firstName, traveller.middleName, traveller.lastName]
    .map(part => String(part ?? '').trim())
    .filter(Boolean)
    .join(' ') || '-';

/** The customer's name on an order: contact name, else account name, else email. */
export const orderCustomer = (order: Pick<OrderVO, 'contactName' | 'customerUsername' | 'customerEmail'>): string =>
  order.contactName?.trim() || order.customerUsername?.trim() || order.customerEmail?.trim() || '-';

/** Best email to contact the customer of an order. */
export const orderEmail = (order: Pick<OrderVO, 'contactEmail' | 'customerEmail'>): string =>
  order.contactEmail?.trim() || order.customerEmail?.trim() || '';
