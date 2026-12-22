<template>
  <div class="p-2 page-shell wp-page">
    <!-- What this list does on the website -->
    <el-card shadow="never" class="wp-head">
      <div class="wp-head-row">
        <div class="wp-head-text">
          <h3>{{ bt(cfg.titleKey) }}</h3>
          <p class="wp-note">{{ bt(cfg.noteKey) }}</p>
        </div>
        <div class="wp-head-actions">
          <el-button icon="Refresh" :loading="liveLoading" @click="runLiveCheck">{{ bt('wpCheckWebsite') }}</el-button>
          <el-link :href="WEBSITE_URL + '/'" target="_blank" type="primary" :underline="false" class="wp-view-link">
            {{ bt('wpViewOnWebsite') }}<el-icon class="el-icon--right"><TopRight /></el-icon>
          </el-link>
        </div>
      </div>

      <!-- One box per website spot: saved list vs what the website gets now -->
      <div class="wp-spots">
        <div v-for="spot in spotChecks" :key="spot.key" class="wp-spot" :class="`is-${spot.state}`">
          <div class="wp-spot-head">
            <span class="wp-spot-title">{{ bt(spotTitleKey[spot.key]) }}</span>
            <el-tag size="small" disable-transitions :type="stateTagType[spot.state]">{{ bt(stateKey[spot.state]) }}</el-tag>
          </div>
          <div class="wp-spot-sub">{{ bt(spotNoteKey[spot.key]) }}</div>
          <div class="wp-spot-line">
            <span class="wp-spot-label">{{ bt('wpSaved') }}</span>
            <span class="wp-codes">{{ spot.expected.length ? codesOf(spot.expected).join(', ') : bt('wpNothing') }}</span>
          </div>
          <div class="wp-spot-line">
            <span class="wp-spot-label">{{ bt('wpWebsiteNow') }}</span>
            <span v-if="spot.state === 'pending'" class="wp-codes wp-muted">{{ bt('wpChecking') }}</span>
            <span v-else-if="spot.state === 'error'" class="wp-codes wp-error">{{ bt('wpApiFailed', { error: spot.error || '' }) }}</span>
            <span v-else class="wp-codes">{{ spot.live.length ? codesOf(spot.live).join(', ') : bt('wpNothing') }}</span>
          </div>
        </div>
      </div>
      <div class="wp-spot-foot wp-muted">
        <span v-if="checkedAt">{{ bt('wpCheckedAt', { time: parseTime(checkedAt, '{h}:{i}:{s}') }) }} · </span>{{ bt('wpDelayHint') }}
      </div>
    </el-card>

    <!-- Warnings -->
    <div v-if="warnings.length" class="wp-warnings">
      <el-alert v-for="w in warnings" :key="w.key" :type="w.type" :closable="false" show-icon :title="w.text" />
    </div>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ bt('wpToursInList', { n: rows.length }) }}</h3>
            <span v-if="canEdit" class="wp-muted wp-small">{{ bt('wpDragHint') }}</span>
          </div>
          <div class="toolbar-actions">
            <template v-if="orderDirty">
              <el-button type="primary" :loading="orderSaving" @click="saveOrder">{{ bt('wpSaveOrder') }}</el-button>
              <el-button :disabled="orderSaving" @click="undoOrder">{{ bt('wpUndoOrder') }}</el-button>
            </template>
            <el-button v-else v-hasPermi="[cfg.perm + 'add']" type="primary" plain icon="Plus" @click="openAdd">{{ bt('addTours') }}</el-button>
            <el-button circle icon="Refresh" :title="bt('wpRefresh')" @click="reload" />
          </div>
        </div>
      </template>

      <div v-loading="loading" class="wp-list" role="list">
        <bht-empty v-if="!loading && !rows.length" />
        <div
          v-for="(row, index) in rows"
          :key="row.id"
          role="listitem"
          class="wp-row"
          :class="{ 'is-dragging': dragIndex === index, 'is-over': overIndex === index && dragIndex !== index, 'is-hidden': !rowSpots(row).length }"
          v-bind="itemProps(index, canEdit && !orderSaving)"
        >
          <span v-if="canEdit" class="wp-handle" :title="bt('wpDragHint')"><el-icon><Rank /></el-icon></span>
          <span class="wp-pos">{{ index + 1 }}</span>
          <el-image v-if="row.tour?.coverImageUrl" class="wp-thumb" :src="row.tour.coverImageUrl" fit="cover" lazy />
          <div v-else class="wp-thumb wp-thumb--empty"><el-icon><PictureFilled /></el-icon></div>
          <div class="wp-row-main">
            <a v-if="row.tour" class="wp-name" @click.prevent="openTour(row.tour)">{{ row.tour.name }}</a>
            <span v-else class="wp-name wp-error">{{ bt('wpTourDeleted', { id: row.tourId }) }}</span>
            <div class="wp-row-meta">
              <span v-if="row.tour?.code" class="wp-code">{{ row.tour.code }}</span>
              <span v-if="row.tour?.durationDays" class="wp-muted">{{ bt('teNDays', { n: row.tour.durationDays }) }}</span>
              <span v-if="row.tour?.salePrice != null" class="wp-muted">{{ bt('wpFromPrice', { price: row.tour.salePrice }) }}</span>
            </div>
          </div>
          <div class="wp-row-tags">
            <el-tag v-if="row.tour" size="small" disable-transitions :type="row.tour.status === TOUR_PUBLISHED ? 'success' : 'info'">
              {{ row.tour.status === TOUR_PUBLISHED ? bt('published') : bt('unpublished') }}
            </el-tag>
            <el-tag v-for="p in rowSpots(row)" :key="p" size="small" effect="plain" :type="placementTagType[p]" disable-transitions>{{ bt(placementKey[p]) }}</el-tag>
            <el-tag v-if="!rowSpots(row).length" size="small" type="warning" effect="plain" disable-transitions>{{ bt(hiddenReason(row, index)) }}</el-tag>
            <el-tag v-if="isDuplicate(row, index)" size="small" type="danger" disable-transitions>{{ bt('wpDuplicate') }}</el-tag>
          </div>
          <div class="wp-row-actions">
            <template v-if="canEdit">
              <el-button link icon="ArrowUp" :disabled="index === 0 || orderSaving" :title="bt('wpMoveUp')" @click="move(index, index - 1)" />
              <el-button link icon="ArrowDown" :disabled="index === rows.length - 1 || orderSaving" :title="bt('wpMoveDown')" @click="move(index, index + 1)" />
            </template>
            <el-button v-hasPermi="[cfg.perm + 'remove']" link type="danger" :disabled="orderDirty" @click="removeRow(row)">{{ bt('wpRemove') }}</el-button>
          </div>
        </div>
      </div>
    </el-card>

    <!-- Add tours -->
    <el-dialog v-model="addVisible" :title="bt('selectTours')" width="900px" append-to-body @closed="selected = []">
      <el-form :inline="true" class="query-form" @submit.prevent>
        <el-form-item :label="bt('wpSearchTour')">
          <el-input v-model="addKeyword" :placeholder="bt('wpSearchTourPlaceholder')" clearable style="width: 320px" />
        </el-form-item>
      </el-form>
      <el-table border class="data-table" :data="addPageRows" row-key="id" max-height="460" @selection-change="(s: TourVO[]) => (selected = s)">
        <el-table-column type="selection" width="44" align="center" :selectable="(t: TourVO) => !inList(t.id)" reserve-selection />
        <el-table-column :label="bt('tourCode')" prop="code" width="110" />
        <el-table-column :label="bt('tourName')" prop="name" min-width="260" show-overflow-tooltip />
        <el-table-column :label="bt('days')" prop="durationDays" align="center" width="70" />
        <el-table-column :label="bt('status')" align="center" width="200">
          <template #default="scope">
            <el-tag size="small" disable-transitions :type="scope.row.status === TOUR_PUBLISHED ? 'success' : 'info'">
              {{ scope.row.status === TOUR_PUBLISHED ? bt('published') : bt('unpublished') }}
            </el-tag>
            <el-tag v-if="inList(scope.row.id)" size="small" type="warning" effect="plain" class="ml-1" disable-transitions>{{ bt('wpAlreadyInList') }}</el-tag>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        v-if="addFiltered.length > addPageSize"
        v-model:current-page="addPage"
        class="mt-2"
        layout="prev, pager, next, total"
        :page-size="addPageSize"
        :total="addFiltered.length"
      />
      <p v-if="selectedUnpublished" class="wp-muted wp-small mt-2">{{ bt('wpAddUnpublishedHint') }}</p>
      <template #footer>
        <el-button type="primary" :loading="addSaving" :disabled="!selected.length" @click="confirmAdd">{{ bt('addSelected') }} ({{ selected.length }})</el-button>
        <el-button @click="addVisible = false">{{ bt('cancel') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { addFeatured_tour, delFeatured_tour, listFeatured_tour, updateFeatured_tour } from '@/api/boxhilltravel_manager/featured_tour';
import { addHot_deal_tour, delHot_deal_tour, listHot_deal_tour, updateHot_deal_tour } from '@/api/boxhilltravel_manager/hot_deal_tour';
import { listTour } from '@/api/boxhilltravel_manager/tour';
import type { TourVO } from '@/api/boxhilltravel_manager/tour/types';
import modal from '@/plugins/modal';
import tab from '@/plugins/tab';
import { checkPermi } from '@/utils/permission';
import { parseTime } from '@/utils/ruoyi';
import { useDragSort } from '../tour_editor/useDragSort';
import { useBoxhillI18n } from '../useBoxhillI18n';
import {
  API_MAX_TOURS,
  HOMEPAGE_FEATURED_LIMIT,
  HOT_DEALS_LIMIT,
  MENU_FEATURED_LIMIT,
  TOUR_PUBLISHED,
  WEBSITE_URL,
  codesOf,
  computeWebsiteView,
  expectedView,
  fetchPublicTours,
  placementsOf,
  sameOrder,
  type LiveResult,
  type PlacementKey,
  type SpotTour
} from '../websitePlacements';

const props = defineProps<{ kind: 'featured' | 'hot' }>();
const { bt } = useBoxhillI18n();

interface ListRow {
  id: string | number;
  tourId: string | number;
  sortOrder: number;
  tour?: TourVO;
}
type ApiRow = { id: string | number; tourId: string | number; sortOrder: number };

const CONFIG = {
  featured: {
    titleKey: 'wpFeaturedTitle',
    noteKey: 'wpFeaturedNote',
    perm: 'boxhilltravel_manager:featured_tour:',
    spots: ['seasonPick', 'toursMenu', 'homepage'] as PlacementKey[],
    list: listFeatured_tour,
    add: addFeatured_tour,
    update: updateFeatured_tour,
    del: delFeatured_tour
  },
  hot: {
    titleKey: 'wpHotTitle',
    noteKey: 'wpHotNote',
    perm: 'boxhilltravel-manager:hot_deal_tour:',
    spots: ['hotDeal', 'homepage'] as PlacementKey[],
    list: listHot_deal_tour,
    add: addHot_deal_tour,
    update: updateHot_deal_tour,
    del: delHot_deal_tour
  }
};
const cfg = computed(() => CONFIG[props.kind]);
const canEdit = computed(() => checkPermi([cfg.value.perm + 'edit']));

const placementKey: Record<PlacementKey, string> = {
  seasonPick: 'wpSpotSeasonPick',
  toursMenu: 'wpSpotToursMenu',
  homepage: 'wpSpotHomepage',
  hotDeal: 'wpSpotHotDeal'
};
const placementTagType: Record<PlacementKey, 'primary' | 'success' | 'warning' | 'danger' | 'info'> = {
  seasonPick: 'warning',
  toursMenu: 'primary',
  homepage: 'success',
  hotDeal: 'danger'
};
const spotTitleKey = placementKey;
const spotNoteKey: Record<PlacementKey, string> = {
  seasonPick: 'wpSpotSeasonPickNote',
  toursMenu: 'wpSpotToursMenuNote',
  homepage: 'wpSpotHomepageNote',
  hotDeal: 'wpSpotHotDealNote'
};
type SpotState = 'pending' | 'match' | 'differs' | 'error';
const stateKey: Record<SpotState, string> = { pending: 'wpChecking', match: 'wpMatches', differs: 'wpDiffers', error: 'wpApiError' };
const stateTagType: Record<SpotState, 'info' | 'success' | 'warning' | 'danger'> = { pending: 'info', match: 'success', differs: 'warning', error: 'danger' };

// ---- Data ----
const loading = ref(true);
const rows = ref<ListRow[]>([]);
const savedOrder = ref<(string | number)[]>([]);
const otherRows = ref<ApiRow[]>([]);
const tours = ref<TourVO[]>([]);
const tourById = computed(() => new Map(tours.value.map(t => [String(t.id), t])));

const byListOrder = (a: ApiRow, b: ApiRow) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) || Number(a.id) - Number(b.id);
const allRows = async (list: typeof listFeatured_tour) => {
  const res = await list({ pageNum: 1, pageSize: 1000, params: {} });
  return ((res.data?.rows || []) as ApiRow[]).toSorted(byListOrder);
};

const reload = async () => {
  loading.value = true;
  try {
    const other = props.kind === 'featured' ? listHot_deal_tour : listFeatured_tour;
    const [own, others, tourRes] = await Promise.all([
      allRows(cfg.value.list),
      allRows(other as typeof listFeatured_tour),
      listTour({ pageNum: 1, pageSize: 10000, params: {} })
    ]);
    tours.value = tourRes.data?.rows || [];
    otherRows.value = others;
    rows.value = own.map(r => ({ id: r.id, tourId: r.tourId, sortOrder: r.sortOrder, tour: tourById.value.get(String(r.tourId)) }));
    savedOrder.value = rows.value.map(r => r.id);
  } finally {
    loading.value = false;
  }
};

const entries = (list: { id: string | number; tourId: string | number; sortOrder: number }[]) =>
  list.map(r => ({ rowId: r.id, tourId: r.tourId, sortOrder: r.sortOrder }));

/** What the website should show from the saved lists (uses the current order on screen) */
const expected = computed(() => {
  const own = entries(rows.value);
  const other = entries(otherRows.value);
  const lists = props.kind === 'featured' ? { featured: own, hot: other } : { featured: other, hot: own };
  return expectedView(lists, id => tourById.value.get(String(id)));
});

const relevant = (spots: PlacementKey[]) => spots.filter(p => cfg.value.spots.includes(p));
const rowSpots = (row: ListRow) => {
  const all = placementsOf(expected.value, row.tourId);
  // In the homepage grid a tour on both lists shows as a hot deal: credit the list it shows from
  const card = expected.value.homepage.find(c => String(c.tour.id) === String(row.tourId));
  return relevant(all).filter(p => p !== 'homepage' || (card && card.from === props.kind));
};
const firstIndexOf = (tourId: string | number) => rows.value.findIndex(r => String(r.tourId) === String(tourId));
const isDuplicate = (row: ListRow, index: number) => firstIndexOf(row.tourId) !== index;
const hiddenReason = (row: ListRow, index: number) => {
  if (!row.tour) return 'wpHiddenDeleted';
  if (row.tour.status !== TOUR_PUBLISHED) return 'wpHiddenUnpublished';
  if (isDuplicate(row, index)) return 'wpHiddenDuplicate';
  if (props.kind === 'hot') return 'wpHiddenOverLimit';
  const inOther = otherRows.value.some(r => String(r.tourId) === String(row.tourId));
  return inOther ? 'wpHiddenShownAsHotDeal' : 'wpHiddenOverLimit';
};

// ---- Warnings ----
const warnings = computed(() => {
  const out: { key: string; type: 'warning' | 'error' | 'info'; text: string }[] = [];
  if (loading.value) return out;
  if (!rows.value.length) out.push({ key: 'empty', type: 'error', text: bt(props.kind === 'featured' ? 'wpWarnEmptyFeatured' : 'wpWarnEmptyHot') });
  const unpublished = rows.value.filter(r => r.tour && r.tour.status !== TOUR_PUBLISHED).map(r => r.tour!.code || r.tour!.name);
  if (unpublished.length) out.push({ key: 'unpub', type: 'warning', text: bt('wpWarnUnpublished', { list: unpublished.join(', ') }) });
  const deleted = rows.value.filter(r => !r.tour).map(r => `#${r.tourId}`);
  if (deleted.length) out.push({ key: 'deleted', type: 'warning', text: bt('wpWarnDeleted', { list: deleted.join(', ') }) });
  const dups = rows.value.filter((r, i) => isDuplicate(r, i)).map(r => r.tour?.code || `#${r.tourId}`);
  if (dups.length) out.push({ key: 'dup', type: 'warning', text: bt('wpWarnDuplicate', { list: [...new Set(dups)].join(', ') }) });
  const published = rows.value.filter((r, i) => r.tour?.status === TOUR_PUBLISHED && !isDuplicate(r, i)).length;
  const limit = props.kind === 'featured' ? HOMEPAGE_FEATURED_LIMIT : Math.min(HOT_DEALS_LIMIT, API_MAX_TOURS);
  if (published > limit) out.push({ key: 'over', type: 'warning', text: bt(props.kind === 'featured' ? 'wpWarnOverFeatured' : 'wpWarnOverHot', { n: published, limit }) });
  if (props.kind === 'featured') {
    const both = rows.value.filter(r => r.tour && otherRows.value.some(o => String(o.tourId) === String(r.tourId))).map(r => r.tour!.code);
    if (both.length) out.push({ key: 'both', type: 'info', text: bt('wpInfoAlsoHot', { list: both.join(', ') }) });
  }
  return out;
});

// ---- Live check ----
const liveLoading = ref(false);
const checkedAt = ref<Date>();
const live = ref<Partial<Record<'f1' | 'f2' | 'f12' | 'hot', LiveResult>>>({});

const runLiveCheck = async () => {
  liveLoading.value = true;
  try {
    // Same addresses and limits as the website (each limit is its own cache entry on the backend)
    const [f1, f2, f12, hot] = await Promise.all([
      fetchPublicTours('featured', 1),
      fetchPublicTours('featured', MENU_FEATURED_LIMIT),
      fetchPublicTours('featured', HOMEPAGE_FEATURED_LIMIT),
      fetchPublicTours('hot', HOT_DEALS_LIMIT)
    ]);
    live.value = { f1, f2, f12, hot };
    checkedAt.value = new Date();
  } finally {
    liveLoading.value = false;
  }
};

interface SpotCheck {
  key: PlacementKey;
  expected: SpotTour[];
  live: SpotTour[];
  state: SpotState;
  error?: string;
}
const spotChecks = computed<SpotCheck[]>(() => {
  const exp = expected.value;
  const { f1, f2, f12, hot } = live.value;
  const check = (key: PlacementKey, expectedTours: SpotTour[], sources: (LiveResult | undefined)[], liveTours: () => SpotTour[]): SpotCheck => {
    if (loading.value || sources.some(s => !s)) return { key, expected: expectedTours, live: [], state: 'pending' };
    const failed = sources.find(s => !s!.ok);
    if (failed) return { key, expected: expectedTours, live: [], state: 'error', error: failed.error };
    const tours = liveTours();
    return { key, expected: expectedTours, live: tours, state: sameOrder(expectedTours, tours) ? 'match' : 'differs' };
  };
  const all: Record<PlacementKey, () => SpotCheck> = {
    seasonPick: () => check('seasonPick', exp.seasonPick ? [exp.seasonPick] : [], [f1], () => f1!.tours.slice(0, 1)),
    toursMenu: () => check('toursMenu', exp.toursMenu, [f2], () => f2!.tours),
    homepage: () => check('homepage', exp.homepage.map(c => c.tour), [f12, hot], () => computeWebsiteView(f12!.tours, hot!.tours).homepage.map(c => c.tour)),
    hotDeal: () => check('hotDeal', exp.hotDeals, [hot], () => hot!.tours.slice(0, API_MAX_TOURS))
  };
  return cfg.value.spots.map(key => all[key]());
});

// ---- Reorder (drag, or the arrows) ----
const move = (from: number, to: number) => {
  const list = [...rows.value];
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
  rows.value = list;
};
const { dragIndex, overIndex, itemProps } = useDragSort(move);
const orderDirty = computed(() => rows.value.map(r => r.id).join() !== savedOrder.value.join());
const undoOrder = () => {
  const pos = new Map(savedOrder.value.map((id, i) => [String(id), i]));
  rows.value = rows.value.toSorted((a, b) => (pos.get(String(a.id)) ?? 0) - (pos.get(String(b.id)) ?? 0));
};
const orderSaving = ref(false);
/** Saves the order as sort numbers 1, 2, 3… (one update per row that changes; there is no bulk API) */
const saveOrder = async () => {
  orderSaving.value = true;
  try {
    const changed = rows.value.map((r, i) => ({ r, sortOrder: i + 1 })).filter(({ r, sortOrder }) => Number(r.sortOrder) !== sortOrder);
    for (const { r, sortOrder } of changed) {
      await cfg.value.update({ id: r.id, tourId: r.tourId, sortOrder });
      r.sortOrder = sortOrder;
    }
    savedOrder.value = rows.value.map(r => r.id);
    modal.msgSuccess(bt('wpOrderSaved'));
  } catch {
    // Part of the order may be saved: show what the server has now
    await reload();
  } finally {
    orderSaving.value = false;
  }
};

// ---- Remove ----
const removeRow = async (row: ListRow) => {
  await modal.confirm(bt('wpConfirmRemove', { name: row.tour?.name || `#${row.tourId}` }));
  await cfg.value.del(row.id);
  modal.msgSuccess(bt('deleteSuccess'));
  await reload();
};

// ---- Add ----
const addVisible = ref(false);
const addKeyword = ref('');
const addPage = ref(1);
const addPageSize = 10;
const selected = ref<TourVO[]>([]);
const addSaving = ref(false);
const inList = (tourId: string | number) => rows.value.some(r => String(r.tourId) === String(tourId));
const addFiltered = computed(() => {
  const q = addKeyword.value.trim().toLowerCase();
  const list = q ? tours.value.filter(t => `${t.code} ${t.name}`.toLowerCase().includes(q)) : tours.value;
  // Published first, then by code
  return list.toSorted((a, b) => Number(b.status === TOUR_PUBLISHED) - Number(a.status === TOUR_PUBLISHED) || String(a.code).localeCompare(String(b.code)));
});
const addPageRows = computed(() => addFiltered.value.slice((addPage.value - 1) * addPageSize, addPage.value * addPageSize));
watch(addKeyword, () => (addPage.value = 1));
const selectedUnpublished = computed(() => selected.value.some(t => t.status !== TOUR_PUBLISHED));

const openAdd = async () => {
  addKeyword.value = '';
  addPage.value = 1;
  selected.value = [];
  addVisible.value = true;
};

const confirmAdd = async () => {
  addSaving.value = true;
  try {
    // Check again against what is saved now (someone else may have added it meanwhile)
    const saved = await allRows(cfg.value.list);
    const savedIds = new Set(saved.map(r => String(r.tourId)));
    const toAdd = selected.value.filter(t => !savedIds.has(String(t.id)));
    const skipped = selected.value.length - toAdd.length;
    let next = Math.max(0, ...saved.map(r => Number(r.sortOrder) || 0)) + 1;
    for (const tour of toAdd) {
      await cfg.value.add({ tourId: tour.id, sortOrder: next });
      next += 1;
    }
    if (skipped) modal.msgWarning(bt('wpSkippedDuplicates', { n: skipped }));
    else modal.msgSuccess(bt('addSuccess'));
    addVisible.value = false;
    await reload();
  } finally {
    addSaving.value = false;
  }
};

const openTour = (tour: TourVO) => tab.openPage('/boxhilltravel_manager/tour_editor', bt('teEditTourTab') + tour.name, { tourId: tour.id });

onMounted(async () => {
  await Promise.all([reload(), runLiveCheck()]);
});
</script>

<style lang="scss" scoped>
.wp-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.wp-head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  h3 {
    margin: 0 0 4px;
    font-size: 16px;
  }
}
.wp-note {
  margin: 0;
  color: var(--el-text-color-regular);
  font-size: 13px;
}
.wp-head-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}
.wp-spots {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 10px;
  margin-top: 14px;
}
.wp-spot {
  border: 1px solid var(--el-border-color-lighter);
  border-left: 3px solid var(--el-color-info-light-5);
  border-radius: 6px;
  padding: 10px 12px;
  font-size: 13px;
  &.is-match {
    border-left-color: var(--el-color-success);
  }
  &.is-differs {
    border-left-color: var(--el-color-warning);
  }
  &.is-error {
    border-left-color: var(--el-color-danger);
  }
}
.wp-spot-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.wp-spot-title {
  font-weight: 600;
}
.wp-spot-sub {
  color: var(--el-text-color-secondary);
  font-size: 12px;
  margin: 2px 0 6px;
}
.wp-spot-line {
  display: flex;
  gap: 8px;
  line-height: 1.6;
}
.wp-spot-label {
  flex: 0 0 92px;
  color: var(--el-text-color-secondary);
}
.wp-codes {
  word-break: break-word;
}
.wp-spot-foot {
  margin-top: 8px;
  font-size: 12px;
}
.wp-muted {
  color: var(--el-text-color-secondary);
}
.wp-small {
  font-size: 12px;
}
.wp-error {
  color: var(--el-color-danger);
}
.wp-warnings {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.wp-list {
  min-height: 80px;
}
.wp-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 6px;
  border-bottom: 1px solid var(--el-border-color-lighter);
  background: var(--el-bg-color);
  &.is-dragging {
    opacity: 0.4;
  }
  &.is-over {
    box-shadow: inset 0 2px 0 var(--el-color-primary);
  }
  &.is-hidden .wp-row-main {
    opacity: 0.65;
  }
}
.wp-handle {
  cursor: grab;
  color: var(--el-text-color-secondary);
  display: flex;
}
.wp-pos {
  width: 22px;
  text-align: right;
  font-weight: 600;
  color: var(--el-text-color-secondary);
}
.wp-thumb {
  width: 56px;
  height: 40px;
  border-radius: 4px;
  flex: 0 0 auto;
}
.wp-thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-placeholder);
}
.wp-row-main {
  flex: 1 1 260px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.wp-name {
  cursor: pointer;
  color: var(--el-text-color-primary);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  &:hover {
    color: var(--el-color-primary);
  }
}
.wp-row-meta {
  display: flex;
  gap: 10px;
  font-size: 12px;
}
.wp-code {
  font-family: var(--el-font-family-mono, monospace);
  font-size: 12px;
}
.wp-row-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  flex: 0 1 340px;
  justify-content: flex-end;
}
.wp-row-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 0 0 auto;
}
</style>
