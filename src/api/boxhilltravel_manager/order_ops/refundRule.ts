/**
 * Refund calculator for a staff cancellation, following the owner's rule of 2026-12-21
 * (CoDeleven/holidays#250). Advisory only: it shows the calculation in plain words and suggests a
 * refund; staff confirm, and the backend still validates and refunds. Stripe is not touched here.
 *
 * Rule:
 * - Days before departure are counted in US Eastern Time, from the date the request was received.
 * - 30 or more days: full refund, deposit included (day 30 is a full refund). 15–29 days: 50% charge.
 *   0–14 days or no-show: 100% charge.
 * - If the departure date was changed within 60 days of the ORIGINAL departure date, days are
 *   counted from the original departure date.
 * - Separately priced flights / cruises keep their own conditions: staff type their price and what
 *   their own conditions give back.
 * - Bookings made before the rule's go-live day get whichever rule is better for the customer.
 * - No card fee is charged to the customer. The EarthKind donation is not made for a cancelled
 *   booking, so it is returned.
 */
import type { RefundBand } from './types';

/** The rule of 2026-12-21 */
export const RULE_2026_12_21: RefundBand[] = [
  { minDays: 30, percent: 0 },
  { minDays: 15, percent: 50 },
  { minDays: 0, percent: 100 }
];

/** Earlier published tables (the policy stored on older orders), for "whichever is better" */
export const LEGACY_POLICIES: Record<string, RefundBand[]> = {
  'STD-2026-12-10': [
    { minDays: 90, percent: 5 },
    { minDays: 60, percent: 10 },
    { minDays: 30, percent: 20 },
    { minDays: 15, percent: 50 },
    { minDays: 0, percent: 100 }
  ],
  'STD-2025-12-05': [
    { minDays: 90, percent: 10 },
    { minDays: 60, percent: 15 },
    { minDays: 45, percent: 25 },
    { minDays: 30, percent: 40 },
    { minDays: 15, percent: 60 },
    { minDays: 0, percent: 100 }
  ]
};

export const percentFor = (bands: RefundBand[], days: number): number => {
  const d = Math.max(0, days);
  return bands.toSorted((a, b) => b.minDays - a.minDays).find(band => d >= band.minDays)?.percent ?? 100;
};

/** Today's date ('YYYY-MM-DD') in US Eastern Time */
export const todayEastern = (now = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

/** Whole days from `from` to `to` (both 'YYYY-MM-DD'); negative when `to` is earlier */
export const daysBetween = (from: string, to: string): number => {
  const a = Date.UTC(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1, Number(from.slice(8, 10)));
  const b = Date.UTC(Number(to.slice(0, 4)), Number(to.slice(5, 7)) - 1, Number(to.slice(8, 10)));
  return Math.round((b - a) / 86400000);
};

const addDays = (date: string, days: number) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)) + days)).toISOString().slice(0, 10);

export interface RefundInput {
  /** Current departure date */
  departureDate: string;
  /** Departure date before a date change, and the day the change was made */
  originalDepartureDate?: string;
  dateChangedOn?: string;
  /** Day the cancellation request was received (US Eastern) */
  requestDate: string;
  noShow: boolean;
  /** Day the booking was made, and the policy code stored on it */
  bookingDate?: string;
  bookingPolicyCode?: string;
  /** First day the new rule applies; empty = unknown, so the older policy is always compared */
  goLiveDate?: string;
  totalAmount: number;
  paidAmount: number;
  /** Separately priced flights / cruises inside the total, and what their own conditions give back */
  separateAmount: number;
  separateRefund: number;
  /** EarthKind donation inside the total (not donated for cancelled bookings, so returned) */
  donationAmount: number;
}

export interface RefundStep {
  key: string;
  params?: Record<string, string | number>;
}

export interface RefundResult {
  chargeFromDate: string;
  fromOriginalDate: boolean;
  daysBefore: number;
  newPercent: number;
  oldPercent?: number;
  percent: number;
  usedOldPolicy: boolean;
  packageBase: number;
  packageCharge: number;
  separateCharge: number;
  totalCharge: number;
  refund: number;
  /** What the charge exceeds the amount paid by (never collected automatically) */
  stillOwed: number;
  steps: RefundStep[];
}

const money = (v: number) => Math.round(v * 100) / 100;

export const calculateRefund = (input: RefundInput): RefundResult => {
  const steps: RefundStep[] = [];
  // 1. Which departure date counts
  const changedWithin60 =
    !!input.originalDepartureDate && !!input.dateChangedOn && input.dateChangedOn >= addDays(input.originalDepartureDate, -60) && input.originalDepartureDate !== input.departureDate;
  const chargeFromDate = changedWithin60 ? (input.originalDepartureDate as string) : input.departureDate;
  steps.push(changedWithin60 ? { key: 'rfStepOriginal', params: { date: chargeFromDate, changed: input.dateChangedOn as string } } : { key: 'rfStepDeparture', params: { date: chargeFromDate } });
  // 2. Days before departure, and the band
  const daysBefore = daysBetween(input.requestDate, chargeFromDate);
  steps.push({ key: 'rfStepDays', params: { request: input.requestDate, days: daysBefore } });
  const newPercent = input.noShow ? 100 : percentFor(RULE_2026_12_21, daysBefore);
  steps.push(input.noShow ? { key: 'rfStepNoShow' } : { key: 'rfStepBand', params: { pct: newPercent } });
  // 3. Bookings before go-live: whichever rule is better for the customer
  let oldPercent: number | undefined;
  let percent = newPercent;
  let usedOldPolicy = false;
  const before = !input.goLiveDate || !input.bookingDate || input.bookingDate < input.goLiveDate;
  const legacy = input.bookingPolicyCode ? LEGACY_POLICIES[input.bookingPolicyCode] : undefined;
  if (before && legacy) {
    oldPercent = input.noShow ? 100 : percentFor(legacy, daysBefore);
    if (oldPercent < newPercent) {
      percent = oldPercent;
      usedOldPolicy = true;
    }
    steps.push({ key: usedOldPolicy ? 'rfStepOldBetter' : 'rfStepNewBetter', params: { code: input.bookingPolicyCode as string, old: oldPercent, pct: newPercent } });
  }
  // 4. Amounts: the package (total minus separately priced items and the donation)
  const packageBase = money(Math.max(0, input.totalAmount - input.separateAmount - input.donationAmount));
  const packageCharge = money((packageBase * percent) / 100);
  steps.push({ key: 'rfStepPackage', params: { base: packageBase, pct: percent, charge: packageCharge } });
  const separateCharge = money(Math.max(0, input.separateAmount - input.separateRefund));
  if (input.separateAmount > 0) steps.push({ key: 'rfStepSeparate', params: { amount: input.separateAmount, refund: input.separateRefund, charge: separateCharge } });
  if (input.donationAmount > 0) steps.push({ key: 'rfStepDonation', params: { amount: input.donationAmount } });
  steps.push({ key: 'rfStepNoCardFee' });
  const totalCharge = money(packageCharge + separateCharge);
  const refund = money(Math.max(0, input.paidAmount - totalCharge));
  const stillOwed = money(Math.max(0, totalCharge - input.paidAmount));
  steps.push({ key: 'rfStepRefund', params: { paid: input.paidAmount, charge: totalCharge, refund } });
  if (stillOwed > 0) steps.push({ key: 'rfStepOwed', params: { owed: stillOwed } });
  return { chargeFromDate, fromOriginalDate: changedWithin60, daysBefore, newPercent, oldPercent, percent, usedOldPolicy, packageBase, packageCharge, separateCharge, totalCharge, refund, stillOwed, steps };
};
