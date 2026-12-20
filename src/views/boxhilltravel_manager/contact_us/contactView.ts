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

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** True when the message has an email address the in-admin reply can be sent to. */
export const hasReplyEmail = (email?: string): boolean => EMAIL_PATTERN.test(String(email ?? '').trim());

/**
 * Subject of the reply email. The backend sets it (CustomerContactUsManageServiceImpl.sendReply);
 * this mirrors it so staff see what the customer will receive. In English: the customer reads it.
 */
export const replyEmailSubject = (enquiryType?: string): string => {
  const type = String(enquiryType ?? '');
  return `Re: ${type.trim() ? type : 'Your enquiry'} [BoxHillTravel]`;
};

/** Reply rows the backend stored as not sent (sendStatus FAILED). */
export const isReplyFailed = (reply: { sendStatus?: string }): boolean =>
  String(reply.sendStatus ?? '').toUpperCase() === 'FAILED';

/** Reply history, newest first (the backend returns oldest first). */
export const newestRepliesFirst = <T extends { id: string | number; createTime?: string; sentAt?: string }>(
  replies: T[]
): T[] =>
  replies.toSorted((a, b) => {
    const at = String(b.sentAt || b.createTime || '').localeCompare(String(a.sentAt || a.createTime || ''));
    return at !== 0 ? at : String(b.id).localeCompare(String(a.id), undefined, { numeric: true });
  });

/** mailto: link (used by the mobile order page), or '' when there is no usable email address. */
export const replyMailto = (email?: string, subject?: string): string => {
  const address = String(email ?? '').trim();
  if (!EMAIL_PATTERN.test(address)) return '';
  const query = subject ? `?subject=${encodeURIComponent(subject)}` : '';
  return `mailto:${encodeURIComponent(address).replace(/%40/g, '@')}${query}`;
};
