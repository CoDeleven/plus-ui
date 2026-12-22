/**
 * Where an enquiry came from, and the trip details the website forms put in the message text.
 *
 * Every website form posts to the same endpoint (POST /api/v1/contact-us) and lands in one table
 * (holidays_customer_contact_us). The forms send name, email, phone, enquiryType and message only:
 * destination, dates, travellers, hotel level and the preferred contact way are written into the
 * message as "Label: value" lines (holidays repo: QuoteFormCard.vue, contact.vue, customiseTrip.ts,
 * contactMethod.ts). This file reads those lines back so staff see them as fields.
 */

/** Source keys; the label is `tmSource<KEY>` in the locale files */
export type EnquirySource = 'FREE_QUOTE' | 'CUSTOMISE' | 'ITINERARY_EMAIL' | 'CONTACT_US';

export const enquirySource = (enquiryType?: string, message?: string): EnquirySource => {
  const type = String(enquiryType || '').trim();
  const firstLine = String(message || '')
    .trim()
    .split('\n')[0]
    .trim()
    .toUpperCase();
  if (type === 'Itinerary email request') return 'ITINERARY_EMAIL';
  if (firstLine.startsWith('CUSTOMISE THIS TOUR')) return 'CUSTOMISE';
  if (type === 'Tailor-made quote' || firstLine.startsWith('FREE TAILOR-MADE QUOTE')) return 'FREE_QUOTE';
  return 'CONTACT_US';
};

/** Field key -> the labels the website writes for it (first match wins) */
const FIELD_LABELS: Record<string, string[]> = {
  destination: ['Destination(s)', 'Destinations', 'Destination'],
  tour: ['Tour to customise'],
  when: ['When', 'Travel dates', 'Dates'],
  travellers: ['Travellers', 'Travelers'],
  hotelLevel: ['Hotel level', 'Hotels'],
  travelStyle: ['Travel style', 'Trip type', 'Style'],
  budget: ['Budget', 'Budget per person'],
  preferredContact: ['Preferred contact'],
  whatsapp: ['WhatsApp number', 'WhatsApp / phone', 'WhatsApp'],
  phone: ['Phone number'],
  bestTime: ['Best time to call'],
  country: ['Country', 'Country of residence'],
  tourPage: ['Tour page'],
  notes: ['Notes']
};

export type MessageFieldKey = keyof typeof FIELD_LABELS;
export const MESSAGE_FIELD_KEYS = Object.keys(FIELD_LABELS) as MessageFieldKey[];

const labelToKey = new Map<string, MessageFieldKey>();
MESSAGE_FIELD_KEYS.forEach(key => FIELD_LABELS[key].forEach(label => labelToKey.set(label.toLowerCase(), key)));

/**
 * "Label: value" lines found in the message, by field key. Lines may start with "- " (the
 * customise form lists changes that way). Unknown labels are ignored; the first value wins.
 */
export const parseEnquiryMessage = (message?: string): Partial<Record<MessageFieldKey, string>> => {
  const result: Partial<Record<MessageFieldKey, string>> = {};
  String(message || '')
    .split(/\r?\n/)
    .forEach(raw => {
      const line = raw.trim().replace(/^-\s+/, '');
      const at = line.indexOf(':');
      if (at <= 0) return;
      const key = labelToKey.get(line.slice(0, at).trim().toLowerCase());
      const value = line.slice(at + 1).trim();
      if (key && value && value !== '-' && result[key] === undefined) result[key] = value;
    });
  return result;
};

/** First number found for WhatsApp: the phone column, else a number written in the message */
export const whatsappNumberOf = (phoneNumber?: string, parsed?: Partial<Record<MessageFieldKey, string>>) =>
  String(phoneNumber || '').trim() || parsed?.whatsapp || parsed?.phone || '';

/** mailto: link with a subject, or '' when there is no usable address */
export const mailtoLink = (email?: string, subject?: string) => {
  const address = String(email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return '';
  return `mailto:${address}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
};

/** Header lines the forms add before the details */
const HEADER_LINES = /^(free tailor-made quote request|customise this tour.*|requested changes)$/i;

/**
 * The customer's own words for the list: the message without the "Label: value" lines read above
 * and without the form headers; falls back to the Notes line. Cut to `max` characters.
 */
export const messageExcerpt = (message?: string, max = 160): string => {
  const lines = String(message || '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => {
      if (!line || HEADER_LINES.test(line)) return false;
      const bare = line.replace(/^-\s+/, '');
      const at = bare.indexOf(':');
      return !(at > 0 && labelToKey.has(bare.slice(0, at).trim().toLowerCase()));
    });
  const text = (lines.join(' ') || parseEnquiryMessage(message).notes || '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};
