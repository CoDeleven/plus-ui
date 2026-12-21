/** Staff-created orders, offline payments and order source (fake amounts) */
import { describe, expect, it } from 'vitest';
import { countBySource, creditedOf, isEmail, offlinePaymentErrors, paidState, paymentDue, sourceOf } from '@/api/boxhilltravel_manager/order_staff/rules';

describe('pay link of a staff-created order', () => {
  it('deposit of USD 500 per person, full amount within 30 days of departure, none for trips under way', () => {
    expect(paymentDue(2000, 2, '2027-03-01', '2027-01-01')).toEqual({ total: 4000, kind: 'DEPOSIT', dueNow: 1000, balanceLater: 3000, daysToDeparture: 59 });
    expect(paymentDue(2000, 2, '2027-01-31', '2027-01-01')).toMatchObject({ kind: 'FULL', dueNow: 4000, daysToDeparture: 30 });
    expect(paymentDue(2000, 2, '2027-02-01', '2027-01-01')).toMatchObject({ kind: 'DEPOSIT', daysToDeparture: 31 });
    // A deposit bigger than the price is the full price
    expect(paymentDue(400, 1, '2027-06-01', '2027-01-01')).toMatchObject({ kind: 'FULL', dueNow: 400 });
    expect(paymentDue(2000, 2, '2026-12-30', '2027-01-01', true)).toMatchObject({ kind: 'NONE', dueNow: 0, balanceLater: 4000 });
  });
});

describe('offline payments', () => {
  it('count like online payments for deposit and balance', () => {
    expect([0, 300, 1000, 4000, 4100].map(p => paidState(4000, p, 2))).toEqual(['UNPAID', 'PART_PAID', 'DEPOSIT_PAID', 'PAID_IN_FULL', 'OVERPAID']);
  });

  it('need amount, date not in the future, method and reference; another currency needs the credited amount', () => {
    const ok = { amount: 100, currency: 'USD', paidOn: '2027-01-01', method: 'BANK_TRANSFER' as const, reference: 'DEMO-1' };
    expect(offlinePaymentErrors(ok, 'USD', '2027-01-02')).toEqual([]);
    expect(offlinePaymentErrors({ ...ok, amount: 0, reference: ' ', paidOn: '2027-01-05' }, 'USD', '2027-01-02')).toEqual(['opErrAmount', 'opErrFuture', 'opErrReference']);
    expect(offlinePaymentErrors({ ...ok, currency: 'EUR' }, 'USD', '2027-01-02')).toEqual(['opErrCredited']);
    expect(creditedOf({ ...ok, currency: 'EUR', creditedAmount: 108.5 }, 'USD')).toBe(108.5);
    expect(creditedOf(ok, 'USD')).toBe(100);
  });
});

describe('order source', () => {
  it('defaults to website and counts per source', () => {
    expect(sourceOf({})).toBe('WEBSITE');
    expect(sourceOf({ orderSource: 'WHATSAPP' })).toBe('WHATSAPP');
    expect(countBySource([{}, { orderSource: 'WHATSAPP' }, { orderSource: 'WHATSAPP' }, { orderSource: 'nonsense' }]).filter(c => c.count)).toEqual([
      { source: 'WEBSITE', count: 2 },
      { source: 'WHATSAPP', count: 2 }
    ]);
    expect([isEmail('a@example.com'), isEmail('a@b'), isEmail(' x@y.co ')]).toEqual([true, false, true]);
  });
});
