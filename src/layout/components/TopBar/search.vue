<template>
  <div class="layout-search-dialog">
    <el-dialog
      v-model="state.isShowSearch"
      width="680px"
      top="9vh"
      destroy-on-close
      append-to-body
      :show-close="false"
      :close-on-click-modal="true"
      :close-on-press-escape="true"
      class="find-anything-dialog"
      @close="handleClose"
      @opened="onDialogOpened"
    >
      <el-input
        ref="searchInputRef"
        v-model="state.menuQuery"
        size="large"
        clearable
        :placeholder="$t('layout.findPlaceholder')"
        data-testid="find-input"
        @input="querySearch"
        @keydown="handleSearchKeydown"
      >
        <template #prefix>
          <svg-icon class-name="search-icon" icon-class="search" />
        </template>
        <template #suffix>
          <el-icon v-if="recordsLoading" class="is-loading find-loading"><Loading /></el-icon>
        </template>
      </el-input>

      <el-scrollbar wrap-class="layout-search-scrollbar">
        <div class="result-wrap" data-testid="find-results">
          <template v-for="group in groups" :key="group.key">
            <div class="result-group-title">{{ group.title }}</div>
            <div
              v-for="item in group.items"
              :key="item.key"
              class="search-item"
              :class="{ 'is-active': item.index === state.activeIndex }"
              :data-testid="'find-item-' + group.key"
              @mouseenter="state.activeIndex = item.index"
              @click="handleSelect(item)"
            >
              <div class="search-item__icon">
                <svg-icon :icon-class="item.icon || 'guide'" class-name="menu-icon" />
              </div>
              <div class="search-item__info">
                <div class="menu-title" v-html="highlightText(item.title)"></div>
                <div v-if="item.sub" class="menu-path" v-html="highlightText(item.sub)"></div>
              </div>
              <span v-if="item.badge" class="search-item__badge">{{ item.badge }}</span>
              <svg-icon v-show="item.index === state.activeIndex" icon-class="enter" class-name="search-enter" />
            </div>
          </template>

          <div v-if="showTypeMore" class="find-hint">{{ $t('layout.findTypeMore') }}</div>
          <div v-else-if="recordsLoading && flatItems.length === 0" class="empty-state">
            <p class="empty-text">{{ $t('layout.findSearching') }}</p>
          </div>
          <div v-else-if="state.menuQuery && flatItems.length === 0" class="empty-state" data-testid="find-empty">
            <el-icon class="empty-icon"><Search /></el-icon>
            <p class="empty-text">{{ $t('layout.findNothing', { query: state.menuQuery }) }}</p>
            <p class="empty-tip">{{ $t('layout.findNothingTip') }}</p>
            <p class="empty-tip">{{ $t('layout.findOrderNameNote') }}</p>
          </div>
        </div>
      </el-scrollbar>

      <div class="search-footer">
        <span class="shortcut-item">
          <kbd>↑</kbd>
          <kbd>↓</kbd>
          {{ $t('layout.switch') }}
        </span>
        <span class="shortcut-item">
          <kbd>↵</kbd>
          {{ $t('layout.select') }}
        </span>
        <span class="shortcut-item">
          <kbd>Esc</kbd>
          {{ $t('layout.close') }}
        </span>
        <span class="shortcut-item shortcut-open">
          <kbd>{{ shortcutLabel }}</kbd>
          {{ $t('layout.findAnything') }}
        </span>
      </div>
    </el-dialog>
  </div>
</template>

<script setup lang="ts" name="layoutBreadcrumbSearch">
import type { RouteRecordRaw } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { Loading, Search } from '@element-plus/icons-vue';
import { usePermissionStore } from '@/store/modules/permission';
import { translateRouteTitle } from '@/utils/i18n';
import { getNormalPath } from '@/utils/ruoyi';
import { isHttp } from '@/utils/validate';
import { useRecordSearch, type FoundRecord } from './recordSearch';

type SearchMenuItem = {
  path: string;
  icon: string;
  title: string[];
  fullTitle: string;
  query?: string;
};

/** One row in the result list: a page, or a record found by useRecordSearch */
type ResultItem = {
  key: string;
  index: number;
  icon: string;
  title: string;
  sub?: string;
  badge?: string;
  menu?: SearchMenuItem;
  record?: FoundRecord;
};

/** Pages shown above the records once something is typed */
const MAX_PAGES = 5;

type SearchState = {
  isShowSearch: boolean;
  menuQuery: string;
  menuList: SearchMenuItem[];
  options: SearchMenuItem[];
  activeIndex: number;
};

const router = useRouter();
const permissionStore = usePermissionStore();
const searchInputRef = ref<any>();
const { t } = useI18n();
const { results: foundRecords, loading: recordsLoading, search: searchRecords, clear: clearRecords } = useRecordSearch();
const shortcutLabel = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘K' : 'Ctrl K';

const routes = computed(() => permissionStore.defaultRoutes);

const state = reactive<SearchState>({
  isShowSearch: false,
  menuQuery: '',
  menuList: [],
  options: [],
  activeIndex: -1
});

const buildSearchPool = () => {
  state.menuList = generateRoutes(routes.value as RouteRecordRaw[]);
  if (!state.menuQuery) {
    state.options = state.menuList;
  }
};

const openSearch = () => {
  state.menuQuery = '';
  state.activeIndex = -1;
  buildSearchPool();
  state.isShowSearch = true;
};

const onDialogOpened = () => {
  nextTick(() => {
    searchInputRef.value?.focus?.();
  });
};

const handleClose = () => {
  searchInputRef.value?.blur?.();
  clearRecords();
  state.menuQuery = '';
  state.activeIndex = -1;
  state.options = state.menuList;
  state.isShowSearch = false;
};

const generateRoutes = (routeList: RouteRecordRaw[], basePath = '', prefixTitle: string[] = []): SearchMenuItem[] => {
  let result: SearchMenuItem[] = [];
  routeList.forEach(route => {
    if (route.hidden) {
      return;
    }

    const currentPath = route.path?.startsWith('/') ? route.path : `/${route.path ?? ''}`;
    const data: SearchMenuItem = {
      // An absolute child path (regrouped menus) is used as it is
      path: isHttp(route.path || '') ? String(route.path || '') : route.path?.startsWith('/') && basePath ? route.path : getNormalPath(basePath + currentPath),
      icon: String(route.meta?.icon || ''),
      title: [...prefixTitle],
      fullTitle: ''
    };

    if (route.meta?.title) {
      data.title = [...data.title, translateRouteTitle(String(route.meta.title))];
      data.fullTitle = data.title.join(' / ');
      if (route.redirect !== 'noRedirect') {
        result.push(data);
      }
    }

    if (route.query) {
      data.query = String(route.query);
    }

    if (route.children?.length) {
      result = [...result, ...generateRoutes(route.children, data.path, data.title)];
    }
  });
  return result;
};

const querySearch = (query: string) => {
  state.activeIndex = -1;
  searchRecords(query);
  if (!query) {
    state.options = state.menuList;
    return;
  }

  const keyword = query.trim().toLowerCase();
  state.options = state.menuList.filter(item => {
    return item.fullTitle.toLowerCase().includes(keyword) || item.path.toLowerCase().includes(keyword);
  });
};

const showTypeMore = computed(() => {
  const q = state.menuQuery.trim();
  return q.length > 0 && q.length < 2 && state.options.length === 0;
});

/** Result groups in display order: records first once found (that is what people search for), then pages */
const groups = computed(() => {
  let index = 0;
  const result: { key: string; title: string; items: ResultItem[] }[] = [];
  const recordGroups: { key: FoundRecord['kind']; title: string }[] = [
    { key: 'order', title: t('layout.findOrders') },
    { key: 'tour', title: t('layout.findTours') },
    { key: 'customer', title: t('layout.findCustomers') },
    { key: 'message', title: t('layout.findMessages') }
  ];
  for (const g of recordGroups) {
    const found = foundRecords.value.filter(r => r.kind === g.key);
    if (!found.length) continue;
    result.push({
      key: g.key,
      title: g.title,
      items: found.map(r => ({ key: g.key + r.id, index: index++, icon: r.icon, title: r.title, sub: r.sub, badge: r.badge, record: r }))
    });
  }
  const pages = state.menuQuery.trim() ? state.options.slice(0, MAX_PAGES) : state.options;
  if (pages.length) {
    result.push({
      key: 'page',
      title: t('layout.findPages'),
      items: pages.map(m => ({ key: 'page' + m.path + m.fullTitle, index: index++, icon: m.icon, title: m.fullTitle, sub: m.path, menu: m }))
    });
  }
  return result;
});

const flatItems = computed(() => groups.value.flatMap(g => g.items));

watch(
  () => foundRecords.value,
  () => {
    if (state.activeIndex >= flatItems.value.length) state.activeIndex = -1;
  }
);

const navigateResult = (direction: 'up' | 'down') => {
  const count = flatItems.value.length;
  if (!count) {
    return;
  }

  if (direction === 'up') {
    state.activeIndex = state.activeIndex <= 0 ? count - 1 : state.activeIndex - 1;
    return;
  }

  state.activeIndex = state.activeIndex >= count - 1 ? 0 : state.activeIndex + 1;
};

const handleSearchKeydown = (event: KeyboardEvent) => {
  if (event.key === 'ArrowUp') {
    event.preventDefault();
    navigateResult('up');
    return;
  }
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    navigateResult('down');
    return;
  }
  if (event.key === 'Enter') {
    event.preventDefault();
    selectActiveResult();
  }
};

const selectActiveResult = () => {
  const items = flatItems.value;
  if (items.length === 0) {
    return;
  }

  const current = state.activeIndex >= 0 ? items[state.activeIndex] : items[0];
  if (current) handleSelect(current);
};

const handleSelect = async (result: ResultItem) => {
  if (result.record) {
    handleClose();
    result.record.open();
    return;
  }
  if (result.menu) await openMenu(result.menu);
};

const openMenu = async (item: SearchMenuItem) => {
  if (isHttp(item.path)) {
    const startIndex = item.path.indexOf('http');
    window.open(item.path.substring(startIndex), '_blank');
  } else if (item.query) {
    try {
      await router.push({ path: item.path, query: JSON.parse(item.query) });
    } catch {
      await router.push(item.path);
    }
  } else {
    await router.push(item.path);
  }

  handleClose();
};

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string);

/** Record text comes from the website (customer names, messages): escape it before marking the match */
const highlightText = (text: string) => {
  const safe = escapeHtml(text || '');
  const query = state.menuQuery.trim();
  if (!safe || !query) {
    return safe;
  }

  const reg = new RegExp(`(${escapeRegExp(escapeHtml(query))})`, 'gi');
  return safe.replace(reg, '<span class="highlight">$1</span>');
};

const escapeRegExp = (value: string) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

watch(
  routes,
  () => {
    buildSearchPool();
  },
  { deep: true, immediate: true }
);

defineExpose({
  openSearch
});
</script>

<style lang="scss" scoped>

.result-count {
  padding: 10px 6px 0;
  font-size: 12px;
  color: var(--app-text-muted);

  strong {
    color: #ef4444;
    font-weight: 600;
  }
}

.result-wrap {
  min-height: 120px;
  max-height: min(460px, 60vh);
  margin: 8px 0 0;
}

.search-item {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 56px;
  margin-bottom: 6px;
  padding: 10px 12px;
  border-radius: var(--app-radius-base);
  cursor: pointer;
  transition:
    background-color 0.18s ease,
    transform 0.18s ease,
    color 0.18s ease;

  &:hover {
    transform: translateY(-1px);
    background: rgba(64, 158, 255, 0.08);
  }

  &.is-active {
    transform: none;
    background: var(--el-color-primary);
    color: #fff;
  }
}

.result-group-title {
  padding: 10px 6px 6px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--app-text-muted);
}

.search-item__badge {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 12px;
  color: var(--el-text-color-regular);
  background: var(--app-elevated-soft-bg, var(--el-fill-color-light));
}

.search-item.is-active .search-item__badge {
  color: #fff;
  background: rgba(255, 255, 255, 0.2);
}

.find-hint {
  padding: 24px 6px;
  font-size: 13px;
  text-align: center;
  color: var(--app-text-muted);
}

.find-loading {
  color: var(--app-text-muted);
}

.shortcut-open {
  margin-left: auto;
}

.search-item__icon {
  width: 28px;
  display: inline-flex;
  justify-content: center;
  flex-shrink: 0;

  .menu-icon {
    width: 18px;
    height: 18px;
  }
}

.search-item__info {
  flex: 1;
  min-width: 0;
}

.menu-title,
.menu-path {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.menu-title {
  font-size: 14px;
  font-weight: 600;
  color: inherit;
}

.menu-path {
  margin-top: 4px;
  font-size: 12px;
  color: var(--app-text-muted);
}

.search-item.is-active .menu-path {
  color: rgba(255, 255, 255, 0.8);
}

.search-enter {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.empty-state {
  padding: 28px 12px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--app-text-muted);
}

.empty-icon {
  font-size: 40px;
  margin-bottom: 14px;
  color: var(--app-text-muted);
}

.empty-text {
  margin: 0 0 6px;
  font-size: 14px;

  strong {
    color: var(--app-text-title);
  }
}

.empty-tip {
  margin: 0;
  font-size: 12px;
}

.search-footer {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 14px 18px 16px;
  border-top: 1px solid var(--app-surface-border);
  color: var(--app-text-muted);
  font-size: 12px;
}

.shortcut-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 5px;
  border: 1px solid var(--app-surface-border);
  border-radius: 6px;
  background: var(--app-elevated-soft-bg);
  color: var(--app-text-title);
  font-size: 11px;
  line-height: 1;
  box-shadow: inset 0 -1px 0 var(--app-surface-border);
}
</style>

<style lang="scss">
/* The dialog is moved to <body>, so its own look cannot be scoped to this component */
.el-dialog.find-anything-dialog {
  max-width: 94vw;
  padding: 0;
  overflow: hidden;
  border-radius: 18px;

  .el-dialog__header {
    display: none;
  }

  .el-dialog__body {
    padding: 18px 18px 0;
  }

  .el-input__wrapper {
    min-height: 52px;
    border-radius: var(--app-radius-base);
  }

  .highlight {
    color: var(--el-color-danger);
    font-weight: 600;
  }

  .is-active .highlight {
    color: #fff;
    text-decoration: underline;
  }
}
</style>
