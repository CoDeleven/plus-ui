/**
 * Where a tour shows on the public website (www.boxhilltravel.com), worked out from the two admin
 * lists (Featured tours, Hot Deals) the same way the website does it.
 *
 * The website reads these public addresses (holidays repo):
 * - Season's pick (homepage):  GET /api/v1/tours/featured?limit=1  → 1st featured tour
 * - Tours menu (computer):     GET /api/v1/tours/featured?limit=2  → featured #1-2
 * - Homepage "Featured Tours": GET /api/v1/tours/featured?limit=12 + GET /api/v1/tours/hot?limit=50
 *   (every hot deal, then featured tours up to whole rows of 4, at least 8 cards; Season's pick left
 *   out; a tour on both lists shows once, as a hot deal)
 * - Discount badges:           GET /api/v1/tours/hot?limit=50 (country pages, Tours menu)
 * The backend returns only published tours, in sort order, at most 20.
 *
 * Only read here: nothing in this file changes a list.
 */

/** Public website and the public API it reads (CORS allows the admin site). */
export const WEBSITE_URL = 'https://www.boxhilltravel.com';
export const PUBLIC_API_URL = (import.meta.env.VITE_APP_PUBLIC_API as string | undefined) || 'https://api.boxhilltravel.com';

/** Backend cap on /tours/featured and /tours/hot */
export const API_MAX_TOURS = 20;
/** What the website asks for */
export const HOMEPAGE_FEATURED_LIMIT = 12;
export const MENU_FEATURED_LIMIT = 2;
export const HOT_DEALS_LIMIT = 50;
/** Homepage grid: 4 cards a row, at least 8 cards, at least 4 featured when there is room */
const GRID_ROW = 4;
const GRID_MIN = 8;
const GRID_MIN_FEATURED = 4;

export const TOUR_PUBLISHED = 1;

export type PlacementKey = 'seasonPick' | 'toursMenu' | 'homepage' | 'hotDeal';
export const PLACEMENT_KEYS: PlacementKey[] = ['seasonPick', 'toursMenu', 'homepage', 'hotDeal'];

/**
 * Admin list each website spot is managed in, by page component. Open it with useMenuNav().openPage:
 * the URL comes from the backend menu row and differs between servers.
 */
export const LIST_PAGES = {
  featured: 'boxhilltravel_manager/featured_tour',
  hot: 'boxhilltravel_manager/hot_deal_tour'
} as const;

/** Where to look on the website for each spot */
export const SPOT_URLS: Record<PlacementKey, string> = {
  seasonPick: `${WEBSITE_URL}/`,
  toursMenu: `${WEBSITE_URL}/`,
  homepage: `${WEBSITE_URL}/`,
  hotDeal: `${WEBSITE_URL}/`
};

/** The fields used here; both admin TourVO and the public API rows have them. */
export interface SpotTour {
  id: string | number;
  code?: string;
  name?: string;
}

export interface WebsiteView<T extends SpotTour = SpotTour> {
  seasonPick?: T;
  toursMenu: T[];
  homepage: { tour: T; from: 'featured' | 'hot' }[];
  hotDeals: T[];
}

const sameId = (a: SpotTour, b: SpotTour) => String(a.id) === String(b.id);

/**
 * What the website shows, from the featured and hot lists as the public API returns them
 * (published only, in order). Pass the full lists; the limits are applied here.
 */
export const computeWebsiteView = <T extends SpotTour>(featured: T[], hot: T[]): WebsiteView<T> => {
  const featured12 = featured.slice(0, Math.min(HOMEPAGE_FEATURED_LIMIT, API_MAX_TOURS));
  const hotDeals = hot.slice(0, Math.min(HOT_DEALS_LIMIT, API_MAX_TOURS));
  const seasonPick = featured[0];
  const toursMenu = featured.slice(0, MENU_FEATURED_LIMIT);

  const seen: T[] = seasonPick ? [seasonPick] : [];
  const take = (list: T[]) => {
    const out: T[] = [];
    list.forEach(tour => {
      if (seen.some(other => sameId(other, tour))) return;
      seen.push(tour);
      out.push(tour);
    });
    return out;
  };
  const hotCards = take(hotDeals);
  const featCards = take(featured12);
  const slots = Math.max(GRID_MIN, Math.ceil((hotCards.length + Math.min(featCards.length, GRID_MIN_FEATURED)) / GRID_ROW) * GRID_ROW);
  const homepage = [
    ...featCards.slice(0, Math.max(0, slots - hotCards.length)).map(tour => ({ tour, from: 'featured' as const })),
    ...hotCards.map(tour => ({ tour, from: 'hot' as const }))
  ];
  return { seasonPick, toursMenu, homepage, hotDeals };
};

/** Website spots one tour is in, from a computed view */
export const placementsOf = (view: WebsiteView, tourId: string | number): PlacementKey[] => {
  const id = String(tourId);
  const out: PlacementKey[] = [];
  if (view.seasonPick && String(view.seasonPick.id) === id) out.push('seasonPick');
  if (view.toursMenu.some(tour => String(tour.id) === id)) out.push('toursMenu');
  if (view.homepage.some(card => String(card.tour.id) === id)) out.push('homepage');
  if (view.hotDeals.some(tour => String(tour.id) === id)) out.push('hotDeal');
  return out;
};

/** One saved row of either list, in list order */
export interface ListEntry {
  rowId: string | number;
  tourId: string | number;
  sortOrder: number;
}

/**
 * What the website should show according to the saved lists, given each tour's published state.
 * `tourOf` returns the tour for an id (undefined when deleted).
 */
export const expectedView = <T extends SpotTour & { status?: number }>(
  lists: { featured: ListEntry[]; hot: ListEntry[] },
  tourOf: (id: string | number) => T | undefined
) => {
  const visible = (entries: ListEntry[]) => {
    const out: T[] = [];
    entries.forEach(entry => {
      const tour = tourOf(entry.tourId);
      // The API skips unpublished/deleted tours; a tour twice in a list comes back twice
      if (tour && tour.status === TOUR_PUBLISHED) out.push(tour);
    });
    return out;
  };
  return computeWebsiteView(visible(lists.featured), visible(lists.hot));
};

/** Result of reading one public address */
export interface LiveResult<T = SpotTour> {
  ok: boolean;
  tours: T[];
  error?: string;
  checkedAt: Date;
}

/** Read a public tour list exactly as the website does (same address and limit, no login). */
export const fetchPublicTours = async (kind: 'featured' | 'hot', limit: number): Promise<LiveResult> => {
  const checkedAt = new Date();
  try {
    const res = await fetch(`${PUBLIC_API_URL}/api/v1/tours/${kind}?limit=${limit}`, { credentials: 'omit', cache: 'no-store' });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body || body.code !== 200 || !Array.isArray(body.data)) {
      return { ok: false, tours: [], error: body?.msg || `HTTP ${res.status}`, checkedAt };
    }
    return { ok: true, tours: body.data.map((t: SpotTour) => ({ id: t.id, code: t.code, name: t.name })), checkedAt };
  } catch (e) {
    return { ok: false, tours: [], error: e instanceof Error ? e.message : String(e), checkedAt };
  }
};

/** Read a public destination list (popular = homepage, featured = /destinations page) */
export const fetchPublicDestinations = async (kind: 'popular' | 'featured') => {
  const checkedAt = new Date();
  try {
    const query = kind === 'popular' ? '?limit=6' : '';
    const res = await fetch(`${PUBLIC_API_URL}/api/v1/destination/${kind}${query}`, { credentials: 'omit', cache: 'no-store' });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body || body.code !== 200 || !Array.isArray(body.data)) {
      return { ok: false, names: [] as string[], error: body?.msg || `HTTP ${res.status}`, checkedAt };
    }
    return { ok: true, names: body.data.map((d: { nameEn?: string; name?: string }) => d.nameEn || d.name || ''), error: undefined, checkedAt };
  } catch (e) {
    return { ok: false, names: [] as string[], error: e instanceof Error ? e.message : String(e), checkedAt };
  }
};

/** Codes of a list, for side-by-side display */
export const codesOf = (tours: SpotTour[]) => tours.map(tour => tour.code || `#${tour.id}`);

/** True when two ordered lists hold the same tours in the same order */
export const sameOrder = (a: SpotTour[], b: SpotTour[]) => a.length === b.length && a.every((tour, i) => sameId(tour, b[i]));
