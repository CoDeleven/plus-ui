import type { OrderVO } from '@/api/boxhilltravel_manager/order/types';
import { isAbandonedCheckout } from '@/views/boxhilltravel_manager/order/orderView';

/** Order statuses used on the home page (same values as the backend). */
export const ORDER_STATUS_PAID = 1;
export const ORDER_STATUS_CONFIRMED = 2;

/** Review waiting for approval (HolidaysReviewServiceImpl.STATUS_PENDING). */
export const REVIEW_STATUS_PENDING = 0;
/** Enquiry nobody has opened yet (CustomerContactUsManageServiceImpl.READ_STATUS_UNREAD). */
export const ENQUIRY_UNREAD = 0;

/** How many days ahead "departing soon" looks. */
export const DEPARTING_SOON_DAYS = 30;
/** Paid / confirmed orders read per status to find departures; more than this is shown as "N+". */
export const DEPARTING_SCAN_LIMIT = 100;

/** Result of one to-do count: shown, hidden (no permission / 403), or failed. */
export type CountResult = { state: 'ok'; count: number; partial?: boolean } | { state: 'hidden' } | { state: 'error' };

/** Error from the request helper that means "no permission" (HTTP 403 or business code 403). */
export const isForbidden = (error: unknown): boolean => {
  if (!error) return false;
  const anyError = error as any;
  if (anyError?.response?.status === 403 || anyError?.code === 403 || anyError?.status === 403) return true;
  const message = String(anyError?.message ?? anyError ?? '');
  return /\b403\b|没有访问权限|没有权限|无权限|do not have permission|no permission|not permitted|forbidden/i.test(message);
};

/** Turn a list call (pageSize 1) into a count, without loading the rows. */
export const settleCount = async (load: () => Promise<{ total?: number } | undefined>): Promise<CountResult> => {
  try {
    const page = await load();
    return { state: 'ok', count: Number(page?.total ?? 0) };
  } catch (error) {
    return isForbidden(error) ? { state: 'hidden' } : { state: 'error' };
  }
};

/** 'YYYY-MM-DD' for a local date. */
export const toDateKey = (date: Date): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** Whole days from `today` to a 'YYYY-MM-DD…' date (negative when in the past), or undefined. */
export const daysUntil = (value: string | undefined, today: Date): number | undefined => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  if (!match) return undefined;
  const target = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target - start) / 86_400_000);
};

/** Paid / confirmed orders whose departure is today or within `days`, soonest first. */
export const departingSoon = (orders: OrderVO[], today: Date, days = DEPARTING_SOON_DAYS): OrderVO[] =>
  orders
    .filter(order => order.status === ORDER_STATUS_PAID || order.status === ORDER_STATUS_CONFIRMED)
    .filter(order => {
      const left = daysUntil(order.departureDate, today);
      return left !== undefined && left >= 0 && left <= days;
    })
    .sort((a, b) => String(a.departureDate).localeCompare(String(b.departureDate)) || Number(a.id) - Number(b.id));

/** Latest orders without unpaid checkouts that were cancelled automatically. */
export const latestRealOrders = (orders: OrderVO[], limit = 10): OrderVO[] =>
  orders.filter(order => !isAbandonedCheckout(order)).slice(0, limit);

/** Count text for a card: "12", or "100+" when the scan hit its limit. */
export const countText = (result: CountResult): string => {
  if (result.state !== 'ok') return '–';
  return result.partial ? `${result.count}+` : String(result.count);
};
