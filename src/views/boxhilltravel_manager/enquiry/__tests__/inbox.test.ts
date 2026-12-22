import { describe, expect, it } from 'vitest';
import { defaultTabOf, filterInbox, inboxCounts, mergeInbox, needsAttention, readOverrides, saveOverride, statusCounts, tabOf } from '../inbox';

const TODAY = '2026-12-22';
const memory = () => {
  const data: Record<string, string> = {};
  return { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => void (data[k] = v) };
};

describe('defaultTabOf', () => {
  it('puts quotes, bookings and itinerary requests in Sales', () => {
    expect(defaultTabOf({ enquiryCategory: 'TAILOR_MADE', enquiryType: 'General Enquiry' })).toBe('sales');
    expect(defaultTabOf({ enquiryCategory: 'GENERAL', enquiryType: 'Tour Booking' })).toBe('sales');
    expect(defaultTabOf({ enquiryCategory: 'GENERAL', enquiryType: 'Itinerary email request' })).toBe('sales');
    expect(defaultTabOf({ enquiryType: 'Tailor-made quote' })).toBe('sales');
  });
  it('puts general questions, feedback and unknown types in Other', () => {
    expect(defaultTabOf({ enquiryCategory: 'GENERAL', enquiryType: 'General Enquiry' })).toBe('other');
    expect(defaultTabOf({ enquiryCategory: 'GENERAL', enquiryType: 'Feedback / Complaint' })).toBe('other');
    expect(defaultTabOf({ enquiryCategory: 'GENERAL', enquiryType: '' })).toBe('other');
  });
});

describe('staff choice', () => {
  it('overrides the default and is removed when it matches it again', () => {
    const storage = memory();
    const row = { id: 7, enquiryCategory: 'GENERAL', enquiryType: 'General Enquiry' };
    expect(saveOverride(row, 'sales', storage)).toEqual({ 7: 'sales' });
    expect(tabOf(row, readOverrides(storage))).toBe('sales');
    expect(saveOverride(row, 'other', storage)).toEqual({});
    expect(tabOf(row, readOverrides(storage))).toBe('other');
  });
  it('survives broken storage', () => {
    expect(readOverrides({ getItem: () => '{oops' })).toEqual({});
  });
});

describe('attention and counts', () => {
  const rows = [
    { id: 1, enquiryCategory: 'TAILOR_MADE', pipelineStatus: 'NEW', readStatus: 0 },
    { id: 2, enquiryCategory: 'TAILOR_MADE', pipelineStatus: 'CONTACTED', readStatus: 1, nextFollowUp: '2026-12-20' },
    { id: 3, enquiryCategory: 'TAILOR_MADE', pipelineStatus: 'CONTACTED', readStatus: 1, nextFollowUp: '2026-12-30' },
    { id: 4, enquiryCategory: 'TAILOR_MADE', pipelineStatus: 'LOST', readStatus: 0, nextFollowUp: '2026-12-01' },
    { id: 5, enquiryCategory: 'GENERAL', enquiryType: 'General Enquiry', pipelineStatus: 'NEW', readStatus: 0 },
    { id: 6, enquiryCategory: 'GENERAL', enquiryType: 'Other', pipelineStatus: 'NEW', readStatus: 1 }
  ];
  it('counts each record once, per tab', () => {
    expect(inboxCounts(rows, {}, TODAY)).toEqual({ sales: 4, other: 2, salesAttention: 2, salesNew: 1, salesOverdue: 1, otherUnread: 1 });
  });
  it('never flags closed enquiries', () => {
    expect(needsAttention(rows[3], TODAY)).toBe(false);
  });
  it('follows a staff move', () => {
    expect(inboxCounts(rows, { 5: 'sales', 1: 'other' }, TODAY)).toMatchObject({ sales: 4, other: 2, otherUnread: 1, salesAttention: 2 });
  });
  it('filters by tab, attention, unread and status', () => {
    expect(filterInbox(rows, { tab: 'sales', attentionOnly: true }, {}, TODAY).map(r => r.id)).toEqual([1, 2]);
    expect(filterInbox(rows, { tab: 'other', unreadOnly: true }, {}, TODAY).map(r => r.id)).toEqual([5]);
    expect(filterInbox(rows, { tab: 'sales', pipelineStatus: 'CONTACTED,LOST' }, {}, TODAY).map(r => r.id)).toEqual([2, 3, 4]);
    expect(filterInbox(rows, { tab: 'sales', overdueOnly: true }, {}, TODAY).map(r => r.id)).toEqual([2]);
    expect(statusCounts(filterInbox(rows, { tab: 'sales' }, {}, TODAY))).toEqual({ NEW: 1, CONTACTED: 2, LOST: 1 });
  });
  it('filters by keyword, assignee and date', () => {
    const list = [
      { id: 1, fullName: 'TEST Ann', message: 'Japan trip', assigneeId: 9, createTime: '2026-12-01 10:00:00' },
      { id: 2, fullName: 'TEST Bob', message: 'Refund question', assigneeId: 8, createTime: '2026-12-10 10:00:00' }
    ];
    expect(filterInbox(list, { keyword: 'japan' }).map(r => r.id)).toEqual([1]);
    expect(filterInbox(list, { assigneeId: 'me', me: 8 }).map(r => r.id)).toEqual([2]);
    expect(filterInbox(list, { from: '2026-12-05', to: '2026-12-31' }).map(r => r.id)).toEqual([2]);
  });
});

describe('mergeInbox', () => {
  it('joins both lists by id, newest first, keeping Messages fields the Enquiries list leaves empty', () => {
    const merged = mergeInbox(
      [
        { id: 1, fullName: 'A', enquiryType: 'Tour Booking', message: 'hi', readStatus: 0, assigneeName: 'Staff', createTime: '2026-12-01' } as any,
        { id: 2, fullName: 'B', enquiryType: 'Other', message: 'x', readStatus: 1, createTime: '2026-12-02' } as any
      ],
      [{ id: 1, pipelineStatus: 'CONTACTED', tourName: 'T', assigneeName: undefined, createTime: '2026-12-01' } as any]
    );
    expect(merged.map(r => r.id)).toEqual([2, 1]);
    expect(merged[1]).toMatchObject({ enquiryType: 'Tour Booking', pipelineStatus: 'CONTACTED', tourName: 'T', assigneeName: 'Staff', readStatus: 0 });
  });
});
