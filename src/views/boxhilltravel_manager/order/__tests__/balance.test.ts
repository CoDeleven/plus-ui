import { describe, expect, it } from 'vitest';
import { balancePaidTime, balanceState, isDepositPlan } from '../orderView';

const today = new Date(2026, 11, 19);

describe('isDepositPlan', () => {
  it('is true only for DEPOSIT orders', () => {
    expect(isDepositPlan({ paymentPlan: 'DEPOSIT' })).toBe(true);
    expect(isDepositPlan({ paymentPlan: 'FULL' })).toBe(false);
    expect(isDepositPlan({})).toBe(false);
    expect(isDepositPlan(undefined)).toBe(false);
  });
});

describe('balanceState', () => {
  const deposit = (status: number, balanceDueDate?: string) => ({ paymentPlan: 'DEPOSIT', status, balanceDueDate });

  it('ignores full-payment and legacy orders', () => {
    expect(balanceState({ paymentPlan: 'FULL', status: 1 }, today)).toBe('none');
    expect(balanceState({ status: 6, balanceDueDate: '2026-12-01' }, today)).toBe('none');
  });
  it('is overdue once the due date has passed', () => {
    expect(balanceState(deposit(6, '2026-12-18'), today)).toBe('overdue');
  });
  it('is due soon within the window, today included', () => {
    expect(balanceState(deposit(6, '2026-12-19'), today)).toBe('dueSoon');
    expect(balanceState(deposit(6, '2027-01-02'), today)).toBe('dueSoon');
    expect(balanceState(deposit(6, '2027-01-03'), today)).toBe('due');
  });
  it('is due when no due date is known', () => {
    expect(balanceState(deposit(6), today)).toBe('due');
  });
  it('is paid once the order moved past deposit paid', () => {
    expect(balanceState(deposit(1, '2026-12-01'), today)).toBe('paid');
    expect(balanceState(deposit(2), today)).toBe('paid');
    expect(balanceState(deposit(3), today)).toBe('paid');
  });
  it('has nothing to collect before the deposit or after cancelling', () => {
    expect(balanceState(deposit(0, '2027-03-01'), today)).toBe('none');
    expect(balanceState(deposit(4, '2026-12-01'), today)).toBe('none');
    expect(balanceState(deposit(5, '2026-12-01'), today)).toBe('none');
  });
});

describe('balancePaidTime', () => {
  it('finds the paid balance payment', () => {
    expect(
      balancePaidTime({
        payment: { paymentType: 'DEPOSIT', paidTime: '2026-10-01 10:00:00' } as any,
        payments: [
          { paymentType: 'DEPOSIT', paidTime: '2026-10-01 10:00:00' } as any,
          { paymentType: 'BALANCE', paidTime: '2026-12-10 09:00:00' } as any
        ]
      })
    ).toBe('2026-12-10 09:00:00');
  });
  it('is undefined when the API does not return the balance payment', () => {
    expect(balancePaidTime({ payment: { paymentType: 'DEPOSIT', paidTime: '2026-10-01 10:00:00' } as any })).toBeUndefined();
    expect(balancePaidTime({ payments: [{ paymentType: 'BALANCE' } as any] })).toBeUndefined();
  });
});
