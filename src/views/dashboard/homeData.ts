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

/**
 * UTC offset of the backend clock. The API sends times as 'YYYY-MM-DD HH:mm:ss' without a zone
 * (Java LocalDateTime); the live server runs on UTC+8 (its Spring error responses carry
 * "+08:00"). Reading those strings as browser-local time puts them hours off for staff in
 * other zones (e.g. UTC+7 shows a new message as "just now" for an hour, UTC+11 makes it 3 h old).
 */
export const SERVER_UTC_OFFSET = '+08:00';

/** Epoch ms of a server time string, or NaN. A string that already has a zone keeps it. */
export const parseServerTime = (value?: string): number => {
  const text = String(value ?? '').trim();
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}:?\d{2})?$/.exec(text);
  if (!match) return Number.NaN;
  return new Date(`${match[1]}T${match[2]}${match[3] ?? SERVER_UTC_OFFSET}`).getTime();
};

export type RelativeTime = { unit: 'now' | 'minutes' | 'hours' | 'days'; n: number } | { unit: 'date'; text: string } | undefined;

/** How long ago a server time was: minutes / hours / days (under 7), else the date. */
export const relativeServerTime = (value: string | undefined, now: number): RelativeTime => {
  if (!value) return undefined;
  const time = parseServerTime(value);
  if (Number.isNaN(time)) return { unit: 'date', text: value };
  const minutes = Math.floor((now - time) / 60_000);
  if (minutes < 1) return { unit: 'now', n: 0 };
  if (minutes < 60) return { unit: 'minutes', n: minutes };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { unit: 'hours', n: hours };
  const days = Math.floor(hours / 24);
  if (days < 7) return { unit: 'days', n: days };
  return { unit: 'date', text: value.slice(0, 10) };
};

/**
 * One-line preview of a customer message. Website forms send several lines (the quote form
 * starts with a fixed "Free tailor-made quote request" heading); join the useful lines with " · ".
 */
export const messagePreview = (message?: string, maxLength = 160): string => {
  const lines = String(message ?? '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .filter(line => !/^free tailor-made quote request$/i.test(line));
  const text = lines.join(' · ');
  return text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text;
};

/** Who sent a message: name, else email, else phone. */
export const enquirySender = (item: { fullName?: string; emailAddress?: string; phoneNumber?: string }): string =>
  item.fullName?.trim() || item.emailAddress?.trim() || item.phoneNumber?.trim() || '-';
