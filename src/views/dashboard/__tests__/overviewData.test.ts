import { describe, expect, it } from 'vitest';
import type { DashboardUpcomingDeparture, MoneyAmount } from '@/api/boxhilltravel_manager/dashboard/types';
import { departureFlags, formatMoneyAmount, formatMoneyList, monthLabel, sumAmounts, trendSeries } from '../overviewData';

const departure = (overrides: Partial<DashboardUpcomingDeparture> = {}): DashboardUpcomingDeparture => ({
  departureId: 1,
  tourId: 1,
  tourName: 'Japan tour',
  departureDate: '2027-01-01',
  maxCapacity: 16,
  minCapacity: 6,
  bookedCount: 14,
  availableCount: 2,
  paidTravellers: 12,
  orders: 5,
  nearlyFull: false,
  full: false,
  lowNumbers: false,
  passportsIncomplete: 0,
  ...overrides
});

describe('formatMoneyAmount', () => {
  it('formats a known currency code', () => {
    expect(formatMoneyAmount({ currency: 'USD', amount: '52340.00' }, 'en-AU')).toContain('52,340.00');
  });
  it('falls back to a plain number for an unrecognised currency', () => {
    expect(formatMoneyAmount({ currency: '', amount: 10 }, 'en-AU')).toBe('10');
  });
});

describe('formatMoneyList', () => {
  it('joins multiple currencies', () => {
    const list: MoneyAmount[] = [
      { currency: 'USD', amount: 100 },
      { currency: 'AUD', amount: 50 }
    ];
    const text = formatMoneyList(list, 'en-AU');
    expect(text).toContain('100');
    expect(text).toContain('50');
    expect(text).toContain('+');
  });
  it('shows zero for an empty list', () => {
    expect(formatMoneyList([], 'en-AU')).toContain('0.00');
    expect(formatMoneyList(undefined, 'en-AU')).toContain('0.00');
  });
});

describe('monthLabel', () => {
  it('formats YYYY-MM', () => {
    expect(monthLabel('2026-12', false)).toMatch(/Dec/i);
  });
  it('returns the raw value for an unexpected shape', () => {
    expect(monthLabel('not-a-month', false)).toBe('not-a-month');
  });
});

describe('sumAmounts / trendSeries', () => {
  it('sums across currencies', () => {
    expect(
      sumAmounts([
        { currency: 'USD', amount: 100 },
        { currency: 'AUD', amount: '50.50' }
      ])
    ).toBe(150.5);
    expect(sumAmounts(undefined)).toBe(0);
  });
  it('builds parallel label/order/revenue arrays oldest first', () => {
    const monthly = [
      { month: '2026-01', orders: 2, travellers: 4, cancellations: 0, revenue: [{ currency: 'USD', amount: 100 }], refunds: [] },
      { month: '2026-02', orders: 5, travellers: 9, cancellations: 1, revenue: [{ currency: 'USD', amount: 300 }], refunds: [] }
    ];
    expect(trendSeries(monthly)).toEqual({
      labels: ['2026-01', '2026-02'],
      orders: [2, 5],
      revenue: [100, 300]
    });
  });
});

describe('departureFlags', () => {
  it('flags a full departure instead of nearly full', () => {
    expect(departureFlags(departure({ full: true, nearlyFull: true })).map(f => f.key)).toEqual(['full']);
  });
  it('flags nearly full when not full', () => {
    expect(departureFlags(departure({ nearlyFull: true })).map(f => f.key)).toEqual(['nearlyFull']);
  });
  it('flags low numbers independently of full/nearlyFull', () => {
    expect(departureFlags(departure({ lowNumbers: true })).map(f => f.key)).toEqual(['lowNumbers']);
  });
  it('includes the passport count only when > 0', () => {
    const flags = departureFlags(departure({ passportsIncomplete: 3 }));
    expect(flags).toEqual([{ key: 'passportsIncomplete', tone: 'info', count: 3 }]);
    expect(departureFlags(departure({ passportsIncomplete: 0 }))).toEqual([]);
  });
  it('can combine several flags', () => {
    const flags = departureFlags(departure({ nearlyFull: true, lowNumbers: true, passportsIncomplete: 1 }));
    expect(flags.map(f => f.key)).toEqual(['nearlyFull', 'lowNumbers', 'passportsIncomplete']);
  });
});
