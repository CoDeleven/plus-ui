/** English / Chinese text helpers for the resource library */
import { parseWeekdays } from '@/api/boxhilltravel_manager/resource/rules';
import type { CostUnit, Weekday } from '@/api/boxhilltravel_manager/resource/types';
import { useBoxhillI18n } from '../useBoxhillI18n';
import { useTailorMadeLabels } from '../enquiry/useTailorMadeLabels';

export const useResourceLabels = () => {
  const { bt } = useBoxhillI18n();
  const { hotelLevelLabel } = useTailorMadeLabels();

  const weekdayLabel = (day: Weekday) => bt(`rlDay${day}`);
  /** "Mon, Tue" / "周一、周二"; empty when open every day */
  const weekdayText = (value?: string) => parseWeekdays(value).map(weekdayLabel).join(bt('rlListSeparator'));
  const unitLabel = (unit: CostUnit) => bt(`rlUnit${unit}`);
  const usd = (value?: number | null) =>
    value === undefined || value === null ? '-' : new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(Number(value));
  /** "EN,FR" -> "English, French" with bt(prefix + code) */
  const codesText = (value: string | undefined, prefix: string) =>
    String(value || '')
      .split(',')
      .filter(Boolean)
      .map(code => bt(`${prefix}${code}`))
      .join(bt('rlListSeparator'));
  const statusLabel = (status?: number) => (Number(status) === 1 ? bt('rlActive') : bt('rlInactive'));

  return { bt, hotelLevelLabel, weekdayLabel, weekdayText, unitLabel, usd, statusLabel, codesText };
};
