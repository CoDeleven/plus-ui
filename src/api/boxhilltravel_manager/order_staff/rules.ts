/**
 * Payment rules of staff-created orders (owner, 2026-12-21): a deposit of USD 500 per person, or the
 * full amount when departure is within 30 days; trips already under way get no pay link. Offline
 * payments count like online ones for the deposit / balance status.
 */
import { daysFrom } from '../order_trip/tripProgress';
import type { OfflinePaymentForm, OrderSource, SourceCountVO } from './types';
import { ORDER_SOURCES } from './types';

export const DEPOSIT_PER_PERSON = 500;
export const FULL_PAYMENT_DAYS = 30;

const round2 = (v: number) => Math.round(v * 100) / 100;

export interface PaymentDue {
  total: number;
  kind: 'DEPOSIT' | 'FULL' | 'NONE';
  dueNow: number;
  balanceLater: number;
  /** Days from today to departure */
  daysToDeparture?: number;
}

export const paymentDue = (pricePerPerson: number, travellers: number, departureDate: string | undefined, today: string, alreadyUnderWay = false): PaymentDue => {
  const total = round2(Math.max(0, pricePerPerson) * Math.max(0, travellers));
  const days = departureDate ? daysFrom(today, String(departureDate).slice(0, 10)) : undefined;
  if (alreadyUnderWay) return { total, kind: 'NONE', dueNow: 0, balanceLater: total, daysToDeparture: days };
  const deposit = Math.min(total, DEPOSIT_PER_PERSON * travellers);
  if (days === undefined || days <= FULL_PAYMENT_DAYS || deposit >= total) return { total, kind: 'FULL', dueNow: total, balanceLater: 0, daysToDeparture: days };
  return { total, kind: 'DEPOSIT', dueNow: deposit, balanceLater: round2(total - deposit), daysToDeparture: days };
};

export type PaidState = 'UNPAID' | 'PART_PAID' | 'DEPOSIT_PAID' | 'PAID_IN_FULL' | 'OVERPAID';

/** Deposit / balance status after a payment (the same rule as online payments) */
export const paidState = (total: number, paid: number, travellers: number): PaidState => {
  if (paid <= 0) return 'UNPAID';
  if (paid > total + 0.005) return 'OVERPAID';
  if (paid >= total - 0.005) return 'PAID_IN_FULL';
  if (paid >= Math.min(total, DEPOSIT_PER_PERSON * travellers) - 0.005) return 'DEPOSIT_PAID';
  return 'PART_PAID';
};

/** Amount the payment adds to the order, in the order currency */
export const creditedOf = (form: OfflinePaymentForm, orderCurrency: string) =>
  round2(Number(form.currency === orderCurrency ? form.amount : form.creditedAmount) || 0);

/** Problems as translation keys (empty = can be saved) */
export const offlinePaymentErrors = (form: OfflinePaymentForm, orderCurrency: string, today: string): string[] => {
  const errors: string[] = [];
  if (!(Number(form.amount) > 0)) errors.push('opErrAmount');
  if (!/^[A-Z]{3}$/.test(form.currency || '')) errors.push('opErrCurrency');
  if (form.currency !== orderCurrency && !(Number(form.creditedAmount) > 0)) errors.push('opErrCredited');
  if (!form.paidOn) errors.push('opErrDate');
  else if (form.paidOn > today) errors.push('opErrFuture');
  if (!form.method) errors.push('opErrMethod');
  if (!form.reference?.trim()) errors.push('opErrReference');
  return errors;
};

export const sourceOf = (order: { orderSource?: string }): OrderSource => (ORDER_SOURCES.includes(order.orderSource as OrderSource) ? (order.orderSource as OrderSource) : 'WEBSITE');

export const countBySource = (orders: Array<{ orderSource?: string }>): SourceCountVO[] =>
  ORDER_SOURCES.map(source => ({ source, count: orders.filter(o => sourceOf(o) === source).length }));

/** Simple email check before the backend validates */
export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
