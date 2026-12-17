import type { DashboardMonthSummary, DashboardUpcomingDeparture, MoneyAmount } from '@/api/boxhilltravel_manager/dashboard/types';

/** One amount, formatted with its own currency code (already ISO, e.g. "USD" — not a dict id). */
export const formatMoneyAmount = (entry: MoneyAmount, locale: string): string => {
  const code = String(entry.currency || '')
    .trim()
    .toUpperCase();
  const amount = Number(entry.amount || 0);
  if (!/^[A-Z]{3}$/.test(code)) return `${amount} ${entry.currency || ''}`.trim();
  return new Intl.NumberFormat(locale, { style: 'currency', currency: code }).format(amount);
};

/** All currencies in a list, joined (there is usually just one; multiple are shown side by side). */
export const formatMoneyList = (list: MoneyAmount[] | undefined, locale: string): string => {
  if (!list || !list.length) return formatMoneyAmount({ currency: 'USD', amount: 0 }, locale);
  return list.map(entry => formatMoneyAmount(entry, locale)).join(' + ');
};

/** 'YYYY-MM' -> a short local month label, e.g. "Dec 2026" / "2026年12月". */
export const monthLabel = (month: string, isZh: boolean): string => {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return month;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return new Intl.DateTimeFormat(isZh ? 'zh-CN' : 'en-AU', { month: 'short', year: 'numeric' }).format(date);
};

/** Sum of a month's revenue/refund amounts across currencies, for the trend chart (display only). */
export const sumAmounts = (list: MoneyAmount[] | undefined): number => (list ?? []).reduce((total, entry) => total + Number(entry.amount || 0), 0);

/** Per-month series for the trend chart, oldest first, as already returned by the API. */
export const trendSeries = (monthly: DashboardMonthSummary[] | undefined) => {
  const months = monthly ?? [];
  return {
    labels: months.map(m => m.month),
    orders: months.map(m => m.orders),
    revenue: months.map(m => sumAmounts(m.revenue))
  };
};

export type DepartureFlagTone = 'danger' | 'warning' | 'info';
export interface DepartureFlag {
  key: 'full' | 'nearlyFull' | 'lowNumbers' | 'passportsIncomplete';
  tone: DepartureFlagTone;
  /** Only set for the passportsIncomplete flag, which carries a count. */
  count?: number;
}

/** Which badges to show for an upcoming departure row, most important first. */
export const departureFlags = (departure: DashboardUpcomingDeparture): DepartureFlag[] => {
  const flags: DepartureFlag[] = [];
  if (departure.full) flags.push({ key: 'full', tone: 'danger' });
  else if (departure.nearlyFull) flags.push({ key: 'nearlyFull', tone: 'warning' });
  if (departure.lowNumbers) flags.push({ key: 'lowNumbers', tone: 'warning' });
  if (departure.passportsIncomplete > 0) flags.push({ key: 'passportsIncomplete', tone: 'info', count: departure.passportsIncomplete });
  return flags;
};
