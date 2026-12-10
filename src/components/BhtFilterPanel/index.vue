<!--
  Filter card used by every BoxHillTravel admin list page (standard: Tours > Tour List).
  - Header: title; click toggles the card (v-model:show, same flag as the toolbar refresh button row).
  - Body: labels on top, fields in a 4-column grid (2 columns below 1100px), buttons at the right.
  - Optional "More filters" slot that the user opens with the link next to the buttons.
  The page keeps its own <el-form> model; `ref` on this component exposes resetFields/clearValidate
  so existing `queryFormRef.value?.resetFields()` calls keep working.
-->
<template>
  <div class="search-wrap">
    <el-card shadow="hover" class="search-panel" :class="{ 'is-collapsed': !show }">
      <template #header>
        <div class="panel-heading search-panel-toggle" @click.stop="show = !show">
          <div>
            <h3>{{ title || bt('filters') }}</h3>
          </div>
        </div>
      </template>
      <el-form ref="formRef" :model="model" label-position="top" class="bht-filter-form" @submit.prevent>
        <div class="bht-filter-layout">
          <div class="bht-filter-grid">
            <slot />
            <div v-if="$slots.more" v-show="showMore" class="bht-filter-more-fields">
              <slot name="more" />
            </div>
          </div>
          <div class="bht-filter-actions">
            <el-button v-if="$slots.more" link type="primary" class="bht-filter-more" @click="showMore = !showMore">
              {{ showMore ? bt('fewerFilters') : bt('moreFilters') }}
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

defineProps<{
  /** Form model (the page's queryParams) */
  model: Record<string, any>;
  /** Card title; defaults to "Filters" */
  title?: string;
}>();

const emit = defineEmits<{ search: []; reset: [] }>();

/** Card open/closed */
const show = defineModel<boolean>('show', { default: true });
/** Extra filters (slot "more") open/closed */
const showMore = defineModel<boolean>('showMore', { default: false });

const { bt } = useBoxhillI18n();
const formRef = ref<FormInstance>();

defineExpose({
  formRef,
  resetFields: (...args: Parameters<FormInstance['resetFields']>) => formRef.value?.resetFields(...args),
  clearValidate: (...args: Parameters<FormInstance['clearValidate']>) => formRef.value?.clearValidate(...args),
  validate: (...args: Parameters<FormInstance['validate']>) => formRef.value?.validate(...args)
});
</script>
