/**
 * Rules of the resource library that the backend must follow too (they are spelled out in the
 * developer issue). The mock uses them, and they are unit tested, so the screens and the server
 * agree on: duplicate names, picker scope (city first, then country) and closed weekdays.
 */
import type { AnyResource, PickerQuery, PickerResult, ResourceVO, Weekday } from './types';

export const WEEKDAYS: Weekday[] = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

/** "Forbidden City (Palace Museum)" and "forbidden  city – palace museum" are the same record */
export const normalizeName = (name?: string | null): string =>
  String(name || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

type DedupeFields = Pick<AnyResource, 'name' | 'countryId' | 'cityId' | 'toCityId' | 'mode'>;

/**
 * Dedupe key: same city (or same country when there is no city) + same normalized name.
 * Intercity legs: same from city + to city + mode. Used when saving a record and when pre-filling
 * the library from existing tours.
 */
export const dedupeKey = (row: DedupeFields): string => {
  if (row.toCityId) return `leg:${row.cityId}>${row.toCityId}|${row.mode || ''}`;
  return `${row.cityId ? `city:${row.cityId}` : `country:${row.countryId}`}|${normalizeName(row.name)}`;
};

export const findDuplicate = <T extends ResourceVO>(rows: T[], candidate: DedupeFields & { id?: string | number }): T | undefined => {
  const key = dedupeKey(candidate);
  return rows.find(row => String(row.id) !== String(candidate.id ?? '') && dedupeKey(row) === key);
};

export const parseWeekdays = (value?: string | null): Weekday[] =>
  String(value || '')
    .split(',')
    .map(v => v.trim().toUpperCase())
    .filter((v): v is Weekday => (WEEKDAYS as string[]).includes(v))
    .toSorted((a, b) => WEEKDAYS.indexOf(a) - WEEKDAYS.indexOf(b));

export const stringifyWeekdays = (days: Weekday[]): string => parseWeekdays(days.join(',')).join(',');

/** Is the sight closed on this date ('YYYY-MM-DD')? Only the weekdays are checked, not the note. */
export const closedOn = (closedWeekdays: string | undefined, date?: string): boolean => {
  if (!date) return false;
  const [y, m, d] = date.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return false;
  const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  const code = WEEKDAYS[(jsDay + 6) % 7];
  return parseWeekdays(closedWeekdays).includes(code);
};

export interface PlaceLookup {
  /** Level 2 = country, 3 = city/area */
  level?: number;
  /** For a level-3 place: its country */
  parentId?: string | number;
  name?: string;
}

const keywordHit = (row: ResourceVO, keyword: string) => {
  if (!keyword) return true;
  const text = normalizeName(keyword);
  return [row.name, row.nameLocal].some(value => normalizeName(value).includes(text));
};

/** Most used first, then sort order, then name */
const pickerOrder = (a: ResourceVO, b: ResourceVO) =>
  (b.useCount || 0) - (a.useCount || 0) || (a.sortOrder || 0) - (b.sortOrder || 0) || a.name.localeCompare(b.name);

/**
 * The picker rule: only active records. For a city: that city's records; when the city has none
 * (after the keyword filter) or scope is COUNTRY, all records of its country (city-less ones too).
 * For a country: the whole country. No destination: everything.
 */
export const pickFrom = <T extends ResourceVO>(
  rows: T[],
  query: Pick<PickerQuery, 'destinationId' | 'keyword' | 'scope' | 'limit'>,
  place?: PlaceLookup
): PickerResult<T> => {
  const keyword = String(query.keyword || '').trim();
  const active = rows.filter(row => Number(row.status) === 1 && keywordHit(row, keyword)).toSorted(pickerOrder);
  const limit = query.limit || 50;
  const id = query.destinationId;
  if (!id || !place) return { matchedBy: 'ALL', rows: active.slice(0, limit) };
  const isCity = Number(place.level) >= 3;
  const countryId = isCity ? place.parentId : id;
  if (isCity && query.scope !== 'COUNTRY') {
    const inCity = active.filter(row => String(row.cityId) === String(id));
    if (inCity.length) return { matchedBy: 'CITY', cityId: id, countryId, rows: inCity.slice(0, limit) };
  }
  // The day's own city first when the whole country is shown
  const sameCity = (row: T) => (isCity && String(row.cityId) === String(id) ? 0 : 1);
  const inCountry = active.filter(row => String(row.countryId) === String(countryId)).toSorted((a, b) => sameCity(a) - sameCity(b));
  return { matchedBy: 'COUNTRY', cityId: isCity ? id : undefined, countryId, rows: inCountry.slice(0, limit) };
};
