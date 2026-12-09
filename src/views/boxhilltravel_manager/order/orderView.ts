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
