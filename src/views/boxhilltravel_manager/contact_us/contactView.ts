/**
 * Enquiry types the website sends (holidays: app/pages/contact.vue and the home quote form),
 * mapped to i18n keys so the admin shows them in its own language. Unknown types are shown as sent.
 */
const ENQUIRY_TYPE_KEYS: Record<string, string> = {
  'general enquiry': 'enquiryTypeGeneral',
  'tour booking': 'enquiryTypeBooking',
  'package customisation': 'enquiryTypeCustomisation',
  'group travel': 'enquiryTypeGroup',
  'flight-only booking': 'enquiryTypeFlight',
  'travel insurance': 'enquiryTypeInsurance',
  'feedback / complaint': 'enquiryTypeFeedback',
  other: 'enquiryTypeOther',
  'tailor-made quote': 'enquiryTypeQuote'
};

export const enquiryTypeKey = (type?: string): string | undefined => ENQUIRY_TYPE_KEYS[String(type ?? '').trim().toLowerCase()];

/** mailto: link to reply to a message, or '' when there is no usable email address. */
export const replyMailto = (email?: string, subject?: string): string => {
  const address = String(email ?? '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return '';
  const query = subject ? `?subject=${encodeURIComponent(subject)}` : '';
  return `mailto:${encodeURIComponent(address).replace(/%40/g, '@')}${query}`;
};
