import { describe, expect, it } from 'vitest';
import type { OrderVO } from '@/api/boxhilltravel_manager/order/types';
import { queryInt, queryText } from '@/views/boxhilltravel_manager/useRouteFilter';
import {
  countText,
  daysUntil,
  departingSoon,
  enquirySender,
  isForbidden,
  latestRealOrders,
  messagePreview,
  parseServerTime,
  relativeServerTime,
  settleCount,
  toDateKey
} from '../homeData';

const order = (id: number, status: number, departureDate?: string, paidAmount: string | number = '100.00') =>
  ({ id, status, departureDate, paidAmount, orderNo: `BHT${id}` }) as unknown as OrderVO;

const today = new Date(2026, 11, 9); // 9 Dec 2026

describe('daysUntil', () => {
  it('counts whole days from today', () => {
    expect(daysUntil('2026-12-09', today)).toBe(0);
    expect(daysUntil('2026-12-10 00:00:00', today)).toBe(1);
    expect(daysUntil('2027-01-08', today)).toBe(30);
    expect(daysUntil('2026-12-01', today)).toBe(-8);
  });
  it('ignores missing or odd dates', () => {
    expect(daysUntil(undefined, today)).toBeUndefined();
    expect(daysUntil('soon', today)).toBeUndefined();
  });
});

describe('departingSoon', () => {
  it('keeps paid / confirmed orders departing today to +30 days, soonest first', () => {
    const rows = [
      order(1, 1, '2027-01-08'), // day 30: in
      order(2, 2, '2026-12-15'),
      order(3, 1, '2027-01-09'), // day 31: out
      order(4, 1, '2026-12-08'), // yesterday: out
      order(5, 3, '2026-12-12'), // completed: out
      order(6, 0, '2026-12-12'), // unpaid: out
      order(7, 1, undefined), // no date: out
      order(8, 1, '2026-12-09') // today: in
    ];
    expect(departingSoon(rows, today).map(o => o.id)).toEqual([8, 2, 1]);
  });
});

describe('latestRealOrders', () => {
  it('drops unpaid auto-cancelled checkouts and keeps the limit', () => {
    const rows = [order(1, 4, undefined, '0.00'), order(2, 1), order(3, 4, undefined, '50.00'), order(4, 0, undefined, 0)];
    expect(latestRealOrders(rows, 2).map(o => o.id)).toEqual([2, 3]);
  });
});

describe('settleCount / isForbidden', () => {
  it('returns the list total', async () => {
    expect(await settleCount(async () => ({ total: 7 }))).toEqual({ state: 'ok', count: 7 });
    expect(await settleCount(async () => undefined)).toEqual({ state: 'ok', count: 0 });
  });
  it('hides the card on 403 and reports other errors', async () => {
    expect(await settleCount(async () => Promise.reject({ response: { status: 403 } }))).toEqual({ state: 'hidden' });
    expect(await settleCount(async () => Promise.reject(new Error('没有访问权限，请联系管理员授权')))).toEqual({ state: 'hidden' });
    expect(await settleCount(async () => Promise.reject(new Error('Network Error')))).toEqual({ state: 'error' });
    expect(isForbidden(undefined)).toBe(false);
  });
});

describe('countText', () => {
  it('formats counts', () => {
    expect(countText({ state: 'ok', count: 3 })).toBe('3');
    expect(countText({ state: 'ok', count: 100, partial: true })).toBe('100+');
    expect(countText({ state: 'error' })).toBe('–');
  });
});

describe('route query helpers', () => {
  it('reads strings and integers', () => {
    expect(queryText({ orderNo: ' BHT1 ' }, 'orderNo')).toBe('BHT1');
    expect(queryText({ orderNo: ['A', 'B'] }, 'orderNo')).toBe('A');
    expect(queryText({}, 'orderNo')).toBe('');
    expect(queryInt({ status: '1' }, 'status')).toBe(1);
    expect(queryInt({ status: 'x' }, 'status')).toBeUndefined();
    expect(queryInt({}, 'status')).toBeUndefined();
  });
  it('builds local date keys', () => {
    expect(toDateKey(today)).toBe('2026-12-09');
  });
});

describe('server times (UTC+8, no zone in the string)', () => {
  it('reads zone-less strings as UTC+8', () => {
    expect(parseServerTime('2026-12-10 00:05:00')).toBe(Date.parse('2026-12-09T16:05:00Z'));
    expect(parseServerTime('2026-12-10T00:05:00')).toBe(Date.parse('2026-12-09T16:05:00Z'));
    expect(parseServerTime('2026-12-10T00:05:00Z')).toBe(Date.parse('2026-12-10T00:05:00Z'));
    expect(Number.isNaN(parseServerTime('yesterday'))).toBe(true);
  });
  it('gives the right "time ago" whatever the browser zone', () => {
    const now = Date.parse('2026-12-09T16:10:00Z'); // 00:10 on 10 Dec in UTC+8
    expect(relativeServerTime('2026-12-10 00:05:00', now)).toEqual({ unit: 'minutes', n: 5 });
    expect(relativeServerTime('2026-12-10 00:09:40', now)).toEqual({ unit: 'now', n: 0 });
    expect(relativeServerTime('2026-12-09 21:00:00', now)).toEqual({ unit: 'hours', n: 3 });
    expect(relativeServerTime('2026-12-07 00:10:00', now)).toEqual({ unit: 'days', n: 3 });
    expect(relativeServerTime('2026-11-01 08:00:00', now)).toEqual({ unit: 'date', text: '2026-11-01' });
    expect(relativeServerTime(undefined, now)).toBeUndefined();
  });
});

describe('messagePreview / enquirySender', () => {
  it('joins lines and drops the quote heading', () => {
    expect(messagePreview('Free tailor-made quote request\nDestination: Japan\n\nWhen: April')).toBe('Destination: Japan · When: April');
    expect(messagePreview('Hello\r\nThanks')).toBe('Hello · Thanks');
    expect(messagePreview(undefined)).toBe('');
    expect(messagePreview('x'.repeat(200), 10)).toBe(`${'x'.repeat(9)}…`);
  });
  it('falls back to email or phone', () => {
    expect(enquirySender({ fullName: ' Ann ' })).toBe('Ann');
    expect(enquirySender({ fullName: '', emailAddress: '', phoneNumber: '+61 400' })).toBe('+61 400');
    expect(enquirySender({})).toBe('-');
  });
});
