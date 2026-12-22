<template>
  <el-card shadow="never" class="ds-panel">
    <div class="ds-head">
      <p class="ds-note">{{ bt('wpDestNote') }}</p>
      <el-button size="small" icon="Refresh" :loading="busy" @click="reload">{{ bt('wpCheckWebsite') }}</el-button>
    </div>
    <div class="ds-spots">
      <div v-for="spot in spots" :key="spot.key" class="ds-spot" :class="`is-${spot.state}`">
        <div class="ds-spot-head">
          <span class="ds-spot-title">{{ bt(spot.titleKey) }}</span>
          <el-tag size="small" disable-transitions :type="stateType[spot.state]">{{ bt(stateKey[spot.state]) }}</el-tag>
        </div>
        <div class="ds-sub">
          {{ bt(spot.noteKey) }}
          <el-link :href="spot.url" target="_blank" type="primary" :underline="false" class="ds-link">{{ bt('wpViewOnWebsite') }}</el-link>
        </div>
        <div class="ds-line">
          <span class="ds-label">{{ bt('wpSaved') }}</span><span>{{ spot.saved.length ? spot.saved.join(', ') : bt('wpNothing') }}</span>
        </div>
        <div class="ds-line">
          <span class="ds-label">{{ bt('wpWebsiteNow') }}</span>
          <span v-if="spot.state === 'error'" class="ds-error">{{ bt('wpApiFailed', { error: spot.error || '' }) }}</span>
          <span v-else-if="spot.state === 'pending'" class="ds-muted">{{ bt('wpChecking') }}</span>
          <span v-else>{{ spot.live.length ? spot.live.join(', ') : bt('wpNothing') }}</span>
        </div>
        <el-alert v-for="w in spot.warnings" :key="w" type="warning" :closable="false" show-icon :title="w" class="ds-warn" />
      </div>
    </div>
  </el-card>
</template>

<script setup lang="ts">
import { listDestinationTag } from '@/api/boxhilltravel_manager/destination_tag';
import type { DestinationTagVO } from '@/api/boxhilltravel_manager/destination_tag/types';
import { useBoxhillI18n } from '../useBoxhillI18n';
import { WEBSITE_URL, fetchPublicDestinations } from '../websitePlacements';

const { bt } = useBoxhillI18n();

/** Tag values of the holidays_destination_tag dictionary the website reads (backend constants) */
const POPULAR = '1';
const FEATURED = '2';
const POPULAR_MAX = 6;

type State = 'pending' | 'match' | 'differs' | 'error';
const stateKey: Record<State, string> = { pending: 'wpChecking', match: 'wpMatches', differs: 'wpDiffers', error: 'wpApiError' };
const stateType: Record<State, 'info' | 'success' | 'warning' | 'danger'> = { pending: 'info', match: 'success', differs: 'warning', error: 'danger' };

const busy = ref(false);
const saved = ref<Record<string, DestinationTagVO[]>>({});
const live = ref<Record<string, Awaited<ReturnType<typeof fetchPublicDestinations>>>>({});

const nameOf = (row: DestinationTagVO) => row.destinationNameEn || row.destinationName || `#${row.destinationId}`;

const reload = async () => {
  busy.value = true;
  try {
    const [p, f, livePopular, liveFeatured] = await Promise.all([
      listDestinationTag({ pageNum: 1, pageSize: 1000, dictValue: POPULAR, params: {} }),
      listDestinationTag({ pageNum: 1, pageSize: 1000, dictValue: FEATURED, params: {} }),
      fetchPublicDestinations('popular'),
      fetchPublicDestinations('featured')
    ]);
    const sorted = (rows: DestinationTagVO[] = []) =>
      rows.toSorted((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) || Number(a.id) - Number(b.id));
    saved.value = { [POPULAR]: sorted(p.data?.rows), [FEATURED]: sorted(f.data?.rows) };
    live.value = { [POPULAR]: livePopular, [FEATURED]: liveFeatured };
  } finally {
    busy.value = false;
  }
};

const spots = computed(() =>
  [
    { key: POPULAR, titleKey: 'wpDestPopular', noteKey: 'wpDestPopularNote', url: `${WEBSITE_URL}/` },
    { key: FEATURED, titleKey: 'wpDestFeatured', noteKey: 'wpDestFeaturedNote', url: `${WEBSITE_URL}/destinations` }
  ].map(spot => {
    const rows = saved.value[spot.key] || [];
    const names = rows.map(nameOf);
    const result = live.value[spot.key];
    const warnings: string[] = [];
    if (result && !rows.length) warnings.push(bt('wpDestWarnEmpty'));
    const dups = names.filter((n, i) => names.indexOf(n) !== i);
    if (dups.length) warnings.push(bt('wpWarnDuplicate', { list: [...new Set(dups)].join(', ') }));
    if (spot.key === POPULAR && new Set(names).size > POPULAR_MAX) warnings.push(bt('wpDestWarnOverPopular', { n: new Set(names).size, limit: POPULAR_MAX }));
    let state: State = 'pending';
    if (result && !result.ok) state = 'error';
    else if (result) {
      // Order on the website may differ (the homepage arranges its own cards): compare which ones show
      const expected = [...new Set(names)].slice(0, spot.key === POPULAR ? POPULAR_MAX : undefined);
      state = expected.length === result.names.length && expected.every(n => result.names.includes(n)) ? 'match' : 'differs';
    }
    return { ...spot, saved: names, live: result?.names || [], state, error: result?.error, warnings };
  })
);

defineExpose({ reload });
onMounted(reload);
</script>

<style lang="scss" scoped>
.ds-panel {
  margin-bottom: 12px;
}
.ds-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.ds-note {
  margin: 0;
  font-size: 13px;
  color: var(--el-text-color-regular);
}
.ds-spots {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 10px;
  margin-top: 10px;
}
.ds-spot {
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
.ds-spot-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.ds-spot-title {
  font-weight: 600;
}
.ds-sub {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin: 2px 0 6px;
}
.ds-link {
  font-size: 12px;
  margin-left: 6px;
  vertical-align: baseline;
}
.ds-line {
  display: flex;
  gap: 8px;
  line-height: 1.6;
}
.ds-label {
  flex: 0 0 92px;
  color: var(--el-text-color-secondary);
}
.ds-muted {
  color: var(--el-text-color-secondary);
}
.ds-error {
  color: var(--el-color-danger);
}
.ds-warn {
  margin-top: 6px;
}
</style>
