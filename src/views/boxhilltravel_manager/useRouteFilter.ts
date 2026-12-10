import type { LocationQuery } from 'vue-router';
import { onActivated } from 'vue';
import { useRoute, useRouter } from 'vue-router';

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

/** The query without `id` */
const withoutId = (query: LocationQuery): LocationQuery => Object.fromEntries(Object.entries(query).filter(([key]) => key !== 'id'));

/**
 * Let a list page be opened already filtered from a link, e.g. the home page's
 * `/boxhilltravel_manager/order?status=1`.
 *
 * `apply` copies the URL filters into the page's query; it is called once during setup
 * (before the page's first load) and again when the cached page is shown with a
 * different URL, followed by `reload`.
 *
 * `?id=` (open one record) is a one-time request, not a filter: `apply` gets it every time the
 * page is shown with it, also when it is the same id as last time (the page stayed open in its tab
 * and the same record was clicked again elsewhere). It is then removed from the URL, so coming back
 * to the tab later does not open the record again.
 */
export const useRouteFilter = (apply: (query: LocationQuery) => void, reload: () => unknown) => {
  const route = useRoute();
  const router = useRouter();
  const ownPath = route.path;
  let lastKey = '';
  // A cached page also gets onActivated right after its first mount: setup already handled that URL
  let firstActivation = true;

  const take = (): boolean => {
    if (route.path !== ownPath) return false;
    const filters = withoutId(route.query);
    const key = JSON.stringify(filters);
    const opensRecord = queryText(route.query, 'id') !== '';
    const filtersChanged = key !== lastKey;
    if (!filtersChanged && !opensRecord) return false;
    lastKey = key;
    if (Object.keys(route.query).length === 0) return false;
    apply(route.query);
    if (opensRecord) router.replace({ path: route.path, query: filters, hash: route.hash });
    return true;
  };

  take();
  onActivated(() => {
    if (firstActivation) {
      firstActivation = false;
      return;
    }
    if (take()) reload();
  });
};
