import type { LocationQuery } from 'vue-router';
import { onActivated } from 'vue';
import { useRoute } from 'vue-router';

/** First value of a query parameter as a string ('' when missing). */
export const queryText = (query: LocationQuery, key: string): string => {
  const value = query[key];
  const first = Array.isArray(value) ? value[0] : value;
  return first == null ? '' : String(first).trim();
};

/** Query parameter as an integer, or undefined when missing / not a whole number. */
export const queryInt = (query: LocationQuery, key: string): number | undefined => {
  const text = queryText(query, key);
  return /^-?\d+$/.test(text) ? Number(text) : undefined;
};

/**
 * Let a list page be opened already filtered from a link, e.g. the home page's
 * `/boxhilltravel_manager/order?status=1`.
 *
 * `apply` copies the URL filters into the page's query; it is called once during setup
 * (before the page's first load) and again when the cached page is shown with a
 * different URL, followed by `reload`.
 */
export const useRouteFilter = (apply: (query: LocationQuery) => void, reload: () => unknown) => {
  const route = useRoute();
  const ownPath = route.path;
  let lastKey = '';

  const take = (): boolean => {
    if (route.path !== ownPath) return false;
    const key = JSON.stringify(route.query);
    if (key === lastKey) return false;
    lastKey = key;
    if (Object.keys(route.query).length === 0) return false;
    apply(route.query);
    return true;
  };

  take();
  onActivated(() => {
    if (take()) reload();
  });
};
