/**
 * Pure helpers for the tailor-made enquiry pipeline and proposal editor (#142).
 * Rules mirror the backend branches (EnquiryPipelineStatus, TmProposalServiceImpl,
 * TailorMadeDepositCalculator) so the screens show the same thing the server will enforce.
 */
import type { EnquiryStatus } from '@/api/boxhilltravel_manager/enquiry/types';
import type { TmDay, TmNonRefundableItem, TmVersionStatus } from '@/api/boxhilltravel_manager/tm_proposal/types';

type TagType = 'primary' | 'success' | 'info' | 'warning' | 'danger';

/** Pipeline tabs, in order. ON_HOLD exists in the backend enum and gets a tab only when used. */
export const PIPELINE_TABS: EnquiryStatus[] = ['NEW', 'CONTACTED', 'PROPOSAL_SENT', 'ACCEPTED', 'WON', 'LOST'];
export const ALL_STATUSES: EnquiryStatus[] = ['NEW', 'CONTACTED', 'PROPOSAL_SENT', 'ACCEPTED', 'WON', 'ON_HOLD', 'LOST'];

export const ENQUIRY_STATUS_TAG: Record<EnquiryStatus, TagType> = {
  NEW: 'info',
  CONTACTED: 'primary',
  PROPOSAL_SENT: 'warning',
  ACCEPTED: 'warning',
  WON: 'success',
  ON_HOLD: 'info',
  LOST: 'danger'
};

export const VERSION_STATUS_TAG: Record<string, TagType> = {
  DRAFT: 'info',
  SENT: 'primary',
  SUPERSEDED: 'info',
  CHANGES_REQUESTED: 'warning',
  ACCEPTED: 'success',
  EXPIRED: 'danger',
  WITHDRAWN: 'danger'
};

/** Lost reasons (sys_dict holidays_enquiry_lost_reason); OTHER needs a note */
export const LOST_REASONS = ['PRICE', 'BOOKED_ELSEWHERE', 'DATES_CHANGED', 'NO_RESPONSE', 'TRIP_CANCELLED', 'NOT_SERVICEABLE', 'DUPLICATE_SPAM', 'OTHER'];

/** Hotel levels (sys_dict holidays_hotel_level) */
export const HOTEL_LEVELS = ['STANDARD_3', 'SUPERIOR_4', 'DELUXE_5', 'MIXED'];

/** Staff can add these note types; STATUS and SYSTEM rows are written by the server */
export const NOTE_TYPES = ['NOTE', 'CALL', 'EMAIL', 'WHATSAPP'] as const;

/** Cancellation policy the backend puts on new proposals (CancellationPolicy.current()) */
export const DEFAULT_POLICY_CODE = 'STD-2026-12-10';
export const DEFAULT_VALID_DAYS = 14;
export const DEFAULT_DEPOSIT_PER_PERSON = 500;
/** boxhilltravel.deposit.balance-due-days-before-departure (#136) */
export const BALANCE_DUE_DAYS = 60;

/**
 * Statuses a staff member may pick from `current` (EnquiryPipelineStatus.validateStaffMove):
 * never ACCEPTED/WON (system only); nothing once WON; LOST from any open status; a LOST
 * enquiry can only be reopened to CONTACTED.
 */
export const allowedStatusMoves = (current?: EnquiryStatus): EnquiryStatus[] => {
  const from = current || 'NEW';
  if (from === 'WON') return [];
  if (from === 'LOST') return ['CONTACTED'];
  return (['NEW', 'CONTACTED', 'PROPOSAL_SENT', 'ON_HOLD', 'LOST'] as EnquiryStatus[]).filter(status => status !== from);
};

/** Open statuses: overdue follow-up only counts for these */
export const isOpenStatus = (status?: string) => !['WON', 'LOST'].includes(status || 'NEW');

/** 'YYYY-MM-DD' (or 'YYYY-MM-DD HH:mm:ss') of today in local time */
export const todayText = (now = new Date()) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

export const isOverdue = (nextFollowUp?: string, status?: string, today = todayText()) =>
  !!nextFollowUp && nextFollowUp.slice(0, 10) < today && isOpenStatus(status);

/** 'YYYY-MM-DD' + n days */
export const addDaysText = (date: string | undefined, days: number): string | undefined => {
  if (!date) return undefined;
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return undefined;
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};

/** Whole days from a to b ('YYYY-MM-DD') */
export const daysBetween = (from?: string, to?: string): number | undefined => {
  if (!from || !to) return undefined;
  const a = Date.parse(`${from.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${to.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return undefined;
  return Math.round((b - a) / 86400000);
};

/** End date and nights for a trip of `dayCount` days that starts on `startDate` */
export const tripDates = (startDate: string | undefined, dayCount: number) => {
  if (!startDate || dayCount < 1) return { endDate: undefined, nights: dayCount > 0 ? dayCount - 1 : undefined };
  return { endDate: addDaysText(startDate, dayCount - 1), nights: dayCount - 1 };
};

/** Days numbered 1..n in their current order, dates filled from the start date */
export const renumberDays = <T extends Pick<TmDay, 'dayNumber' | 'dayDate' | 'sortOrder'>>(days: T[], startDate?: string): T[] =>
  days.map((day, index) => ({
    ...day,
    dayNumber: index + 1,
    sortOrder: index,
    dayDate: startDate ? addDaysText(startDate, index) : day.dayDate
  }));

/** Two-decimal rounding for money */
export const roundMoney = (value: number) => Math.round((Number(value) || 0) * 100) / 100;

export const sumItems = (items?: TmNonRefundableItem[]) => roundMoney((items || []).reduce((sum, item) => sum + (Number(item.amount) || 0), 0));

export const perPerson = (total?: number, adults?: number, children?: number) => {
  const travellers = (Number(adults) || 0) + (Number(children) || 0);
  if (!travellers || !Number(total)) return undefined;
  return roundMoney(Number(total) / travellers);
};

export interface DepositPreview {
  depositAllowed: boolean;
  /** Amount due now: deposit + non-refundable items, or the full price */
  dueNow: number;
  balance?: number;
  balanceDueDate?: string;
  /** Why only the full price is offered */
  reason?: 'tooClose' | 'coversTotal' | 'noDate';
}

/**
 * Same maths as TailorMadeDepositCalculator: deposit = perPerson × travellers + non-refundable
 * items, capped at the total. Full payment only when the trip starts within the balance window
 * (60 days) or the deposit would cover the whole price. The server recalculates on accept.
 */
export const depositPreview = (input: {
  travellers: number;
  total: number;
  nonRefundable: number;
  depositPerPerson?: number;
  startDate?: string;
  today?: string;
  balanceDueDays?: number;
}): DepositPreview => {
  const total = roundMoney(input.total);
  const perPersonAmount = input.depositPerPerson ?? DEFAULT_DEPOSIT_PER_PERSON;
  const dueDays = input.balanceDueDays ?? BALANCE_DUE_DAYS;
  const today = input.today ?? todayText();
  if (!input.startDate) return { depositAllowed: false, dueNow: total, reason: 'noDate' };
  const balanceDueDate = addDaysText(input.startDate, -dueDays)!;
  const base = roundMoney(perPersonAmount * Math.max(input.travellers, 0));
  if (!(balanceDueDate > today)) return { depositAllowed: false, dueNow: total, reason: 'tooClose' };
  if (!(base > 0) || base >= total) return { depositAllowed: false, dueNow: total, reason: 'coversTotal' };
  const dueNow = Math.min(roundMoney(base + (Number(input.nonRefundable) || 0)), total);
  if (dueNow >= total) return { depositAllowed: false, dueNow: total, reason: 'coversTotal' };
  return { depositAllowed: true, dueNow, balance: roundMoney(total - dueNow), balanceDueDate };
};

/** Versions that can still be changed */
export const isEditableVersion = (status?: TmVersionStatus | string) => status === 'DRAFT';

/** 'USD 9,800.00' */
export const formatMoney = (value?: number | string | null, currency = 'USD') => {
  if (value === undefined || value === null || value === '' || Number.isNaN(Number(value))) return '-';
  return `${currency} ${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

/** Problems the server would reject on send (TmProposalServiceImpl.validateBeforeSend), as i18n keys */
export const sendProblems = (input: {
  dayCount: number;
  total?: number;
  nonRefundable?: number;
  items?: TmNonRefundableItem[];
  hotelLevel?: string;
  startDate?: string;
  hasContact: boolean;
  today?: string;
}): string[] => {
  const problems: string[] = [];
  const today = input.today ?? todayText();
  if (input.dayCount < 1) problems.push('tmProblemNoDays');
  if (!(Number(input.total) > 0)) problems.push('tmProblemNoPrice');
  if ((Number(input.nonRefundable) || 0) > (Number(input.total) || 0)) problems.push('tmProblemNonRefundableTooHigh');
  if (Math.abs(sumItems(input.items) - roundMoney(Number(input.nonRefundable) || 0)) > 0.001) problems.push('tmProblemNonRefundableSum');
  if (!input.hotelLevel) problems.push('tmProblemNoHotelLevel');
  if (input.startDate && input.startDate < today) problems.push('tmProblemStartInPast');
  if (!input.hasContact) problems.push('tmProblemNoContact');
  return problems;
};

/** The customer link, when the backend provides an access token or URL */
export const proposalLink = (proposal: { proposalNo?: string; accessToken?: string; proposalUrl?: string }, siteBase = 'https://www.boxhilltravel.com') => {
  if (proposal.proposalUrl) return proposal.proposalUrl;
  if (proposal.proposalNo && proposal.accessToken) return `${siteBase}/tailor-made/proposal/${proposal.proposalNo}/${proposal.accessToken}`;
  return undefined;
};

/** A day row in the editor; `key` is a stable local key for v-for and the open/closed state */
export type EditorDay = TmDay & { key: string };

let daySeq = 0;
export const newDayKey = () => `d${Date.now()}-${++daySeq}`;
