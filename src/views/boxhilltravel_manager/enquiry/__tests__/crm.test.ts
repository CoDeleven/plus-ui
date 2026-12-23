/** Customer follow-up (CRM) helpers. All rows are made up. */
import { describe, expect, it } from 'vitest';
import {
  buildReport,
  crmViewCounts,
  destinationOverlap,
  followUpState,
  groupMatches,
  inCrmView,
  parseGroupSize,
  safeChatUrl,
  sortByFollowUp,
  sourceKey,
  travelMonth,
  wasQuoted
} from '../crm/crm';
import { allowedStatusMoves } from '../tailorMade';

const TODAY = '2027-03-10';

describe('follow-up views', () => {
  it('marks overdue, due today, and never closed ones', () => {
    expect(followUpState({ nextFollowUp: '2027-03-09', pipelineStatus: 'CONTACTED' }, TODAY)).toBe('overdue');
    expect(followUpState({ nextFollowUp: '2027-03-10', pipelineStatus: 'NEW' }, TODAY)).toBe('due');
    expect(followUpState({ nextFollowUp: '2027-03-11', pipelineStatus: 'NEW' }, TODAY)).toBe('');
    expect(followUpState({ nextFollowUp: '2027-03-01', pipelineStatus: 'WON' }, TODAY)).toBe('');
    expect(followUpState({ nextFollowUp: '2027-03-01', pipelineStatus: 'LOST' }, TODAY)).toBe('');
    expect(followUpState({ pipelineStatus: 'NEW' }, TODAY)).toBe('');
  });

  it('counts the views; unassigned and group only count open customers', () => {
    const rows = [
      { pipelineStatus: 'NEW', nextFollowUp: '2027-03-10' },
      { pipelineStatus: 'CONTACTED', nextFollowUp: '2027-03-02', assigneeId: 3, openToGroup: true },
      { pipelineStatus: 'LOST', openToGroup: true },
      { pipelineStatus: 'WON', assigneeId: 4 },
      { pipelineStatus: 'NEGOTIATING', assigneeId: '' as any }
    ];
    expect(crmViewCounts(rows as any, TODAY)).toEqual({ all: 5, due: 2, unassigned: 2, group: 1 });
    expect(inCrmView(rows[2] as any, 'unassigned', TODAY)).toBe(false);
  });

  it('puts the oldest follow-up first', () => {
    const sorted = sortByFollowUp([{ nextFollowUp: '2027-03-10' }, { nextFollowUp: '2027-02-01' }, {}] as any[]);
    expect(sorted.map(r => r.nextFollowUp)).toEqual(['2027-02-01', '2027-03-10', undefined]);
  });
});

describe('status steps', () => {
  it('offers Negotiating only with the CRM backend', () => {
    expect(allowedStatusMoves('PROPOSAL_SENT')).not.toContain('NEGOTIATING');
    expect(allowedStatusMoves('PROPOSAL_SENT', true)).toContain('NEGOTIATING');
    expect(allowedStatusMoves('NEGOTIATING', true)).toEqual(['NEW', 'CONTACTED', 'PROPOSAL_SENT', 'ON_HOLD', 'LOST']);
    expect(allowedStatusMoves('WON', true)).toEqual([]);
    expect(allowedStatusMoves('NEGOTIATING', true)).not.toContain('WON');
  });
});

describe('group matching', () => {
  it('reads the travel month from dates or text', () => {
    expect(travelMonth({ confirmedDepartureDate: '2027-04-18' })).toBe('2027-04');
    expect(travelMonth({ travelWhen: 'Apr 2027, 10 days' })).toBe('2027-04');
    expect(travelMonth({ travelWhen: 'October 2027' })).toBe('2027-10');
    expect(travelMonth({ travelWhen: '15/10/2027' })).toBe('2027-10');
    expect(travelMonth({ travelWhen: '3–6 months away' })).toBe('');
  });

  it('compares destinations typed by hand', () => {
    expect(destinationOverlap('Beijing & Shanghai', 'Shanghai, Beijing')).toBe(1);
    expect(destinationOverlap('Beijing, Xi’an & Shanghai', 'Beijing & Shanghai')).toBe(1);
    expect(destinationOverlap('Harbin ice festival', 'Beijing & Shanghai')).toBe(0);
  });

  it('finds open customers for the same tour within a month, group-minded first', () => {
    const target = { id: 1, destination: 'Beijing & Shanghai', travelWhen: 'Apr 2027' };
    const rows = [
      target,
      { id: 2, destination: 'Shanghai, Beijing', travelWhen: 'May 2027', pipelineStatus: 'CONTACTED' },
      { id: 3, destination: 'Beijing & Shanghai', travelWhen: 'Apr 2027', openToGroup: true, pipelineStatus: 'NEW' },
      { id: 4, destination: 'Beijing & Shanghai', travelWhen: 'Jul 2027', pipelineStatus: 'NEW' },
      { id: 5, destination: 'Beijing & Shanghai', travelWhen: 'Apr 2027', pipelineStatus: 'LOST' },
      { id: 6, destination: 'Harbin', travelWhen: 'Apr 2027', pipelineStatus: 'NEW' }
    ];
    expect(groupMatches(target, rows).map(r => r.id)).toEqual([3, 2]);
  });

  it('uses the tour id when both have one, and needs a month', () => {
    const rows = [
      { id: 2, tourId: 12, destination: 'Japan', travelWhen: 'Oct 2027' },
      { id: 3, tourId: 13, destination: 'Japan', travelWhen: 'Oct 2027' }
    ];
    expect(groupMatches({ id: 1, tourId: 12, travelWhen: 'Oct 2027' }, rows).map(r => r.id)).toEqual([2]);
    expect(groupMatches({ id: 1, tourId: 12, travelWhen: 'Undecided' }, rows)).toEqual([]);
  });
});

describe('monthly report', () => {
  const rows = [
    { createTime: '2027-02-03 10:00:00', pipelineStatus: 'WON', leadSource: 'META_AD', campaign: 'Beijing & Shanghai', assigneeName: 'Emma', finalPriceUsd: 5200 },
    { createTime: '2027-02-10 10:00:00', pipelineStatus: 'LOST', leadSource: 'META_AD', campaign: 'Beijing & Shanghai', assigneeName: 'Emma', quoteSentDate: '2027-02-12' },
    { createTime: '2027-02-15 10:00:00', pipelineStatus: 'CONTACTED', leadSource: 'META_LEAD_FORM' },
    { createTime: '2027-02-20 10:00:00', pipelineStatus: 'WON', leadSource: 'WEBSITE', assigneeName: 'Leo', finalPriceUsd: 3100.5 },
    { createTime: '2027-03-01 10:00:00', pipelineStatus: 'WON', leadSource: 'WEBSITE', assigneeName: 'Leo', finalPriceUsd: 9999 }
  ];

  it('counts leads of the month with what happened to them', () => {
    const report = buildReport(rows, '2027-02', '');
    expect(report.totals).toMatchObject({ leads: 4, quotes: 3, won: 2, lost: 1, revenueUsd: 8300.5, conversion: 0.5 });
    expect(report.bySource.find(r => r.key === 'META_AD|Beijing & Shanghai')).toMatchObject({ leads: 2, won: 1, lost: 1, revenueUsd: 5200 });
    expect(report.byRep.map(r => [r.key, r.leads])).toEqual([
      ['Emma', 2],
      ['', 1],
      ['Leo', 1]
    ]);
  });

  it('knows when a lead was quoted', () => {
    expect(wasQuoted({ pipelineStatus: 'LOST', quoteSentDate: '2027-01-01' })).toBe(true);
    expect(wasQuoted({ pipelineStatus: 'LOST', latestProposalVersion: 1 })).toBe(true);
    expect(wasQuoted({ pipelineStatus: 'NEGOTIATING' })).toBe(true);
    expect(wasQuoted({ pipelineStatus: 'CONTACTED' })).toBe(false);
    expect(sourceKey({})).toBe('UNKNOWN');
  });
});

describe('forms', () => {
  it('turns free-text group sizes into numbers', () => {
    expect(parseGroupSize('2 pax')).toEqual({ adults: 2, children: 0 });
    expect(parseGroupSize('3–4 pax')).toEqual({ adults: 4, children: 0, range: true });
    expect(parseGroupSize('2 adults + 1 child')).toEqual({ adults: 2, children: 1 });
    expect(parseGroupSize('Family of 4')).toEqual({ adults: 4, children: 0 });
    expect(parseGroupSize('1 (solo)')).toEqual({ adults: 1, children: 0 });
    expect(parseGroupSize('Family')).toEqual({});
  });

  it('opens only https chat links', () => {
    expect(safeChatUrl('https://example.com/chat/1')).toBe('https://example.com/chat/1');
    expect(safeChatUrl('javascript:alert(1)')).toBe('');
    expect(safeChatUrl('http://example.com')).toBe('');
  });
});
