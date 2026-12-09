import { parseTime } from '@/utils/ruoyi';

/** Meals are stored as a JSON list of `dining` dict values, e.g. '["1","3"]' (older rows may be comma separated). */
export const parseMealValues = (meals?: string | Array<string | number> | null): string[] => {
  if (Array.isArray(meals)) return meals.map(String);
  const text = String(meals ?? '').trim();
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed.map(String);
  } catch {
    /* fall through to comma list */
  }
  return text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

export const stringifyMealValues = (meals: string[]) => JSON.stringify(meals);

/** Activity subtitles are stored as a JSON list of short tags. */
export const parseSubtitleValues = (subtitle?: string | Array<string | number> | null): string[] => {
  if (Array.isArray(subtitle)) return subtitle.map((item) => String(item).trim()).filter(Boolean);
  const text = String(subtitle ?? '').trim();
  if (!text) return [];
  try {
    const list = JSON.parse(text);
    if (Array.isArray(list)) return list.map((item) => String(item).trim()).filter(Boolean);
  } catch {
    return [text];
  }
  return [text];
};

export const stringifySubtitleValues = (subtitles: string[]) => JSON.stringify(subtitles.map((item) => item.trim()).filter(Boolean));

/** Same normalisation as the Departures page: always 'YYYY-MM-DD' (backend may send arrays or ISO strings). */
export const normalizeDateValue = (value: unknown): string | undefined => {
  if (!value) return undefined;
  const pad = (num: number) => String(num).padStart(2, '0');
  if (Array.isArray(value)) {
    const [year, month = 1, day = 1] = value as number[];
    return year ? `${year}-${pad(month)}-${pad(day)}` : undefined;
  }
  if (value instanceof Date) return parseTime(value, '{y}-{m}-{d}') || undefined;
  const text = String(value).trim();
  if (!text) return undefined;
  const match = text.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  return parseTime(text, '{y}-{m}-{d}') || text;
};

/** 'YYYY-MM-DD' + n days */
export const addDays = (date: string | undefined, days: number): string | undefined => {
  if (!date) return undefined;
  const [y, m, d] = date.split('-').map(Number);
  const result = new Date(Date.UTC(y, m - 1, d + days));
  return result.toISOString().slice(0, 10);
};

/** Short, readable date for list rows: "Sun 14 Feb 2027" */
export const formatDay = (date?: string) => {
  if (!date) return '-';
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  });
};

/** sale / base, rounded to 2 decimals — same rule as the Departures page */
export const discountRateOf = (basePrice: unknown, salePrice: unknown) => {
  const base = Number(basePrice);
  const sale = Number(salePrice);
  if (!Number.isFinite(base) || !Number.isFinite(sale) || base <= 0) return undefined;
  return Number((sale / base).toFixed(2));
};

/** Move one item inside a list (returns a new array) */
export const moveItem = <T>(list: T[], from: number, to: number): T[] => {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

/** Stable JSON used to compare a form with its last-saved copy */
export const snapshotOf = (value: unknown) => JSON.stringify(value ?? null);
