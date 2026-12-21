<!--
  Searchable picker of library records for the quote editor. Shows the active records of the day's
  city; when the city has none, the whole country (and staff can switch to the whole country
  themselves). Every "Add" calls the callback given to open() with the chosen record; the editor
  stores a copy, so later library edits do not change the quote.

    pickerRef.value.open({ types: ['SIGHT', 'EXPERIENCE'], destinationId, dayDate }, (type, row) => ...)
-->
<template>
  <el-dialog v-model="visible" :title="dialogTitle" width="760px" append-to-body class="rl-picker-dialog" @closed="onClosed">
    <div class="rl-picker">
      <div class="rl-picker-bar">
        <el-radio-group v-if="types.length > 1" v-model="current" size="small" @change="search">
          <el-radio-button v-for="t in types" :key="t" :value="t">{{ bt(TYPE_LABEL[t].list) }}</el-radio-button>
        </el-radio-group>
        <el-input
          ref="searchRef"
          v-model="keyword"
          :placeholder="bt('rlPickerSearch')"
          prefix-icon="Search"
          clearable
          class="rl-picker-search"
          @input="searchSoon"
          @clear="search"
        />
      </div>

      <div class="rl-picker-scope">
        <el-icon><Location /></el-icon>
        <span v-if="result?.matchedBy === 'CITY'">{{ bt('rlPickerInCity', { city: result.cityName || '-' }) }}</span>
        <span v-else-if="result?.matchedBy === 'COUNTRY' && result.cityId && scope === 'AUTO'" class="rl-picker-fallback">
          {{ bt('rlPickerFallback', { city: result.cityName || '-', country: result.countryName || '-' }) }}
        </span>
        <span v-else-if="result?.matchedBy === 'COUNTRY'">{{ bt('rlPickerInCountry', { country: result.countryName || '-' }) }}</span>
        <span v-else>{{ destinationId ? bt('rlPickerAll') : bt('rlPickerNoCity') }}</span>
        <el-button v-if="result?.cityId && result.matchedBy === 'CITY'" link type="primary" @click="setScope('COUNTRY')">
          {{ bt('rlPickerShowCountry', { country: result.countryName || '-' }) }}
        </el-button>
        <el-button v-else-if="result?.cityId && scope === 'COUNTRY'" link type="primary" @click="setScope('AUTO')">
          {{ bt('rlPickerOnlyCity', { city: result.cityName || '-' }) }}
        </el-button>
      </div>

      <el-scrollbar max-height="52vh">
        <div v-loading="loading" class="rl-picker-list">
          <div v-for="row in result?.rows || []" :key="row.id" class="rl-pick" :class="{ 'is-added': added.has(keyOf(row)) }">
            <el-image v-if="row.imageUrls?.length" class="rl-pick-thumb" :src="row.imageUrls[0]" fit="cover" />
            <div v-else class="rl-pick-thumb rl-pick-thumb--empty"><el-icon><PictureFilled /></el-icon></div>
            <div class="rl-pick-body">
              <div class="rl-pick-title">
                <strong>{{ row.name }}</strong>
                <span v-if="row.nameLocal" class="bht-cell-sub rl-inline">{{ row.nameLocal }}</span>
              </div>
              <div class="rl-pick-meta">
                <el-tag v-if="row.cityName" size="small" effect="plain" type="info" disable-transitions>{{ row.cityName }}</el-tag>
                <el-tag v-else size="small" effect="plain" type="info" disable-transitions>{{ bt('rlWholeCountry') }}</el-tag>
                <template v-if="current === 'HOTEL'">
                  <el-tag size="small" disable-transitions>{{ hotelLevelLabel((row as HotelVO).hotelLevel) }}</el-tag>
                  <span class="bht-cell-sub rl-inline">{{ (row as HotelVO).breakfastIncluded ? bt('rlBreakfastIncluded') : bt('rlBreakfastNotIncluded') }}</span>
                </template>
                <span v-if="current === 'RESTAURANT' && (row as RestaurantVO).cuisine" class="bht-cell-sub rl-inline">{{ (row as RestaurantVO).cuisine }}</span>
                <span v-if="current === 'RESTAURANT' && (row as RestaurantVO).mealTypes" class="bht-cell-sub rl-inline">{{ codesText((row as RestaurantVO).mealTypes, 'rlMeal') }}</span>
                <span v-if="current === 'SERVICE'" class="bht-cell-sub rl-inline">{{ bt(`rlServiceCat${(row as ServiceVO).category}`) }} · {{ bt(`rlUnit${(row as ServiceVO).unit}`) }}</span>
                <span v-if="(row as SightVO).durationText" class="bht-cell-sub rl-inline"><el-icon><Clock /></el-icon> {{ (row as SightVO).durationText }}</span>
                <span v-if="(row as ExperienceVO).pricePerPerson != null" class="bht-cell-sub rl-inline">{{ bt('rlPerPersonShort', { price: usd((row as ExperienceVO).pricePerPerson) }) }}</span>
                <el-tag v-if="closedThatDay(row)" size="small" type="danger" effect="plain" disable-transitions>{{ bt('rlClosedThatDay') }}</el-tag>
                <span v-else-if="(row as SightVO).closedWeekdays" class="bht-cell-sub rl-inline">{{ bt('rlClosedOn', { days: weekdayText((row as SightVO).closedWeekdays) }) }}</span>
              </div>
              <p class="rl-pick-text">{{ (row as SightVO).description || (row as HotelVO).intro || '' }}</p>
              <p v-if="(row as SightVO).tip" class="rl-pick-tip"><el-icon><InfoFilled /></el-icon>{{ (row as SightVO).tip }}</p>
            </div>
            <div class="rl-pick-action">
              <el-button :type="added.has(keyOf(row)) ? 'success' : 'primary'" :plain="!added.has(keyOf(row))" size="small" :icon="added.has(keyOf(row)) ? 'Check' : 'Plus'" @click="pick(row)">
                {{ added.has(keyOf(row)) ? bt('rlAdded') : bt('rlAdd') }}
              </el-button>
            </div>
          </div>
          <el-empty v-if="!loading && !result?.rows?.length" :image-size="60" :description="bt('rlPickerEmpty')" />
        </div>
      </el-scrollbar>
    </div>
    <template #footer>
      <div class="rl-picker-footer">
        <span class="bht-cell-sub">{{ bt('rlPickerCopyNote') }}</span>
        <span>
          <el-button v-if="onManual" @click="typeManually">{{ bt('rlTypeItMyself') }}</el-button>
          <el-button type="primary" @click="visible = false">{{ bt('rlDone') }}</el-button>
        </span>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { pickResources } from '@/api/boxhilltravel_manager/resource';
import { closedOn } from '@/api/boxhilltravel_manager/resource/rules';
import type { ExperienceVO, HotelVO, PickerResult, ResourceType, ResourceVO, RestaurantVO, ServiceVO, SightVO } from '@/api/boxhilltravel_manager/resource/types';
import { TYPE_LABEL } from '../config';
import { useResourceLabels } from '../useResourceLabels';

export interface PickerOptions {
  /** Libraries offered (tabs when more than one); the first is shown first */
  types: ResourceType[];
  /** The day's city (or a country) */
  destinationId?: string | number;
  /** The day's date, to warn about closed days */
  dayDate?: string;
  /** Dialog title; default "Add from library" */
  title?: string;
}

type PickHandler = (type: ResourceType, row: ResourceVO) => void;

const { bt, hotelLevelLabel, weekdayText, usd, codesText } = useResourceLabels();

const visible = ref(false);
const loading = ref(false);
const types = ref<ResourceType[]>(['HOTEL']);
const current = ref<ResourceType>('HOTEL');
const destinationId = ref<string | number>();
const dayDate = ref<string>();
const customTitle = ref<string>();
const keyword = ref('');
const scope = ref<'AUTO' | 'COUNTRY'>('AUTO');
const result = ref<PickerResult>();
const added = ref<Set<string>>(new Set());
const searchRef = ref();
let onPick: PickHandler | undefined;
const onManual = ref<(() => void) | undefined>();
let timer: ReturnType<typeof setTimeout> | undefined;
let requestNo = 0;

const dialogTitle = computed(() => customTitle.value || bt('rlPickerTitle'));
const keyOf = (row: ResourceVO) => `${current.value}:${row.id}`;
const closedThatDay = (row: ResourceVO) => current.value === 'SIGHT' && closedOn((row as SightVO).closedWeekdays, dayDate.value);

const search = async () => {
  const no = ++requestNo;
  loading.value = true;
  try {
    const res = await pickResources({ type: current.value, destinationId: destinationId.value, keyword: keyword.value.trim() || undefined, scope: scope.value, limit: 50 });
    if (no === requestNo) result.value = res.data;
  } finally {
    if (no === requestNo) loading.value = false;
  }
};

const searchSoon = () => {
  if (timer) clearTimeout(timer);
  timer = setTimeout(search, 250);
};

const setScope = (value: 'AUTO' | 'COUNTRY') => {
  scope.value = value;
  search();
};

const pick = (row: ResourceVO) => {
  onPick?.(current.value, row);
  added.value = new Set([...added.value, keyOf(row)]);
};

const typeManually = () => {
  const handler = onManual.value;
  visible.value = false;
  handler?.();
};

/** Opens the picker. `manual` adds a "Type it in myself" button. */
const open = (options: PickerOptions, handler: PickHandler, manual?: () => void) => {
  types.value = options.types.length ? options.types : ['HOTEL'];
  current.value = types.value[0];
  destinationId.value = options.destinationId || undefined;
  dayDate.value = options.dayDate;
  customTitle.value = options.title;
  keyword.value = '';
  scope.value = 'AUTO';
  result.value = undefined;
  added.value = new Set();
  onPick = handler;
  onManual.value = manual;
  visible.value = true;
  search();
  nextTick(() => searchRef.value?.focus?.());
};

const onClosed = () => {
  onPick = undefined;
  onManual.value = undefined;
};

onBeforeUnmount(() => timer && clearTimeout(timer));

defineExpose({ open });
</script>

<style scoped>
.rl-picker-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}

.rl-picker-bar :deep(.el-radio-group) {
  flex: 0 0 auto;
  flex-wrap: nowrap;
}

.rl-picker-search {
  flex: 1 1 auto;
}

.rl-picker-scope {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.rl-picker-fallback {
  color: var(--el-color-warning-dark-2);
}

.rl-picker-list {
  min-height: 120px;
  padding-right: 6px;
}

.rl-pick {
  display: flex;
  gap: 12px;
  padding: 10px;
  margin-bottom: 8px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.rl-pick.is-added {
  border-color: var(--el-color-success-light-5);
  background: var(--el-color-success-light-9);
}

.rl-pick-thumb {
  flex: 0 0 96px;
  width: 96px;
  height: 68px;
  border-radius: 4px;
  overflow: hidden;
}

.rl-pick-thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-placeholder);
  font-size: 20px;
}

.rl-pick-body {
  flex: 1 1 auto;
  min-width: 0;
}

.rl-pick-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.rl-inline {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.rl-pick-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin: 4px 0;
}

.rl-pick-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
  color: var(--el-text-color-regular);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.rl-pick-tip {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--el-color-primary-dark-2);
}

.rl-pick-action {
  flex: 0 0 auto;
  align-self: center;
}

.rl-picker-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  text-align: left;
}
</style>
