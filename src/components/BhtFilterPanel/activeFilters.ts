/** Query keys that are paging / sorting, never a filter the user typed or picked */
const NOT_FILTERS = new Set(['pageNum', 'pageSize', 'params', 'orderByColumn', 'isAsc']);

const isSet = (value: unknown): boolean => {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim() !== '';
  // An empty date range is kept as ['', '']
  if (Array.isArray(value)) return value.some(isSet);
  return true;
};

/**
 * How many filters are in use on a list page's query (empty text, empty lists and
 * paging keys do not count). `ignore` lists keys the page controls some other way
 * (e.g. the Orders status tabs); `extra` adds filters kept outside the query
 * (e.g. a date range held in its own ref).
 */
export const activeFilterCount = (model: Record<string, any> | undefined, ignore: string[] = [], extra: unknown[] = []): number => {
  if (!model) return 0;
  const skip = new Set(ignore);
  const inModel = Object.entries(model).filter(([key, value]) => !NOT_FILTERS.has(key) && !skip.has(key) && isSet(value)).length;
  return inModel + extra.filter(isSet).length;
};
