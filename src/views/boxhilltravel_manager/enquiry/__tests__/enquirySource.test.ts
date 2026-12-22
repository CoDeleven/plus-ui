import { describe, expect, it } from 'vitest';
import { enquirySource, mailtoLink, messageExcerpt, parseEnquiryMessage, whatsappNumberOf } from '../enquirySource';

// Messages in the shapes the website forms write (holidays repo); names and numbers are made up
const FREE_QUOTE = [
  'Free tailor-made quote request',
  'Destination(s): Vietnam, Cambodia',
  'When: March 2027',
  'Travellers: 2 adults, 1 child',
  'Hotel level: 4-star',
  'Preferred contact: WhatsApp',
  'WhatsApp number: +61 400 000 000',
  'Notes: First time in Asia'
].join('\n');

const CUSTOMISE = [
  'CUSTOMISE THIS TOUR (tour page request)',
  'Tour to customise: Sample Tour (ABC123)',
  'Destination(s): Japan',
  'Trip type: Private (customised)',
  'Tour page: https://example.com/tours/sample/ABC123',
  '',
  'REQUESTED CHANGES',
  '- More days in Kyoto',
  '',
  'When: 10 May 2027 to 20 May 2027',
  'Travellers: 2 adults',
  'Preferred contact: Email'
].join('\n');

const CONTACT = ['Can you help with a family trip?', '', 'Travellers: 4 adults', 'Hotel level: 5-star', 'Preferred contact: Email'].join('\n');

describe('enquirySource', () => {
  it('tells the website forms apart', () => {
    expect(enquirySource('Tailor-made quote', FREE_QUOTE)).toBe('FREE_QUOTE');
    expect(enquirySource('Tailor-made quote', CUSTOMISE)).toBe('CUSTOMISE');
    expect(enquirySource('Itinerary email request', 'Requested the itinerary emailed for: X')).toBe('ITINERARY_EMAIL');
    expect(enquirySource('Package Customisation', CONTACT)).toBe('CONTACT_US');
    expect(enquirySource(undefined, undefined)).toBe('CONTACT_US');
  });
});

describe('parseEnquiryMessage', () => {
  it('reads the free-quote lines', () => {
    expect(parseEnquiryMessage(FREE_QUOTE)).toEqual({
      destination: 'Vietnam, Cambodia',
      when: 'March 2027',
      travellers: '2 adults, 1 child',
      hotelLevel: '4-star',
      preferredContact: 'WhatsApp',
      whatsapp: '+61 400 000 000',
      notes: 'First time in Asia'
    });
  });
  it('reads the customise lines and ignores unknown ones', () => {
    const parsed = parseEnquiryMessage(CUSTOMISE);
    expect(parsed.tour).toBe('Sample Tour (ABC123)');
    expect(parsed.travelStyle).toBe('Private (customised)');
    expect(parsed.when).toBe('10 May 2027 to 20 May 2027');
    expect(parsed.travellers).toBe('2 adults');
  });
  it('handles empty input', () => {
    expect(parseEnquiryMessage(undefined)).toEqual({});
    expect(parseEnquiryMessage('Destination(s): -')).toEqual({});
  });
});

describe('messageExcerpt', () => {
  it('keeps only the customer words', () => {
    expect(messageExcerpt(CONTACT)).toBe('Can you help with a family trip?');
    expect(messageExcerpt(CUSTOMISE)).toBe('- More days in Kyoto');
    expect(messageExcerpt(FREE_QUOTE)).toBe('First time in Asia');
  });
  it('cuts long text', () => {
    expect(messageExcerpt('x'.repeat(300), 10)).toBe(`${'x'.repeat(9)}…`);
  });
});

describe('contact links', () => {
  it('prefers the phone column, then a number in the message', () => {
    expect(whatsappNumberOf('+1 555 0100', { whatsapp: '+61 400' })).toBe('+1 555 0100');
    expect(whatsappNumberOf('', { whatsapp: '+61 400' })).toBe('+61 400');
    expect(whatsappNumberOf('', {})).toBe('');
  });
  it('builds a mailto link only for a real address', () => {
    expect(mailtoLink('a@b.co', 'Re: Hello')).toBe('mailto:a@b.co?subject=Re%3A%20Hello');
    expect(mailtoLink('nope')).toBe('');
  });
});
