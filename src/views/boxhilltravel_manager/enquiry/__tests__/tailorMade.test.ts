import { describe, expect, it } from 'vitest';
import {
  addDaysText,
  allowedStatusMoves,
  depositPreview,
  isOverdue,
  perPerson,
  proposalLink,
  renumberDays,
  sendProblems,
  tripDates
} from '../tailorMade';

describe('allowedStatusMoves (same rules as EnquiryPipelineStatus.validateStaffMove)', () => {
  it('never offers system-only statuses', () => {
    expect(allowedStatusMoves('NEW')).toEqual(['CONTACTED', 'PROPOSAL_SENT', 'ON_HOLD', 'LOST']);
    expect(allowedStatusMoves('ACCEPTED')).not.toContain('WON');
    expect(allowedStatusMoves('ACCEPTED')).toContain('LOST');
  });
  it('locks won enquiries and only reopens lost ones to Contacted', () => {
    expect(allowedStatusMoves('WON')).toEqual([]);
    expect(allowedStatusMoves('LOST')).toEqual(['CONTACTED']);
  });
});

describe('dates', () => {
  it('works out end date and nights from the start date and day count', () => {
    expect(tripDates('2027-10-04', 12)).toEqual({ endDate: '2027-10-15', nights: 11 });
    expect(tripDates(undefined, 3)).toEqual({ endDate: undefined, nights: 2 });
    expect(addDaysText('2027-02-27', 2)).toBe('2027-03-01');
  });
  it('renumbers days and fills dates in order', () => {
    const days = renumberDays([{ dayNumber: 5, title: 'b' }, { dayNumber: 2, title: 'a' }] as any, '2027-10-04');
    expect(days.map(d => [d.dayNumber, d.dayDate])).toEqual([
      [1, '2027-10-04'],
      [2, '2027-10-05']
    ]);
  });
  it('flags overdue follow-ups on open enquiries only', () => {
    expect(isOverdue('2026-12-10', 'CONTACTED', '2026-12-18')).toBe(true);
    expect(isOverdue('2026-12-10', 'WON', '2026-12-18')).toBe(false);
    expect(isOverdue('2026-12-18', 'NEW', '2026-12-18')).toBe(false);
  });
});

describe('money', () => {
  it('splits the price per person', () => {
    expect(perPerson(9800, 2, 0)).toBe(4900);
    expect(perPerson(1000, 0, 0)).toBeUndefined();
  });
});

describe('depositPreview (TailorMadeDepositCalculator)', () => {
  const base = { travellers: 2, total: 9800, startDate: '2027-10-04', today: '2026-12-18' };
  it('takes USD 500 per traveller, nothing else', () => {
    expect(depositPreview(base)).toEqual({ depositAllowed: true, dueNow: 1000, balance: 8800, balanceDueDate: '2027-08-05' });
    expect(depositPreview({ ...base, travellers: 3 })).toMatchObject({ dueNow: 1500, balance: 8300 });
  });
  it('asks for the full price within 60 days of departure', () => {
    expect(depositPreview({ ...base, startDate: '2027-02-10' })).toMatchObject({ depositAllowed: false, dueNow: 9800, reason: 'tooClose' });
  });
  it('asks for the full price when the deposit covers it', () => {
    expect(depositPreview({ ...base, total: 1000 })).toMatchObject({ depositAllowed: false, dueNow: 1000, reason: 'coversTotal' });
  });
});

describe('sendProblems (TmProposalServiceImpl.validateBeforeSend)', () => {
  it('lists every reason the server would refuse to send', () => {
    expect(
      sendProblems({ dayCount: 0, total: 0, hotelLevel: '', startDate: '2026-01-01', hasContact: false, today: '2026-12-18' })
    ).toEqual(['tmProblemNoDays', 'tmProblemNoPrice', 'tmProblemNoHotelLevel', 'tmProblemStartInPast', 'tmProblemNoContact']);
  });
  it('passes a complete version', () => {
    expect(
      sendProblems({ dayCount: 3, total: 9800, hotelLevel: 'MIXED', startDate: '2027-10-04', hasContact: true, today: '2026-12-18' })
    ).toEqual([]);
  });
});

describe('proposalLink', () => {
  it('builds the open link only when the API gives a token or URL', () => {
    expect(proposalLink({ proposalNo: 'TM1', accessToken: 'abc' }, 'https://x.test')).toBe('https://x.test/tailor-made/proposal/TM1/abc');
    expect(proposalLink({ proposalNo: 'TM1' })).toBeUndefined();
    expect(proposalLink({ proposalUrl: 'https://y.test/p' })).toBe('https://y.test/p');
  });
});
