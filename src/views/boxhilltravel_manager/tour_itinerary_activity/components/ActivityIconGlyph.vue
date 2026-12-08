<template>
  <svg v-if="glyph" class="activity-icon-glyph" :viewBox="glyph[0]" aria-hidden="true" focusable="false">
    <path fill="currentColor" :d="glyph[1]" />
  </svg>
</template>

<script setup lang="ts">
import { ACTIVITY_ICON_GLYPHS, findActivityIcon } from './activityIcons';

const props = defineProps<{
  /** Stored activityIcon value, e.g. "fa fa-bed" */
  value?: string | null;
}>();

const glyph = computed(() => {
  const option = findActivityIcon(props.value);
  return option ? ACTIVITY_ICON_GLYPHS[option.glyph] : undefined;
});
</script>

<style scoped>
.activity-icon-glyph {
  display: inline-block;
  width: 1.15em;
  height: 1.15em;
  vertical-align: -0.2em;
  flex-shrink: 0;
}
</style>
