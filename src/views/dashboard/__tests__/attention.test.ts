import { describe, expect, it } from 'vitest';
import { countLines, enquiryLine, orderLine, percentChange, recentCounts } from '../attention';
import { missingPassports } from '@/views/boxhilltravel_manager/order/orderView';

const today = new Date(2026, 11, 22);

describe('enquiryLine: each enquiry on one line', () => {
  const sales = { enquiryCategory: 'TAILOR_MADE' };
  it('puts new or unread sales first', () => {
    expect(enquiryLine({ id: 1, ...sales, pipelineStatus: 'NEW', readStatus: 1, nextFollowUp: '2026-12-01' }, {}, today)).toBe('newSales');
    expect(enquiryLine({ id: 2, ...sales, pipelineStatus: 'CONTACTED', readStatus: 0 }, {}, today)).toBe('newSales');
  });
  it('then change requests, overdue follow-ups, expiring and waiting quotes', () => {
    expect(enquiryLine({ id: 3, ...sales, pipelineStatus: 'PROPOSAL_SENT', readStatus: 1, latestProposalStatus: 'CHANGES_REQUESTED', nextFollowUp: '2026-12-01' }, {}, today)).toBe('changes');
    expect(enquiryLine({ id: 4, ...sales, pipelineStatus: 'CONTACTED', readStatus: 1, nextFollowUp: '2026-12-21' }, {}, today)).toBe('followUpOverdue');
    expect(enquiryLine({ id: 5, ...sales, pipelineStatus: 'PROPOSAL_SENT', readStatus: 1, proposalExpiresAt: '2026-12-24 10:00:00' }, {}, today)).toBe('quoteExpiring');
    expect(enquiryLine({ id: 6, ...sales, pipelineStatus: 'PROPOSAL_SENT', readStatus: 1, proposalExpiresAt: '2027-01-10' }, {}, today)).toBe('quoteWaiting');
    expect(enquiryLine({ id: 7, ...sales, pipelineStatus: 'CONTACTED', readStatus: 1, nextFollowUp: '2026-12-22' }, {}, today)).toBeUndefined();
  });
  it('never counts closed enquiries, and other messages only when unread', () => {
    expect(enquiryLine({ id: 8, ...sales, pipelineStatus: 'LOST', readStatus: 0 }, {}, today)).toBeUndefined();
    expect(enquiryLine({ id: 9, enquiryType: 'General Enquiry', readStatus: 0 }, {}, today)).toBe('otherUnread');
    expect(enquiryLine({ id: 10, enquiryType: 'General Enquiry', readStatus: 1 }, {}, today)).toBeUndefined();
    expect(enquiryLine({ id: 9, enquiryType: 'General Enquiry', readStatus: 0, pipelineStatus: 'NEW' }, { 9: 'sales' }, today)).toBe('newSales');
  });
});

describe('orderLine: each booking on one line', () => {
  const base = { id: 1, departureDate: '2027-01-10', returnDate: '2027-01-20', passportComplete: true } as any;
  it('orders the checks paid > overdue > passports > due soon > to mark', () => {
    expect(orderLine({ ...base, status: 1, passportComplete: false }, today)).toBe('paid');
    expect(orderLine({ ...base, status: 6, balanceDueDate: '2026-12-20', passportComplete: false }, today)).toBe('balanceOverdue');
    expect(orderLine({ ...base, status: 6, balanceDueDate: '2027-01-01', passportComplete: false }, today)).toBe('passports');
    expect(orderLine({ ...base, status: 6, balanceDueDate: '2027-01-01' }, today)).toBe('balanceDue');
    expect(orderLine({ ...base, status: 6, balanceDueDate: '2027-02-20' }, today)).toBeUndefined();
    expect(orderLine({ ...base, status: 2, departureDate: '2026-12-01', returnDate: '2026-12-10' }, today)).toBe('toMark');
    expect(orderLine({ ...base, status: 2 }, today)).toBeUndefined();
  });
  it('only flags passports for departures within 60 days', () => {
    expect(orderLine({ ...base, status: 2, departureDate: '2027-03-30', passportComplete: false }, today)).toBeUndefined();
    expect(missingPassports([{ ...base, status: 2, passportComplete: false }, { ...base, id: 2, status: 2 }], today).map(o => o.id)).toEqual([1]);
  });
  it('counts each record once', () => {
    const orders = [
      { ...base, id: 1, status: 1, passportComplete: false },
      { ...base, id: 2, status: 6, balanceDueDate: '2026-12-01', passportComplete: false },
      { ...base, id: 3, status: 2, passportComplete: false }
    ];
    expect(countLines(orders, o => orderLine(o, today))).toEqual({ paid: 1, balanceOverdue: 1, passports: 1 });
  });
});

describe('numbers', () => {
  it('counts this week and the week before', () => {
    const rows = [{ createTime: '2026-12-22 08:00:00' }, { createTime: '2026-12-16' }, { createTime: '2026-12-15' }, { createTime: '2026-12-01' }];
    expect(recentCounts(rows, today)).toEqual({ current: 2, previous: 1 });
  });
  it('gives a percentage change', () => {
    expect(percentChange(5, 3)).toBe(67);
    expect(percentChange(2, 4)).toBe(-50);
    expect(percentChange(3, 0)).toBe(100);
    expect(percentChange(0, 0)).toBe(0);
  });
});
