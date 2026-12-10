<!--
  Empty table text for BoxHillTravel list pages (use in the el-table #empty slot).
  With filters in use it says so and offers "Clear filters"; otherwise it just says the list is empty.
-->
<template>
  <div class="bht-empty" data-testid="bht-empty">
    <template v-if="filtered">
      <span class="bht-empty__title">{{ bt('emptyFiltered') }}</span>
      <span class="bht-empty__hint">{{ bt('emptyFilteredHint') }}</span>
      <el-button size="small" icon="Refresh" data-testid="empty-clear" @click="emit('clear')">{{ bt('clearAllFilters') }}</el-button>
    </template>
    <span v-else class="bht-empty__title">{{ text || bt('emptyList') }}</span>
  </div>
</template>

<script setup lang="ts">
import { useBoxhillI18n } from '@/views/boxhilltravel_manager/useBoxhillI18n';

defineProps<{
  /** Filters are in use (then "Clear filters" is offered) */
  filtered?: boolean;
  /** Text when nothing is filtered; defaults to "Nothing here yet" */
  text?: string;
}>();

const emit = defineEmits<{ clear: [] }>();
const { bt } = useBoxhillI18n();
</script>
