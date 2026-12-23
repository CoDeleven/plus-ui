/**
 * Customer follow-up (CRM) on Bookings > Enquiries (owner decision, Website item 339).
 *
 * One customer list for website enquiries, Meta lead forms and WhatsApp / email / Messenger
 * contacts, with source and campaign, sales rep, follow-up date, notes history, link to quotes
 * and orders, a monthly report and group matching. The backend part is the developer issue
 * "Backend: customer follow-up (CRM) on Enquiries + one-time import of the lead sheet".
 *
 * Until that backend is live, everything here is behind CRM_ENABLED (VITE_ENQUIRY_CRM=true). With
 * VITE_TAILOR_MADE_MOCK=true on the dev server the mock answers the new endpoints with made-up data.
 */
import type { EnquiryListVO, EnquiryStatus } from '@/api/boxhilltravel_manager/enquiry/types';

/** The CRM screens are shown (needs the backend of the CRM issue, or the dev mock) */
export const CRM_ENABLED = import.meta.env.VITE_ENQUIRY_CRM === 'true' || (import.meta.env.DEV && import.meta.env.VITE_TAILOR_MADE_MOCK === 'true');

/**
 * Owner's steps: New -> Replied -> Quote sent -> Negotiating -> Deposit paid / Won, or Lost.
 * Codes are the backend codes (CONTACTED is shown as "Replied", PROPOSAL_SENT as "Quote sent").
 * ACCEPTED (quote accepted, waiting for the deposit) and WON (deposit paid) are set by the system.
 */
export const CRM_STEPS: EnquiryStatus[] = ['NEW', 'CONTACTED', 'PROPOSAL_SENT', 'NEGOTIATING', 'ACCEPTED', 'WON', 'LOST'];

/** Statuses staff may choose (ACCEPTED and WON come from the quote and the payment) */
export const CRM_STAFF_STATUSES: EnquiryStatus[] = ['NEW', 'CONTACTED', 'PROPOSAL_SENT', 'NEGOTIATING', 'ON_HOLD', 'LOST'];

/** Owner's lost reasons, in this order. OTHER needs a note. */
export const CRM_LOST_REASONS = ['NO_RESPONSE', 'BOOKED_ELSEWHERE', 'PRICE', 'DATES_CHANGED', 'OTHER'];

/** Where the customer came from */
export const LEAD_SOURCES = ['WEBSITE', 'META_LEAD_FORM', 'META_AD', 'WHATSAPP', 'EMAIL', 'REFERRAL', 'REPEAT', 'OTHER', 'UNKNOWN'] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

/** How we talk with the customer (stored in replyChannel) */
export const CRM_CHANNELS = ['EMAIL', 'WHATSAPP', 'MESSENGER', 'INSTAGRAM', 'PHONE'] as const;

/** Quick views on the Sales tab */
export type CrmView = 'all' | 'due' | 'unassigned' | 'group';
export const CRM_VIEWS: CrmView[] = ['all', 'due', 'unassigned', 'group'];

/** The CRM fields a list row or detail may carry (all optional until the backend has them) */
export interface CrmFields {
  leadSource?: LeadSource | string;
  campaign?: string;
  chatUrl?: string;
  firstContactDate?: string;
  quoteSentDate?: string;
  quotedPriceText?: string;
  finalPriceUsd?: number;
  confirmedDepartureDate?: string;
  openToGroup?: boolean;
  groupCode?: string;
  tripRequirements?: string;
}

type Row = Pick<EnquiryListVO, 'pipelineStatus' | 'nextFollowUp' | 'assigneeId'> & CrmFields;

const CLOSED = new Set(['WON', 'LOST']);
export const isOpen = (status?: string) => !CLOSED.has(status || 'NEW');

/** 'due' = follow-up today, 'overdue' = before today, '' = later or none (closed never due) */
export const followUpState = (row: Pick<Row, 'nextFollowUp' | 'pipelineStatus'>, today: string): 'due' | 'overdue' | '' => {
  const date = String(row.nextFollowUp || '').slice(0, 10);
  if (!date || !isOpen(row.pipelineStatus)) return '';
  if (date < today) return 'overdue';
  return date === today ? 'due' : '';
};

export const inCrmView = (row: Row, view: CrmView, today: string): boolean => {
  if (view === 'due') return followUpState(row, today) !== '';
  if (view === 'unassigned') return isOpen(row.pipelineStatus) && (row.assigneeId == null || row.assigneeId === '');
  if (view === 'group') return !!row.openToGroup && isOpen(row.pipelineStatus);
  return true;
};

export const crmViewCounts = (rows: Row[], today: string): Record<CrmView, number> => {
  const counts = { all: rows.length, due: 0, unassigned: 0, group: 0 } as Record<CrmView, number>;
  rows.forEach(row => (['due', 'unassigned', 'group'] as CrmView[]).forEach(view => inCrmView(row, view, today) && counts[view]++));
  return counts;
};

/** Due view order: overdue first (oldest first), then due today */
export const sortByFollowUp = <T extends Row>(rows: T[]): T[] =>
  rows.toSorted((a, b) => String(a.nextFollowUp || '9999').localeCompare(String(b.nextFollowUp || '9999')));

/* ---------- group matching ---------- */

/** "Beijing, Xi'an & Shanghai" -> "beijing xian shanghai" (for comparing tours typed by hand) */
export const destinationKey = (text?: string) =>
  String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Travel month 'YYYY-MM' from a confirmed date, a start date or text like "Oct 2027" / "15/10/2027" */
export const travelMonth = (row: { confirmedDepartureDate?: string; startDate?: string; travelWhen?: string }): string => {
  const exact = row.confirmedDepartureDate || row.startDate;
  if (exact && /^\d{4}-\d{2}/.test(exact)) return exact.slice(0, 7);
  const text = String(row.travelWhen || '').toLowerCase();
  const dmy = text.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}`;
  const named = text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*(\d{4})\b/);
  if (named) return `${named[2]}-${String(MONTHS.indexOf(named[1]) + 1).padStart(2, '0')}`;
  return '';
};

/** Months between two 'YYYY-MM' values */
const monthGap = (a: string, b: string) => {
  const [ay, am] = a.split('-').map(Number);
  const [by, bm] = b.split('-').map(Number);
  return Math.abs(ay * 12 + am - (by * 12 + bm));
};

/** Share of words of the shorter destination text found in the other (0..1) */
export const destinationOverlap = (a?: string, b?: string) => {
  const wa = new Set(destinationKey(a).split(' ').filter(w => w.length > 2));
  const wb = new Set(destinationKey(b).split(' ').filter(w => w.length > 2));
  if (!wa.size || !wb.size) return 0;
  const [small, big] = wa.size <= wb.size ? [wa, wb] : [wb, wa];
  let hits = 0;
  small.forEach(w => big.has(w) && hits++);
  return hits / small.size;
};

export interface GroupCandidate {
  id: string | number;
  tourId?: string | number;
  destination?: string;
  tourName?: string;
  travelWhen?: string;
  startDate?: string;
  confirmedDepartureDate?: string;
  openToGroup?: boolean;
  pipelineStatus?: string;
}

/**
 * Other open customers who could travel together with `target`: same tour (or at least half of
 * the destination words in common) and a travel month at most `monthWindow` apart. Customers who
 * said yes to joining a group come first, then the closest month.
 */
export const groupMatches = <T extends GroupCandidate>(target: GroupCandidate, rows: T[], monthWindow = 1): T[] => {
  const month = travelMonth(target);
  const place = target.tourName || target.destination;
  if (!month || !(target.tourId || place)) return [];
  return rows
    .filter(row => String(row.id) !== String(target.id) && isOpen(row.pipelineStatus))
    .filter(row => (target.tourId && row.tourId ? String(row.tourId) === String(target.tourId) : destinationOverlap(place, row.tourName || row.destination) >= 0.5))
    .filter(row => {
      const other = travelMonth(row);
      return !!other && monthGap(month, other) <= monthWindow;
    })
    .toSorted((a, b) => Number(!!b.openToGroup) - Number(!!a.openToGroup) || monthGap(month, travelMonth(a)) - monthGap(month, travelMonth(b)));
};

/* ---------- monthly report ---------- */

export interface ReportRow {
  key: string;
  leads: number;
  quotes: number;
  won: number;
  lost: number;
  revenueUsd: number;
  /** won / leads, 0..1 */
  conversion: number;
}

export interface CrmReport {
  month: string;
  totals: ReportRow;
  bySource: ReportRow[];
  byRep: ReportRow[];
}

export interface ReportInput {
  createTime?: string;
  pipelineStatus?: string;
  leadSource?: string;
  campaign?: string;
  assigneeName?: string;
  quoteSentDate?: string;
  latestProposalVersion?: number;
  finalPriceUsd?: number;
}

const QUOTED = new Set(['PROPOSAL_SENT', 'NEGOTIATING', 'ACCEPTED', 'WON']);
/** A lead counts as quoted when a quote went out, whatever its status now */
export const wasQuoted = (row: ReportInput) => !!row.quoteSentDate || !!row.latestProposalVersion || QUOTED.has(row.pipelineStatus || '');

/** Key of the source line: "META_AD|Beijing & Shanghai" or "WEBSITE" */
export const sourceKey = (row: Pick<ReportInput, 'leadSource' | 'campaign'>) =>
  row.campaign ? `${row.leadSource || 'UNKNOWN'}|${row.campaign}` : row.leadSource || 'UNKNOWN';

const emptyRow = (key: string): ReportRow => ({ key, leads: 0, quotes: 0, won: 0, lost: 0, revenueUsd: 0, conversion: 0 });

/**
 * Leads received in `month` ('YYYY-MM'), with what happened to them so far: quoted, won, lost and
 * the final price of the won ones (cohort view: a lead of November won in December counts for
 * November). Same rule as the backend report endpoint.
 */
export const buildReport = (rows: ReportInput[], month: string, unassignedKey = ''): CrmReport => {
  const totals = emptyRow('total');
  const sources = new Map<string, ReportRow>();
  const reps = new Map<string, ReportRow>();
  rows
    .filter(row => String(row.createTime || '').slice(0, 7) === month)
    .forEach(row => {
      const lines = [totals, mapRow(sources, sourceKey(row)), mapRow(reps, row.assigneeName || unassignedKey)];
      lines.forEach(line => {
        line.leads++;
        if (wasQuoted(row)) line.quotes++;
        if (row.pipelineStatus === 'WON') {
          line.won++;
          line.revenueUsd += Number(row.finalPriceUsd) || 0;
        }
        if (row.pipelineStatus === 'LOST') line.lost++;
      });
    });
  const finish = (list: ReportRow[]) =>
    list.map(line => ({ ...line, revenueUsd: Math.round(line.revenueUsd * 100) / 100, conversion: line.leads ? line.won / line.leads : 0 })).toSorted((a, b) => b.leads - a.leads || a.key.localeCompare(b.key));
  return { month, totals: finish([totals])[0], bySource: finish([...sources.values()]), byRep: finish([...reps.values()]) };
};

const mapRow = (map: Map<string, ReportRow>, key: string) => {
  let row = map.get(key);
  if (!row) {
    row = emptyRow(key);
    map.set(key, row);
  }
  return row;
};

/* ---------- forms ---------- */

/** "2 pax", "3–4 pax", "2 adults + 1 child", "Family of 4" -> numbers (range: the higher one) */
export const parseGroupSize = (text?: string): { adults?: number; children?: number; range?: boolean } => {
  const low = String(text || '').toLowerCase();
  if (!low.trim()) return {};
  const adults = low.match(/(\d+)\s*(adults?|adt)/);
  const kids = low.match(/(\d+)\s*(child|children|kids?|chd)/);
  if (adults) return { adults: Number(adults[1]), children: kids ? Number(kids[1]) : 0 };
  const range = low.match(/^\s*(\d+)\s*[–—-]\s*(\d+)/);
  if (range) return { adults: Number(range[2]), children: 0, range: true };
  const num = low.match(/^\s*(\d+)/) || low.match(/\bof\s+(\d+)/);
  if (num) return { adults: Number(num[1]), children: kids ? Number(kids[1]) : 0 };
  return {};
};

/** Only http(s) links may be opened from the detail (chat links come from staff input) */
export const safeChatUrl = (url?: string) => (/^https:\/\/[^\s]+$/i.test(String(url || '').trim()) ? String(url).trim() : '');

/** USD amount for the report and the detail: "USD 1,234" */
export const usd = (value?: number) => (value || value === 0 ? `USD ${Math.round(Number(value)).toLocaleString('en-US')}` : '-');
