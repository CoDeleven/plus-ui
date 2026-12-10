import { describe, expect, it } from 'vitest';
import { enquiryTypeKey, replyMailto } from '../contactView';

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
