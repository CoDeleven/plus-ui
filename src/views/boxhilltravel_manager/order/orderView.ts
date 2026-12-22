import type { OrderExtraVO, OrderVO } from '@/api/boxhilltravel_manager/order/types';

export const ORDER_STATUS_CANCELLED = 4;

/** Unpaid checkout that the system cancelled after the payment deadline (status 4, nothing paid). */
export const isAbandonedCheckout = (order: Pick<OrderVO, 'status' | 'paidAmount'>) =>
  order.status === ORDER_STATUS_CANCELLED && !(Number(order.paidAmount) > 0);

export interface ExtraDates {
  baseDate?: string;
  requestedDate?: string;
}

export const parseExtraDates = (extra: Pick<OrderExtraVO, 'metadata'>): ExtraDates => {
  if (!extra.metadata) return {};
  try {
    const value = JSON.parse(extra.metadata);
    if (!value || typeof value !== 'object') return {};
    return {
      baseDate: typeof value.baseDate === 'string' ? value.baseDate : undefined,
      requestedDate: typeof value.requestedDate === 'string' ? value.requestedDate : undefined
    };
  } catch {
    return {};
  }
};

/** i18n key for a known extra type, or undefined for unknown types. */
export const extraTypeKey = (extraType?: string) => {
  if (extraType === 'TRAVEL_ARRIVE_EARLIER') return 'arriveEarlier';
  if (extraType === 'TRAVEL_DEPART_LATER') return 'departLater';
  return undefined;
};

const toDate = (value?: string) => {
  if (!value) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return undefined;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
};

export type PassportExpiryState = 'missing' | 'expiresSoon' | 'ok' | 'unknown';

/**
 * A passport should be valid for at least 6 months after the trip ends.
 * Uses the return date, or the departure date when no return date is known.
 */
export const passportExpiryState = (expiry?: string, returnDate?: string, departureDate?: string): PassportExpiryState => {
  const expiryDate = toDate(expiry);
  if (!expiryDate) return 'missing';
  const tripEnd = toDate(returnDate) || toDate(departureDate);
  if (!tripEnd) return 'unknown';
  const limit = new Date(tripEnd.getFullYear(), tripEnd.getMonth() + 6, tripEnd.getDate());
  return expiryDate < limit ? 'expiresSoon' : 'ok';
};

const GENDER_KEYS: Record<string, string> = { MALE: 'genderMale', FEMALE: 'genderFemale', OTHER: 'genderOther' };

/** Traveller gender (MALE / FEMALE / OTHER) in the admin language; '-' when the booking has none. */
export const genderLabel = (value: string | undefined, bt: (key: string) => string) => {
  const key = GENDER_KEYS[String(value || '').trim().toUpperCase()];
  return key ? bt(key) : value || '-';
};

export const maskPassport = (value?: string) => {
  const text = String(value || '').trim();
  if (!text) return '';
  if (text.length <= 4) return '•'.repeat(text.length);
  return text.slice(0, 2) + '•'.repeat(text.length - 4) + text.slice(-2);
};

/** wa.me link for a phone in international format, or '' when the number cannot be used. */
export const whatsappLink = (phone?: string) => {
  const raw = String(phone || '').trim();
  if (!raw) return '';
  let digits = raw.replace(/\D/g, '');
  if (raw.startsWith('+')) {
    // already international
  } else if (digits.startsWith('00')) {
    digits = digits.slice(2);
  } else if (digits.startsWith('0')) {
    // local number without country code
    return '';
  }
  if (digits.length < 8 || digits.length > 15) return '';
  return `https://wa.me/${digits}`;
};

const csvCell = (value: unknown) => {
  let text = value === undefined || value === null ? '' : String(value);
  // Stop spreadsheet apps from treating cell text as a formula.
  if (/^[=@\t\r]/.test(text) || /^[+-][^\d\s]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const buildCsv = (header: string[], rows: unknown[][]) =>
  // BOM so Excel opens UTF-8 (Chinese names) correctly.
  '﻿' + [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');

export const ORDER_STATUS_PENDING = 0;
export const ORDER_STATUS_PAID = 1;
export const ORDER_STATUS_CONFIRMED = 2;
export const ORDER_STATUS_COMPLETED = 3;

/** Whole days from `today` to a 'YYYY-MM-DD…' date (negative when in the past), or undefined. */
export const daysFromToday = (value: string | undefined, today: Date): number | undefined => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  if (!match) return undefined;
  const target = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target - start) / 86_400_000);
};

/** Paid or confirmed: the only orders that can be marked as traveled. */
export const isTravelling = (order: Pick<OrderVO, 'status'>) =>
  order.status === ORDER_STATUS_PAID || order.status === ORDER_STATUS_CONFIRMED;

/** Paid / confirmed order whose return date has passed: back from the trip, still to be marked as traveled. */
export const isBackFromTrip = (order: Pick<OrderVO, 'status' | 'returnDate'>, today: Date) => {
  const days = daysFromToday(order.returnDate, today);
  return isTravelling(order) && days !== undefined && days < 0;
};

/**
 * When "Mark traveled" may be offered for an order:
 * - 'hidden': not paid / confirmed, or the trip has not ended yet (before the return date);
 * - 'ok': on or after the return date;
 * - 'noDate': no return date known, so ask for a strong confirmation.
 */
export const markTraveledState = (order: Pick<OrderVO, 'status' | 'returnDate'>, today: Date): 'hidden' | 'ok' | 'noDate' => {
  if (!isTravelling(order)) return 'hidden';
  const days = daysFromToday(order.returnDate, today);
  if (days === undefined) return 'noDate';
  return days <= 0 ? 'ok' : 'hidden';
};

/** Days ahead in which missing passport details need chasing (same as the backend's urgent window). */
export const PASSPORT_URGENT_DAYS = 60;

/**
 * Paid, confirmed or deposit-paid order departing within `days` (today included) whose travellers'
 * passport details are not all on file. Uses `passportComplete` from the order list.
 */
export const needsPassportDetails = (
  order: Pick<OrderVO, 'status' | 'departureDate' | 'passportComplete'>,
  today: Date,
  days = PASSPORT_URGENT_DAYS
) => {
  if (![ORDER_STATUS_PAID, ORDER_STATUS_CONFIRMED, ORDER_STATUS_DEPOSIT_PAID].includes(Number(order.status))) return false;
  if (order.passportComplete !== false) return false;
  const left = daysFromToday(order.departureDate, today);
  return left !== undefined && left >= 0 && left <= days;
};

/** Orders missing passport details, the soonest departure first. */
export const missingPassports = (orders: OrderVO[], today: Date, days = PASSPORT_URGENT_DAYS): OrderVO[] =>
  orders
    .filter(order => needsPassportDetails(order, today, days))
    .toSorted((a, b) => String(a.departureDate).localeCompare(String(b.departureDate)) || Number(a.id) - Number(b.id));

/** Back-from-trip orders, the longest-returned first. */
export const backFromTrip = (orders: OrderVO[], today: Date): OrderVO[] =>
  orders
    .filter(order => isBackFromTrip(order, today))
    .sort((a, b) => String(a.returnDate).localeCompare(String(b.returnDate)) || Number(a.id) - Number(b.id));

/** i18n key for a refund reason code the system writes, or undefined for free text typed by staff. */
export const refundReasonKey = (reason?: string) => {
  const code = String(reason ?? '').trim();
  if (code === 'LATE_PAYMENT_AFTER_EXPIRATION') return 'refundReasonLatePayment';
  if (code === 'CUSTOMER_REQUEST') return 'refundReasonCustomerRequest';
  return undefined;
};

export interface AllPagesResult<T> {
  rows: T[];
  total: number;
  /** false when the row limit stopped the reading early */
  complete: boolean;
}

/**
 * Read every page of a list API (the admin APIs page their results), up to `maxRows`.
 * `load` gets the page number and size and returns that page.
 */
export const fetchAllPages = async <T>(
  load: (pageNum: number, pageSize: number) => Promise<{ rows?: T[]; total?: number } | undefined>,
  { pageSize = 100, maxRows = 5000 }: { pageSize?: number; maxRows?: number } = {}
): Promise<AllPagesResult<T>> => {
  const rows: T[] = [];
  let total = 0;
  for (let pageNum = 1; ; pageNum++) {
    const page = await load(pageNum, pageSize);
    const pageRows = page?.rows ?? [];
    total = Number(page?.total ?? 0);
    rows.push(...pageRows);
    if (pageRows.length < pageSize || rows.length >= total) return { rows, total, complete: true };
    if (rows.length >= maxRows) return { rows, total, complete: false };
  }
};

type ContactPreference = Pick<
  OrderVO,
  'contactMessagingApp' | 'contactMessagingAppName' | 'contactMessagingId' | 'contactPreferredMethod'
>;

const MESSAGING_APP_KEYS: Record<string, string> = {
  WHATSAPP: 'appWhatsApp',
  WECHAT: 'appWeChat',
  TELEGRAM: 'appTelegram',
  LINE: 'appLine',
  VIBER: 'appViber',
  OTHER: 'appOther'
};

const PREFERRED_METHOD_KEYS: Record<string, string> = {
  EMAIL: 'contactMethodEmail',
  PHONE: 'contactMethodPhone',
  WHATSAPP: 'appWhatsApp',
  WECHAT: 'appWeChat'
};

const upper = (value?: string) => String(value || '').trim().toUpperCase();

/** Display name of the customer's messaging app ('' when none). For OTHER, the name the customer typed. */
export const messagingAppLabel = (order: ContactPreference, bt: (key: string) => string) => {
  const app = upper(order.contactMessagingApp);
  if (!app) return '';
  const customName = String(order.contactMessagingAppName || '').trim();
  if (app === 'OTHER' && customName) return customName;
  const key = MESSAGING_APP_KEYS[app];
  return key ? bt(key) : customName || app;
};

/** Messaging app label + ID, or undefined when the customer gave no messaging contact. */
export const messagingContact = (order: ContactPreference, bt: (key: string) => string) => {
  const id = String(order.contactMessagingId || '').trim();
  const label = messagingAppLabel(order, bt);
  if (!id || !label) return undefined;
  const link = upper(order.contactMessagingApp) === 'WHATSAPP' ? whatsappLink(id) : '';
  return { label, id, link };
};

/** "WhatsApp" / "Email" / "Phone call"…; '' when the order has no preference stored. */
export const preferredContactLabel = (order: ContactPreference, bt: (key: string) => string) => {
  const method = upper(order.contactPreferredMethod);
  if (!method) return '';
  if (method === 'OTHER_APP') return messagingAppLabel(order, bt) || bt('appOther');
  const key = PREFERRED_METHOD_KEYS[method];
  return key ? bt(key) : method;
};

/** Deposit paid, balance still to pay (holidays#136). */
export const ORDER_STATUS_DEPOSIT_PAID = 6;

/**
 * Days ahead that count as "balance due soon". Mirrors the backend default
 * (holidays.deposit.first-reminder-days = 14) that drives the DUE_SOON list filter.
 */
export const BALANCE_DUE_SOON_DAYS = 14;

/** The customer chose to pay a deposit now and the balance later. */
export const isDepositPlan = (order?: Pick<OrderVO, 'paymentPlan'>) => order?.paymentPlan === 'DEPOSIT';

/**
 * Where a deposit-plan order's balance stands:
 * - 'none': not a deposit order, deposit not paid yet, or cancelled / refunded
 * - 'paid': the balance was paid (the order moved on to paid / confirmed / traveled)
 * - 'overdue' / 'dueSoon' / 'due': deposit paid, balance still open
 */
export type BalanceState = 'none' | 'paid' | 'overdue' | 'dueSoon' | 'due';

export const balanceState = (
  order: Pick<OrderVO, 'paymentPlan' | 'status' | 'balanceDueDate'>,
  today: Date,
  soonDays = BALANCE_DUE_SOON_DAYS
): BalanceState => {
  if (!isDepositPlan(order)) return 'none';
  if (order.status === ORDER_STATUS_PAID || order.status === ORDER_STATUS_CONFIRMED || order.status === ORDER_STATUS_COMPLETED) {
    return 'paid';
  }
  if (order.status !== ORDER_STATUS_DEPOSIT_PAID) return 'none';
  const days = daysFromToday(order.balanceDueDate, today);
  if (days === undefined) return 'due';
  if (days < 0) return 'overdue';
  return days <= soonDays ? 'dueSoon' : 'due';
};

/** Paid time of the order's balance payment, when the API returns it. */
export const balancePaidTime = (order: Pick<OrderVO, 'payment' | 'payments'>) => {
  const rows = [...(order.payments || []), ...(order.payment ? [order.payment] : [])];
  return rows.find(row => row.paymentType === 'BALANCE' && row.paidTime)?.paidTime;
};

/**
 * Where an order's traveller details stand (holidays#79):
 * - 'locked': confirmed by the customer, locked by staff, or auto-locked at the deadline
 * - 'pending': every traveller is filled in, the customer has not confirmed yet
 * - 'incomplete': at least one traveller is missing passport details
 * - 'unknown': the API did not return a status (older backend)
 */
export type TravelerDetailsState = 'locked' | 'pending' | 'incomplete' | 'unknown';

export const travelerDetailsState = (order?: Pick<OrderVO, 'travelerStatus'>): TravelerDetailsState => {
  const status = String(order?.travelerStatus || '')
    .trim()
    .toUpperCase();
  if (status === 'CONFIRMED') return 'locked';
  if (status === 'PENDING_CONFIRMATION') return 'pending';
  if (status === 'INCOMPLETE') return 'incomplete';
  return 'unknown';
};

/** Who locked the details: the customer (they confirmed), or staff / the deadline job. */
export const travelerLockedBy = (order: Pick<OrderVO, 'travelerStatus' | 'travelerConfirmedBy'>): 'customer' | 'staffOrAuto' | undefined => {
  if (travelerDetailsState(order) !== 'locked') return undefined;
  return order.travelerConfirmedBy != null && order.travelerConfirmedBy !== '' ? 'customer' : 'staffOrAuto';
};

/** Staff can lock / unlock traveller details while the booking is still active (not cancelled,
 * refunded or completed), matching the statuses the backend's lock jobs look at. */
export const canChangeTravelerLock = (order?: Pick<OrderVO, 'status'>) =>
  order?.status === ORDER_STATUS_PENDING ||
  order?.status === ORDER_STATUS_DEPOSIT_PAID ||
  order?.status === ORDER_STATUS_PAID ||
  order?.status === ORDER_STATUS_CONFIRMED;
