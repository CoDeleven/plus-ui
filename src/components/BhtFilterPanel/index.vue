<!--
  Filter card used by every BoxHillTravel admin list page (standard: Tours > Tour List).
  - Header: title; click toggles the card (v-model:show, same flag as the toolbar refresh button row).
  - Body: labels on top, fields in a 4-column grid (2 columns below 1100px), buttons at the right.
  - Optional "More filters" slot that the user opens with the link next to the buttons.
  - Search: Enter in any text box searches (pages do not add their own @keyup.enter); dropdowns and
    date ranges search as soon as they change (pages add @change="handleQuery").
  - The header says how many filters are in use, with "Clear all", so a closed card or a filter in
    "More filters" never hides why the list is short.
  The page keeps its own <el-form> model; `ref` on this component exposes resetFields/clearValidate
  so existing `queryFormRef.value?.resetFields()` calls keep working.
-->
<template>
  <div class="search-wrap">
    <el-card shadow="hover" class="search-panel" :class="{ 'is-collapsed': !show }">
      <template #header>
        <div class="panel-heading search-panel-toggle" @click.stop="show = !show">
          <div class="bht-filter-heading">
            <h3>{{ title || bt('filters') }}</h3>
            <template v-if="activeCount > 0">
              <span class="bht-filter-count" data-testid="filter-count">{{ bt('filtersInUse', { n: activeCount }) }}</span>
              <el-button link type="primary" class="bht-filter-clear" data-testid="filter-clear" @click.stop="emit('reset')">{{ bt('clearAllFilters') }}</el-button>
            </template>
          </div>
        </div>
      </template>
      <el-form ref="formRef" :model="model" label-position="top" class="bht-filter-form" @submit.prevent @keyup.enter="onEnter">
        <div class="bht-filter-layout">
          <div class="bht-filter-grid">
            <slot />
            <div v-if="$slots.more" v-show="showMore" class="bht-filter-more-fields">
              <slot name="more" />
            </div>
          </div>
          <div class="bht-filter-actions">
            <el-button v-if="$slots.more" link type="primary" class="bht-filter-more" @click="showMore = !showMore">
              {{ showMore ? bt('fewerFilters') : bt('moreFilters') }}<template v-if="!showMore && moreCount > 0"> ({{ moreCount }})</template>
              <el-icon class="el-icon--right"><component :is="showMore ? 'ArrowUp' : 'ArrowDown'" /></el-icon>
            </el-button>
            <slot name="actions" />
            <el-button type="primary" icon="Search" @click="emit('search')">{{ bt('search') }}</el-button>
            <el-button icon="Refresh" @click="emit('reset')">{{ bt('reset') }}</el-button>
          </div>
        </div>
      </el-form>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import type { FormInstance } from 'element-plus';
import { useBoxhillI18n } from '@/views/boxhilltravel_manager/useBoxhillI18n';
import { activeFilterCount } from './activeFilters';

const props = defineProps<{
  /** Form model (the page's queryParams) */
  model: Record<string, any>;
  /** Card title; defaults to "Filters" */
  title?: string;
  /** Query keys that are not filters in this card (e.g. a status chosen with tabs, the tour a page is opened for) */
  ignoreKeys?: string[];
  /** Filters kept outside the model, e.g. a date range ref */
  extra?: unknown[];
  /** Query keys of the fields inside "More filters", to show "More filters (1)" when one is set */
  moreKeys?: string[];
}>();

const emit = defineEmits<{ search: []; reset: [] }>();

/** Card open/closed */
const show = defineModel<boolean>('show', { default: true });
/** Extra filters (slot "more") open/closed */
const showMore = defineModel<boolean>('showMore', { default: false });

const { bt } = useBoxhillI18n();
const formRef = ref<FormInstance>();

const activeCount = computed(() => activeFilterCount(props.model, props.ignoreKeys, props.extra));
const moreCount = computed(() =>
  props.moreKeys?.length ? activeFilterCount(Object.fromEntries(props.moreKeys.map(key => [key, props.model?.[key]]))) : 0
);

/** Enter in a text box searches; Enter inside a dropdown or date picker only picks the value there */
const onEnter = (event: KeyboardEvent) => {
  const target = event.target as HTMLElement | null;
  if (!target || target.tagName !== 'INPUT') return;
  if (target.closest('.el-select, .el-date-editor, .el-cascader, .el-input-number, .el-autocomplete')) return;
  emit('search');
};

defineExpose({
  formRef,
  resetFields: (...args: Parameters<FormInstance['resetFields']>) => formRef.value?.resetFields(...args),
  clearValidate: (...args: Parameters<FormInstance['clearValidate']>) => formRef.value?.clearValidate(...args),
  validate: (...args: Parameters<FormInstance['validate']>) => formRef.value?.validate(...args)
});
</script>
