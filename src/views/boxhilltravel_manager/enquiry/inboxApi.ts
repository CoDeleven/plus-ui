/**
 * Loads the merged inbox (see inbox.ts): the Messages list and the Enquiries list, newest first,
 * each in one call. A user with only one of the two permissions gets the rows that list allows.
 */
import { listCustomerContactUs } from '@/api/boxhilltravel_manager/contact_us';
import { listEnquiry } from '@/api/boxhilltravel_manager/enquiry';
import { checkPermi } from '@/utils/permission';
import { isForbidden } from '@/views/dashboard/homeData';
import { INBOX_LIMIT, type InboxRow, mergeInbox } from './inbox';

/** Permission to read Messages (contact_us) and the enquiry pipeline */
export const MESSAGES_LIST_PERM = 'boxhilltravel_manager:contact_us:list';
export const ENQUIRY_LIST_PERM = 'boxhilltravel_manager:enquiry:list';
/** Either permission opens the merged Enquiries page */
export const INBOX_PERMS = [ENQUIRY_LIST_PERM, MESSAGES_LIST_PERM];

export interface InboxLoad {
  rows: InboxRow[];
  /** More records exist than were read */
  truncated: boolean;
}

const pageOf = async <T>(allowed: boolean, load: () => Promise<{ data?: { rows?: T[]; total?: number } }>) => {
  if (!allowed) return undefined;
  try {
    return (await load()).data;
  } catch (error) {
    if (isForbidden(error)) return undefined;
    throw error;
  }
};

export const loadInbox = async (): Promise<InboxLoad> => {
  const [messages, enquiries] = await Promise.all([
    pageOf(checkPermi([MESSAGES_LIST_PERM]), () => listCustomerContactUs({ pageNum: 1, pageSize: INBOX_LIMIT }) as any),
    pageOf(checkPermi([ENQUIRY_LIST_PERM]), () => listEnquiry({ pageNum: 1, pageSize: INBOX_LIMIT } as any) as any)
  ]);
  if (!messages && !enquiries) throw Object.assign(new Error('403'), { code: 403 });
  const total = Math.max(Number((messages as any)?.total ?? 0), Number((enquiries as any)?.total ?? 0));
  return { rows: mergeInbox((messages as any)?.rows, (enquiries as any)?.rows), truncated: total > INBOX_LIMIT };
};
