/**
 * One inbox for everything the website sends (owner decision: Messages merged into Enquiries).
 *
 * Every website form lands in the same table (holidays_customer_contact_us), so Messages and
 * Enquiries were two views of the same rows. The Enquiries page now shows them in two tabs:
 * - Sales enquiries: free quote, tailor-made, Customise this tour, tour bookings, itinerary emails
 * - Other messages: Contact Us general questions, feedback, partners, existing customers, spam
 *
 * The backend cannot filter by these tabs or store a staff choice yet (holidays#269), so the page
 * loads the newest records once (two list calls) and sorts them here. A staff "Move to sales" /
 * "Not a sales enquiry" is kept in this browser until the server stores it.
 */
import type { CustomerContactUsVO } from '@/api/boxhilltravel_manager/contact_us/types';
import type { EnquiryListVO } from '@/api/boxhilltravel_manager/enquiry/types';
import { todayText } from './tailorMade';

export type InboxTab = 'sales' | 'other';

/** One record with the fields of both list APIs (Messages list + Enquiries list) */
export type InboxRow = Partial<CustomerContactUsVO> &
  Partial<EnquiryListVO> & {
    id: string | number;
    enquiryCategory?: string;
    pipelineStatus?: string;
    nextFollowUp?: string;
    readStatus?: number;
  };

/** Newest records read per list call; older ones are reached by search on the server lists */
export const INBOX_LIMIT = 1000;

/** Website enquiry types that are sales requests even when the server files them as GENERAL */
const SALES_TYPES = new Set(
  [
    'tailor-made quote',
    'package customisation',
    'group travel',
    'tour booking',
    'flight-only booking',
    'travel insurance',
    'itinerary email request'
  ].map(t => t.toLowerCase())
);

/** The default tab, before any staff choice */
export const defaultTabOf = (row: Pick<InboxRow, 'enquiryCategory' | 'enquiryType'>): InboxTab => {
  if (row.enquiryCategory === 'TAILOR_MADE') return 'sales';
  return SALES_TYPES.has(String(row.enquiryType || '').trim().toLowerCase()) ? 'sales' : 'other';
};

/* ---------- staff choices ("Move to sales enquiries" / "Not a sales enquiry") ---------- */
const OVERRIDES_KEY = 'bht-enquiry-tab-overrides';
export type TabOverrides = Record<string, InboxTab>;

export const readOverrides = (storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): TabOverrides => {
  try {
    const parsed = JSON.parse(storage?.getItem(OVERRIDES_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

/** Saves a choice; choosing the default tab removes the entry */
export const saveOverride = (
  row: Pick<InboxRow, 'id' | 'enquiryCategory' | 'enquiryType'>,
  tab: InboxTab,
  storage: Pick<Storage, 'getItem' | 'setItem'> | undefined = globalThis.localStorage
): TabOverrides => {
  const next = { ...readOverrides(storage) };
  if (defaultTabOf(row) === tab) delete next[String(row.id)];
  else next[String(row.id)] = tab;
  storage?.setItem(OVERRIDES_KEY, JSON.stringify(next));
  return next;
};

export const tabOf = (row: Pick<InboxRow, 'id' | 'enquiryCategory' | 'enquiryType'>, overrides: TabOverrides = {}): InboxTab =>
  overrides[String(row.id)] || defaultTabOf(row);

/* ---------- what needs attention ---------- */
const CLOSED = new Set(['WON', 'LOST']);
export const isUnread = (row: Pick<InboxRow, 'readStatus'>) => row.readStatus === 0;
export const isOverdueFollowUp = (row: Pick<InboxRow, 'nextFollowUp' | 'pipelineStatus'>, today = todayText()) =>
  !!row.nextFollowUp && row.nextFollowUp < today && !CLOSED.has(String(row.pipelineStatus || 'NEW'));
export const isNewSales = (row: Pick<InboxRow, 'pipelineStatus'>) => !row.pipelineStatus || row.pipelineStatus === 'NEW';

/** A sales enquiry needs attention when nobody has contacted the customer yet, nobody has opened
 * it, or its follow-up date has passed (closed ones never). Each record counts once. */
export const needsAttention = (row: InboxRow, today = todayText()) =>
  !CLOSED.has(String(row.pipelineStatus || 'NEW')) && (isNewSales(row) || isUnread(row) || isOverdueFollowUp(row, today));

export interface InboxCounts {
  sales: number;
  other: number;
  /** Sales enquiries needing attention (new, unread or overdue; each counted once) */
  salesAttention: number;
  salesNew: number;
  salesOverdue: number;
  otherUnread: number;
}

export const inboxCounts = (rows: InboxRow[], overrides: TabOverrides = {}, today = todayText()): InboxCounts => {
  const counts: InboxCounts = { sales: 0, other: 0, salesAttention: 0, salesNew: 0, salesOverdue: 0, otherUnread: 0 };
  rows.forEach(row => {
    if (tabOf(row, overrides) === 'sales') {
      counts.sales++;
      if (needsAttention(row, today)) counts.salesAttention++;
      if (isNewSales(row)) counts.salesNew++;
      if (isOverdueFollowUp(row, today)) counts.salesOverdue++;
    } else {
      counts.other++;
      if (isUnread(row)) counts.otherUnread++;
    }
  });
  return counts;
};

/** Merges the two list answers by id; Messages fields first, Enquiries fields on top */
export const mergeInbox = (messages: CustomerContactUsVO[] | undefined, enquiries: EnquiryListVO[] | undefined): InboxRow[] => {
  const byId = new Map<string, InboxRow>();
  (messages || []).forEach(m => byId.set(String(m.id), { ...(m as any) }));
  (enquiries || []).forEach(e => {
    const key = String(e.id);
    const base = byId.get(key) || ({} as InboxRow);
    const merged: InboxRow = { ...base, ...(e as any) };
    // The Enquiries list leaves these empty: keep the Messages values
    (['assigneeName', 'readStatus', 'phoneNumber', 'emailAddress', 'fullName'] as const).forEach(field => {
      if ((merged as any)[field] == null || (merged as any)[field] === '') (merged as any)[field] = (base as any)[field];
    });
    byId.set(key, merged);
  });
  return [...byId.values()].toSorted((a, b) => {
    const at = String(b.createTime || '').localeCompare(String(a.createTime || ''));
    return at !== 0 ? at : String(b.id).localeCompare(String(a.id), undefined, { numeric: true });
  });
};

/* ---------- filters (the page filters on the loaded records) ---------- */
export interface InboxFilter {
  tab?: InboxTab;
  keyword?: string;
  /** a staff id, or 'me' with `me` set */
  assigneeId?: string;
  me?: string | number;
  /** 'YYYY-MM-DD' */
  from?: string;
  to?: string;
  /** comma list of pipeline statuses */
  pipelineStatus?: string;
  overdueOnly?: boolean;
  followUpBefore?: string;
  attentionOnly?: boolean;
  unreadOnly?: boolean;
  readStatus?: number;
  handleStatus?: number;
}

const text = (value: unknown) => String(value ?? '').toLowerCase();

export const filterInbox = (rows: InboxRow[], filter: InboxFilter, overrides: TabOverrides = {}, today = todayText()): InboxRow[] => {
  const keyword = text(filter.keyword).trim();
  const statuses = filter.pipelineStatus ? filter.pipelineStatus.split(',').filter(Boolean) : [];
  const assignee = filter.assigneeId === 'me' ? String(filter.me ?? '') : filter.assigneeId;
  return rows.filter(row => {
    if (filter.tab && tabOf(row, overrides) !== filter.tab) return false;
    if (keyword) {
      const hay = [row.fullName, row.emailAddress, row.phoneNumber, row.message, row.enquiryType, row.destination, row.tourName].map(text).join(' ');
      if (!hay.includes(keyword)) return false;
    }
    if (assignee && String(row.assigneeId ?? '') !== String(assignee)) return false;
    const day = String(row.createTime || '').slice(0, 10);
    if (filter.from && day < filter.from) return false;
    if (filter.to && day > filter.to) return false;
    if (statuses.length && !statuses.includes(String(row.pipelineStatus || 'NEW'))) return false;
    if (filter.overdueOnly && !isOverdueFollowUp(row, today)) return false;
    if (filter.followUpBefore && !(row.nextFollowUp && row.nextFollowUp <= filter.followUpBefore)) return false;
    if (filter.attentionOnly && !needsAttention(row, today)) return false;
    if (filter.unreadOnly && !isUnread(row)) return false;
    if (filter.readStatus != null && row.readStatus !== filter.readStatus) return false;
    if (filter.handleStatus != null && (row.handleStatus ?? 0) !== filter.handleStatus) return false;
    return true;
  });
};

/** Pipeline status counts of a set of rows (status tabs of the Sales tab) */
export const statusCounts = (rows: InboxRow[]): Record<string, number> =>
  rows.reduce<Record<string, number>>((acc, row) => {
    const status = String(row.pipelineStatus || 'NEW');
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {});
