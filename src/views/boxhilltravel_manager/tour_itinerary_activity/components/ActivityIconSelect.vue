<template>
  <div class="activity-icon-select">
    <div
      class="activity-icon-trigger"
      :class="{ 'is-open': visible, 'is-invalid': isUnknown }"
      role="button"
      tabindex="0"
      @click="openPanel"
      @keydown.enter.prevent="openPanel"
      @keydown.space.prevent="openPanel"
    >
      <span class="activity-icon-trigger__icon">
        <activity-icon-glyph v-if="current" :value="current.value" />
        <el-icon v-else><Picture /></el-icon>
      </span>
      <span class="activity-icon-trigger__text">
        <template v-if="current">
          <span class="activity-icon-trigger__label">{{ activityIconText(current) }}</span>
        </template>
        <template v-else-if="isUnknown">
          <span class="activity-icon-trigger__label">{{ modelValue }}</span>
        </template>
        <span v-else class="activity-icon-trigger__placeholder">{{ bt('iconChoosePlaceholder') }}</span>
      </span>
      <el-icon v-if="modelValue" class="activity-icon-trigger__clear" :title="bt('iconClear')" @click.stop="clearIcon"><CircleClose /></el-icon>
      <span class="activity-icon-trigger__choose">{{ bt('iconChoose') }}</span>
    </div>
    <div v-if="isUnknown" class="activity-icon-warning">
      {{ bt('iconInvalidWarning', { icon: modelValue }) }}
    </div>

    <el-dialog
      v-model="visible"
      :title="bt('iconChooseTitle')"
      width="min(720px, calc(100vw - 32px))"
      align-center
      append-to-body
      close-on-click-modal
      close-on-press-escape
      class="activity-icon-dialog"
      @opened="handleOpened"
    >
      <div class="activity-icon-panel">
        <div class="activity-icon-panel__search">
          <el-input
            ref="searchInputRef"
            v-model="keyword"
            clearable
            :prefix-icon="Search"
            :placeholder="bt('iconSearchPlaceholder')"
          />
        </div>
        <el-scrollbar ref="scrollbarRef" class="activity-icon-panel__scroll">
          <template v-for="group in filteredGroups" :key="group.key">
            <div class="activity-icon-group__title">{{ activityIconText(group) }}</div>
            <div class="activity-icon-grid">
              <button
                v-for="icon in group.icons"
                :key="icon.value"
                type="button"
                class="activity-icon-tile"
                :class="{ 'is-active': current?.value === icon.value }"
                :data-value="icon.value"
                :title="`${activityIconText(icon)} (${icon.value})`"
                @click="selectIcon(icon.value)"
              >
                <activity-icon-glyph class="activity-icon-tile__glyph" :value="icon.value" />
                <span class="activity-icon-tile__zh">{{ activityIconText(icon) }}</span>
              </button>
            </div>
          </template>
          <el-empty v-if="!filteredGroups.length" :image-size="60" :description="bt('iconNoMatch')" />
        </el-scrollbar>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { CircleClose, Picture, Search } from '@element-plus/icons-vue';
import ActivityIconGlyph from './ActivityIconGlyph.vue';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { activityIconText } from './activityIconText';
import { ACTIVITY_ICON_GROUPS, findActivityIcon } from './activityIcons';

const { bt } = useBoxhillI18n();

const props = defineProps<{
  modelValue?: string | null;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | undefined): void;
}>();

const visible = ref(false);
const keyword = ref('');
const searchInputRef = ref();
const scrollbarRef = ref();

const current = computed(() => findActivityIcon(props.modelValue));
const isUnknown = computed(() => !!props.modelValue?.trim() && !current.value);

const filteredGroups = computed(() => {
  const terms = keyword.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return ACTIVITY_ICON_GROUPS;
  return ACTIVITY_ICON_GROUPS.map(group => {
    const groupText = `${group.zh} ${group.en}`.toLowerCase();
    const icons = group.icons.filter(icon => {
      const text = `${icon.zh} ${icon.en} ${icon.keywords} ${icon.value} ${groupText}`.toLowerCase();
      return terms.every(term => text.includes(term));
    });
    return { ...group, icons };
  }).filter(group => group.icons.length);
});

const openPanel = () => {
  keyword.value = '';
  visible.value = true;
};

const selectIcon = (value: string) => {
  // When the stored value is an older alias of this icon (e.g. "fa fa-automobile"), keep it unchanged.
  if (current.value?.value !== value) {
    emit('update:modelValue', value);
  }
  visible.value = false;
};

const clearIcon = () => {
  emit('update:modelValue', undefined);
  visible.value = false;
};

const handleOpened = async () => {
  await nextTick();
  searchInputRef.value?.focus?.();
  const selected = current.value?.value;
  if (!selected) {
    scrollbarRef.value?.setScrollTop(0);
    return;
  }
  const wrap: HTMLElement | undefined = scrollbarRef.value?.wrapRef;
  const tile = wrap?.querySelector<HTMLElement>(`[data-value="${selected}"]`);
  if (wrap && tile) {
    scrollbarRef.value.setScrollTop(Math.max(tile.offsetTop - 60, 0));
  }
};
</script>

<style lang="scss" scoped>
.activity-icon-select {
  width: 100%;
}

.activity-icon-trigger {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 40px;
  padding: 4px 10px;
  border: 1px solid var(--el-border-color);
  border-radius: var(--el-border-radius-base);
  background: var(--el-fill-color-blank);
  cursor: pointer;
  transition: border-color 0.2s ease;

  &:hover,
  &.is-open {
    border-color: var(--el-color-primary);
  }

  &.is-invalid {
    border-color: var(--el-color-warning);
  }
}

.activity-icon-trigger__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--el-color-primary) 10%, var(--el-bg-color));
  color: var(--el-color-primary);
  font-size: 15px;
  flex-shrink: 0;
}

.activity-icon-trigger__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
  line-height: 1.25;
}

.activity-icon-trigger__label {
  color: var(--el-text-color-primary);
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.activity-icon-trigger__sub,
.activity-icon-trigger__placeholder {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.activity-icon-trigger__placeholder {
  font-size: 13px;
  color: var(--el-text-color-placeholder);
}

.activity-icon-trigger__clear {
  color: var(--el-text-color-placeholder);
  flex-shrink: 0;
}

.activity-icon-trigger__choose {
  flex-shrink: 0;
  padding: 2px 10px;
  border-radius: var(--el-border-radius-base);
  background: color-mix(in srgb, var(--el-color-primary) 10%, var(--el-bg-color));
  color: var(--el-color-primary);
  font-size: 12px;
  line-height: 22px;
  white-space: nowrap;
}

.activity-icon-trigger:hover .activity-icon-trigger__choose {
  background: var(--el-color-primary);
  color: var(--el-color-white);
}

.activity-icon-trigger__clear:hover {
  color: var(--el-color-danger);
}

.activity-icon-warning {
  margin-top: 4px;
  color: var(--el-color-warning);
  font-size: 12px;
  line-height: 1.4;
}

.activity-icon-panel {
  display: flex;
  flex-direction: column;
  /* dialog is at most 80vh tall: leave room for its header and padding */
  height: calc(80vh - 110px);
  min-height: 260px;
}

.activity-icon-panel__search {
  flex-shrink: 0;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.activity-icon-panel__scroll {
  flex: 1;
  min-height: 0;
  margin-top: 4px;
}

.activity-icon-group__title {
  padding: 8px 2px 6px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
  font-weight: 600;
}

.activity-icon-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 6px;
  padding: 0 2px 6px;
}

.activity-icon-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-width: 0;
  padding: 8px 4px 6px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-blank);
  color: var(--el-text-color-regular);
  cursor: pointer;
  font: inherit;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    border-color: var(--el-color-primary);
    color: var(--el-color-primary);
  }

  &.is-active {
    border-color: var(--el-color-primary);
    background: color-mix(in srgb, var(--el-color-primary) 10%, var(--el-bg-color));
    color: var(--el-color-primary);
    box-shadow: inset 0 0 0 1px var(--el-color-primary);
  }
}

.activity-icon-tile__glyph {
  margin-bottom: 2px;
  font-size: 20px;
}

.activity-icon-tile__zh,
.activity-icon-tile__en {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1.3;
}

.activity-icon-tile__zh {
  font-size: 12px;
}

.activity-icon-tile__en {
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

.activity-icon-tile.is-active .activity-icon-tile__en {
  color: inherit;
}
</style>

<style lang="scss">
.el-dialog.activity-icon-dialog {
  max-height: 80vh;
  margin-top: 0;
  margin-bottom: 0;
}
</style>
