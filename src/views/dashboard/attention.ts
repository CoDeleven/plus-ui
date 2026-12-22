/**
 * Home page "Needs attention" (owner approved 2026-12-22): what staff must do, grouped by action.
 * Every enquiry and every booking is counted on ONE line only (its first match below), so the
 * groups never double count.
 */
import type { OrderVO } from '@/api/boxhilltravel_manager/order/types';
import type { InboxRow, TabOverrides } from '@/views/boxhilltravel_manager/enquiry/inbox';
import { tabOf } from '@/views/boxhilltravel_manager/enquiry/inbox';
import { daysFromToday, isBackFromTrip, needsPassportDetails, ORDER_STATUS_DEPOSIT_PAID, ORDER_STATUS_PAID } from '@/views/boxhilltravel_manager/order/orderView';

/** Lines about enquiries, in the order they are checked */
export type EnquiryLine = 'newSales' | 'changes' | 'otherUnread' | 'followUpOverdue' | 'quoteExpiring' | 'quoteWaiting';
/** Lines about bookings, in the order they are checked */
export type OrderLine = 'paid' | 'balanceOverdue' | 'passports' | 'balanceDue' | 'toMark';

/** A sent quote that expires within this many days is "expiring" */
export const QUOTE_EXPIRING_DAYS = 3;
/** Balances due within this many days (the backend's first reminder window) */
export const BALANCE_DUE_DAYS = 14;

const CLOSED = new Set(['WON', 'LOST']);

/** The one line an enquiry or message belongs to, or undefined when nothing is to be done */
export const enquiryLine = (row: InboxRow, overrides: TabOverrides, today: Date): EnquiryLine | undefined => {
  if (tabOf(row, overrides) === 'other') return row.readStatus === 0 ? 'otherUnread' : undefined;
  const status = String(row.pipelineStatus || 'NEW');
  if (CLOSED.has(status)) return undefined;
  if (status === 'NEW' || row.readStatus === 0) return 'newSales';
  if (row.latestProposalStatus === 'CHANGES_REQUESTED') return 'changes';
  const followUp = daysFromToday(row.nextFollowUp, today);
  if (followUp !== undefined && followUp < 0) return 'followUpOverdue';
  if (status === 'PROPOSAL_SENT') {
    const expires = daysFromToday(row.proposalExpiresAt, today);
    return expires !== undefined && expires <= QUOTE_EXPIRING_DAYS ? 'quoteExpiring' : 'quoteWaiting';
  }
  return undefined;
};

/** The one line a booking belongs to, or undefined */
export const orderLine = (order: OrderVO, today: Date): OrderLine | undefined => {
  const status = Number(order.status);
  if (status === ORDER_STATUS_PAID) return 'paid';
  const balance = status === ORDER_STATUS_DEPOSIT_PAID ? daysFromToday(order.balanceDueDate, today) : undefined;
  if (balance !== undefined && balance < 0) return 'balanceOverdue';
  if (needsPassportDetails(order, today)) return 'passports';
  if (balance !== undefined && balance <= BALANCE_DUE_DAYS) return 'balanceDue';
  if (isBackFromTrip(order, today)) return 'toMark';
  return undefined;
};

/** How many records fall on each line (records counted once) */
export const countLines = <T, K extends string>(items: T[], lineOf: (item: T) => K | undefined): Partial<Record<K, number>> =>
  items.reduce<Partial<Record<K, number>>>((acc, item) => {
    const line = lineOf(item);
    if (line) acc[line] = (acc[line] ?? 0) + 1;
    return acc;
  }, {});

/** Records created in the last `days` days and in the `days` before that */
export const recentCounts = (rows: Array<{ createTime?: string }>, today: Date, days = 7) => {
  let current = 0;
  let previous = 0;
  rows.forEach(row => {
    const age = -(daysFromToday(row.createTime, today) ?? Number.NEGATIVE_INFINITY);
    if (age >= 0 && age < days) current++;
    else if (age >= days && age < 2 * days) previous++;
  });
  return { current, previous };
};

/** Percentage change, rounded; 100 when there was nothing before and something now */
export const percentChange = (now: number, before: number): number => {
  if (!before) return now ? 100 : 0;
  return Math.round(((now - before) / before) * 100);
};
