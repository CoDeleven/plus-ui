/** CRM batch 1: first reply time, follow-up cadence, travel urgency, templates. Made-up data. */
import { describe, expect, it } from 'vitest';
import { buildReport, cadenceNextDate, daysUntilTravel, departsSoon, durationText, firstReplyHours, localTimeIn, sortByTravel, suggestLostNoResponse } from '../crm/crm';
import { MESSAGE_TEMPLATES, fillTemplate, templateFor } from '../crm/templates';

const TODAY = '2027-03-10';

describe('follow-up cadence (day 1, 3, 7, 14)', () => {
  it('sets the next date from the first contact', () => {
    const row = { firstContactDate: '2027-03-01', pipelineStatus: 'CONTACTED' };
    expect(cadenceNextDate({ ...row, followUpCount: 0 })).toBe('2027-03-02');
    expect(cadenceNextDate({ ...row, followUpCount: 1 })).toBe('2027-03-04');
    expect(cadenceNextDate({ ...row, followUpCount: 2 })).toBe('2027-03-08');
    expect(cadenceNextDate({ ...row, followUpCount: 3 })).toBe('2027-03-15');
    expect(cadenceNextDate({ ...row, followUpCount: 4 })).toBeUndefined();
  });
  it('falls back to the received date and stops for closed customers', () => {
    expect(cadenceNextDate({ createTime: '2027-03-01 22:10:00', followUpCount: 0 })).toBe('2027-03-02');
    expect(cadenceNextDate({ firstContactDate: '2027-03-01', pipelineStatus: 'WON' })).toBeUndefined();
  });
  it('asks to mark Lost after the 4th follow-up, never for closed ones', () => {
    expect(suggestLostNoResponse({ followUpCount: 4, pipelineStatus: 'CONTACTED' })).toBe(true);
    expect(suggestLostNoResponse({ followUpCount: 3, pipelineStatus: 'CONTACTED' })).toBe(false);
    expect(suggestLostNoResponse({ followUpCount: 4, pipelineStatus: 'LOST' })).toBe(false);
  });
});

describe('days until travel', () => {
  it('uses confirmed departure, start date, then the travel month', () => {
    expect(daysUntilTravel({ confirmedDepartureDate: '2027-04-09' }, TODAY)).toBe(30);
    expect(daysUntilTravel({ startDate: '2027-03-20' }, TODAY)).toBe(10);
    expect(daysUntilTravel({ travelWhen: 'May 2027' }, TODAY)).toBe(52);
    expect(daysUntilTravel({ travelWhen: 'Undecided' }, TODAY)).toBeUndefined();
  });
  it('flags open departures within 60 days, not won or lost ones', () => {
    expect(departsSoon({ startDate: '2027-05-09' }, TODAY)).toBe(true);
    expect(departsSoon({ startDate: '2027-05-10' }, TODAY)).toBe(false);
    expect(departsSoon({ startDate: '2027-04-01', pipelineStatus: 'LOST' }, TODAY)).toBe(false);
    expect(departsSoon({ startDate: '2027-04-01', pipelineStatus: 'WON' }, TODAY)).toBe(false);
    expect(departsSoon({ startDate: '2027-03-01' }, TODAY)).toBe(false);
  });
  it('sorts the most urgent first, past and unknown last', () => {
    const rows = [
      { id: 1, travelWhen: 'Undecided' },
      { id: 2, startDate: '2027-06-01' },
      { id: 3, startDate: '2027-03-01' },
      { id: 4, startDate: '2027-03-15' },
      { id: 5, startDate: '2027-03-12', pipelineStatus: 'WON' }
    ];
    expect(sortByTravel(rows, TODAY).map(r => r.id)).toEqual([4, 2, 3, 1, 5]);
  });
});

describe('first reply time', () => {
  it('measures created -> first staff reply', () => {
    expect(firstReplyHours('2027-03-01 09:00:00', '2027-03-01 11:30:00')).toBe(2.5);
    expect(firstReplyHours('2027-03-01 09:00:00')).toBeUndefined();
    expect(durationText(0.25)).toBe('15 min');
    expect(durationText(3.5)).toBe('3.5 h');
    expect(durationText(60)).toBe('2.5 days');
  });
  it('averages it per sales rep in the report', () => {
    const report = buildReport(
      [
        { createTime: '2027-02-01 09:00:00', assigneeName: 'Emma', firstReplyTime: '2027-02-01 10:00:00' },
        { createTime: '2027-02-02 09:00:00', assigneeName: 'Emma', firstReplyTime: '2027-02-02 12:00:00' },
        { createTime: '2027-02-03 09:00:00', assigneeName: 'Emma' },
        { createTime: '2027-02-03 09:00:00', assigneeName: 'Leo' }
      ],
      '2027-02'
    );
    expect(report.byRep.find(r => r.key === 'Emma')?.avgFirstReplyHours).toBe(2);
    expect(report.byRep.find(r => r.key === 'Leo')?.avgFirstReplyHours).toBeUndefined();
    expect(report.totals.avgFirstReplyHours).toBe(2);
  });
});

describe('message templates', () => {
  it('has a first reply asking month, group size and budget, then 4 follow-ups', () => {
    expect(MESSAGE_TEMPLATES.map(t => t.day)).toEqual([0, 1, 3, 7, 14]);
    expect(MESSAGE_TEMPLATES[0].body).toMatch(/month/);
    expect(MESSAGE_TEMPLATES[0].body).toMatch(/How many people/);
    expect(MESSAGE_TEMPLATES[0].body).toMatch(/budget/);
  });
  it('picks the next message and fills names', () => {
    expect(templateFor(0, false).step).toBe(0);
    expect(templateFor(0, true).step).toBe(1);
    expect(templateFor(3, true).step).toBe(4);
    expect(templateFor(9, true).step).toBe(4);
    expect(fillTemplate('Hi {name}, I am {rep} ({trip})', { name: 'Jane Sample', rep: 'Emma (Sales)', trip: 'Japan' })).toBe('Hi Jane, I am Emma (Japan)');
    expect(fillTemplate('Hi {name}', {})).toBe('Hi there');
  });
  it('gives the local time of common markets only', () => {
    expect(localTimeIn('GB', new Date('2027-01-15T12:00:00Z'))).toBe('12:00');
    expect(localTimeIn('ZZ')).toBe('');
  });
});
