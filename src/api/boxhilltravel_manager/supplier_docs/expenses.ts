/**
 * Guide expense report: after the trip the guide's actual spend is entered next to the cost sheet,
 * line by line, to see the actual margin. Lines without an actual amount count as planned.
 */
import type { OrderCostSnapshotVO } from '../order_ops/types';
import { lineTotal } from '../resource/costing';
import type { ExpenseLineVO, GuideExpenseReportVO } from './types';

const round2 = (v: number) => Math.round(v * 100) / 100;

/** Planned lines of the accepted option (USD), merged with what was saved */
export const expenseLines = (snapshot: OrderCostSnapshotVO, saved?: GuideExpenseReportVO | null): ExpenseLineVO[] => {
  const byKey = new Map((saved?.lines || []).map(l => [l.key, l]));
  return snapshot.sheet.lines
    .filter(l => !l.level || l.level === snapshot.acceptedLevel)
    .map(l => ({ key: l.key, label: l.label, category: l.category, planned: round2(lineTotal(l)), actual: byKey.get(l.key)?.actual, note: byKey.get(l.key)?.note }));
};

export const expenseSummary = (lines: ExpenseLineVO[], extras: GuideExpenseReportVO['extras'], sellingTotal: number) => {
  const planned = round2(lines.reduce((s, l) => s + l.planned, 0));
  const actual = round2(lines.reduce((s, l) => s + (l.actual ?? l.planned), 0) + extras.reduce((s, e) => s + Number(e.actual || 0), 0));
  const plannedMargin = round2(sellingTotal - planned);
  const actualMargin = round2(sellingTotal - actual);
  const pct = (m: number) => (sellingTotal > 0 ? Math.round((m / sellingTotal) * 1000) / 10 : 0);
  return { planned, actual, difference: round2(actual - planned), plannedMargin, actualMargin, plannedMarginPct: pct(plannedMargin), actualMarginPct: pct(actualMargin), entered: lines.filter(l => l.actual !== undefined && l.actual !== null).length };
};
