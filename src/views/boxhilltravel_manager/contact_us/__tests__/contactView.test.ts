import { describe, expect, it } from 'vitest';
import {
  enquiryTypeKey,
  hasReplyEmail,
  isReplyFailed,
  newestRepliesFirst,
  replyEmailSubject,
  replyMailto
} from '../contactView';

describe('enquiryTypeKey', () => {
  it('knows the website enquiry types, case-insensitively', () => {
    expect(enquiryTypeKey('General Enquiry')).toBe('enquiryTypeGeneral');
    expect(enquiryTypeKey('Tailor-made quote')).toBe('enquiryTypeQuote');
    expect(enquiryTypeKey(' feedback / complaint ')).toBe('enquiryTypeFeedback');
    expect(enquiryTypeKey('Something new')).toBeUndefined();
    expect(enquiryTypeKey(undefined)).toBeUndefined();
  });
});

describe('replyMailto', () => {
  it('builds a mailto link with an encoded subject', () => {
    expect(replyMailto('a.b@example.com', 'Re: Tour Booking')).toBe('mailto:a.b@example.com?subject=Re%3A%20Tour%20Booking');
  });
  it('rejects unusable addresses', () => {
    expect(replyMailto('')).toBe('');
    expect(replyMailto('not an email')).toBe('');
    expect(replyMailto('x@y.com?bcc=evil@z.com')).not.toContain('?bcc');
  });
});

describe('hasReplyEmail', () => {
  it('accepts a usable address and rejects the rest', () => {
    expect(hasReplyEmail(' jane@example.com ')).toBe(true);
    expect(hasReplyEmail('')).toBe(false);
    expect(hasReplyEmail(undefined)).toBe(false);
    expect(hasReplyEmail('jane at example')).toBe(false);
  });
});

describe('replyEmailSubject', () => {
  it('matches the subject the backend sends', () => {
    expect(replyEmailSubject('Tour Booking')).toBe('Re: Tour Booking [BoxHillTravel]');
    expect(replyEmailSubject('')).toBe('Re: Your enquiry [BoxHillTravel]');
    expect(replyEmailSubject('   ')).toBe('Re: Your enquiry [BoxHillTravel]');
    expect(replyEmailSubject(undefined)).toBe('Re: Your enquiry [BoxHillTravel]');
  });
});

describe('isReplyFailed', () => {
  it('reads the backend send status', () => {
    expect(isReplyFailed({ sendStatus: 'FAILED' })).toBe(true);
    expect(isReplyFailed({ sendStatus: 'SUCCESS' })).toBe(false);
    expect(isReplyFailed({})).toBe(false);
  });
});

describe('newestRepliesFirst', () => {
  it('puts the latest reply on top without changing the input', () => {
    const input = [
      { id: 1, sentAt: '2026-12-01 10:00:00' },
      { id: 3, sentAt: '2026-12-03 09:00:00' },
      { id: 2, sentAt: '2026-12-02 08:00:00' }
    ];
    expect(newestRepliesFirst(input).map(r => r.id)).toEqual([3, 2, 1]);
    expect(input[0].id).toBe(1);
  });
});
