/**
 * Read-only "where is this tour on the website" for the tour list and the tour editor.
 * Placements are edited only in the Featured tours and Hot Deals lists; this only shows them.
 */
import { listFeatured_tour } from '@/api/boxhilltravel_manager/featured_tour';
import { listHot_deal_tour } from '@/api/boxhilltravel_manager/hot_deal_tour';
import { listTour } from '@/api/boxhilltravel_manager/tour';
import type { TourVO } from '@/api/boxhilltravel_manager/tour/types';
import { LIST_PAGES, PLACEMENT_KEYS, TOUR_PUBLISHED, expectedView, placementsOf, type ListEntry, type PlacementKey, type WebsiteView } from '../websitePlacements';

const byListOrder = (a: { sortOrder?: number; id: string | number }, b: { sortOrder?: number; id: string | number }) =>
  (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) || Number(a.id) - Number(b.id);

/** Saved rows of both lists, in the order the backend returns them (sort number, then id) */
const loadSavedLists = async (): Promise<{ featured: ListEntry[]; hot: ListEntry[] }> => {
  const all = { pageNum: 1, pageSize: 1000, params: {} };
  const [featuredRes, hotRes] = await Promise.all([listFeatured_tour(all), listHot_deal_tour(all)]);
  const toEntries = (rows: { id: string | number; tourId: string | number; sortOrder: number }[] = []) =>
    rows.toSorted(byListOrder).map(row => ({ rowId: row.id, tourId: row.tourId, sortOrder: row.sortOrder }));
  return { featured: toEntries(featuredRes.data?.rows), hot: toEntries(hotRes.data?.rows) };
};

export type PlacementFilter = PlacementKey | 'anyList' | 'none';
export const PLACEMENT_FILTERS: PlacementFilter[] = [...PLACEMENT_KEYS, 'anyList', 'none'];

export const PLACEMENT_LABEL_KEYS: Record<PlacementFilter, string> = {
  seasonPick: 'wpSpotSeasonPick',
  toursMenu: 'wpSpotToursMenu',
  homepage: 'wpSpotHomepage',
  hotDeal: 'wpSpotHotDeal',
  anyList: 'wpFilterAnyList',
  none: 'wpFilterNone'
};

/** One-word labels for narrow places (the tour list column); the full label goes in the tooltip */
export const PLACEMENT_SHORT_LABEL_KEYS: Record<PlacementKey, string> = {
  seasonPick: 'wpSpotSeasonPickShort',
  toursMenu: 'wpSpotToursMenuShort',
  homepage: 'wpSpotHomepageShort',
  hotDeal: 'wpSpotHotDealShort'
};

export const PLACEMENT_TAG_TYPES: Record<PlacementKey, 'primary' | 'success' | 'warning' | 'danger'> = {
  seasonPick: 'warning',
  toursMenu: 'primary',
  homepage: 'success',
  hotDeal: 'danger'
};

export interface PlacementTag {
  key: string;
  labelKey: string;
  /** shorter label for narrow places; uses the same `named` values */
  shortLabelKey: string;
  /** values for the label text */
  named?: Record<string, unknown>;
  type: 'primary' | 'success' | 'warning' | 'danger' | 'info';
  /** component of the admin list that controls it (open with useMenuNav().openPage) */
  page: string;
  /** in a list but not shown on the website */
  hidden?: boolean;
}

export const useTourPlacements = () => {
  const lists = ref<{ featured: ListEntry[]; hot: ListEntry[] }>({ featured: [], hot: [] });
  const tours = ref<Map<string, TourVO>>(new Map());
  const loaded = ref(false);
  const failed = ref(false);

  const load = async () => {
    try {
      const [saved, tourRes] = await Promise.all([loadSavedLists(), listTour({ pageNum: 1, pageSize: 10000, params: {} })]);
      lists.value = saved;
      tours.value = new Map((tourRes.data?.rows || []).map(t => [String(t.id), t]));
      failed.value = false;
    } catch {
      // No permission for a list, or the backend failed: the tags are simply not shown
      failed.value = true;
    } finally {
      loaded.value = true;
    }
  };

  const view = computed<WebsiteView>(() => expectedView(lists.value, id => tours.value.get(String(id))));

  const position = (entries: ListEntry[], tourId: string | number) => entries.findIndex(e => String(e.tourId) === String(tourId)) + 1;

  /** Tags for one tour: the website spots it is in, plus the lists it is in without showing */
  const tagsFor = (tourId: string | number, status?: number): PlacementTag[] => {
    if (!loaded.value || failed.value) return [];
    const spots = placementsOf(view.value, tourId);
    const card = view.value.homepage.find(c => String(c.tour.id) === String(tourId));
    const out: PlacementTag[] = spots.map(key => ({
      key,
      labelKey: PLACEMENT_LABEL_KEYS[key],
      shortLabelKey: PLACEMENT_SHORT_LABEL_KEYS[key],
      type: PLACEMENT_TAG_TYPES[key],
      page: key === 'hotDeal' || (key === 'homepage' && card?.from === 'hot') ? LIST_PAGES.hot : LIST_PAGES.featured
    }));
    const fPos = position(lists.value.featured, tourId);
    const hPos = position(lists.value.hot, tourId);
    const published = status === undefined ? tours.value.get(String(tourId))?.status === TOUR_PUBLISHED : status === TOUR_PUBLISHED;
    if (fPos && !spots.some(s => s !== 'hotDeal')) {
      out.push({ key: 'featuredHidden', labelKey: published ? 'wpTagFeaturedNotShown' : 'wpTagFeaturedUnpublished', shortLabelKey: 'wpTagFeaturedShort', named: { n: fPos }, type: 'info', page: LIST_PAGES.featured, hidden: true });
    }
    if (hPos && !spots.includes('hotDeal')) {
      out.push({ key: 'hotHidden', labelKey: published ? 'wpTagHotNotShown' : 'wpTagHotUnpublished', shortLabelKey: 'wpTagHotShort', named: { n: hPos }, type: 'info', page: LIST_PAGES.hot, hidden: true });
    }
    return out;
  };

  const inAnyList = (tourId: string | number) => position(lists.value.featured, tourId) > 0 || position(lists.value.hot, tourId) > 0;

  const matches = (tourId: string | number, filter: PlacementFilter) => {
    if (filter === 'anyList') return inAnyList(tourId);
    if (filter === 'none') return !inAnyList(tourId);
    return placementsOf(view.value, tourId).includes(filter);
  };

  /** Position in each list (0 = not in it) */
  const positions = (tourId: string | number) => ({ featured: position(lists.value.featured, tourId), hot: position(lists.value.hot, tourId) });

  return { load, loaded, failed, view, tagsFor, matches, positions };
};
