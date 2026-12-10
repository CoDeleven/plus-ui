<template>
  <div class="wb" :class="{ 'wb--detail': isDetail }">
    <header class="wb-bar">
      <button v-if="isDetail" type="button" class="wb-icon-btn" :aria-label="bt('mwBack')" @click="goBack">
        <el-icon :size="22"><ArrowLeft /></el-icon>
      </button>
      <img v-else :src="appLogo" class="wb-logo" alt="" />
      <h1 class="wb-title">{{ title }}</h1>
      <button
        type="button"
        class="wb-lang"
        :aria-label="bt('mwSwitchLanguageLabel')"
        data-testid="wb-lang"
        @click="toggleLanguage"
      >
        {{ bt('mwSwitchLanguage') }}
      </button>
      <button
        type="button"
        class="wb-icon-btn"
        :aria-label="isDark ? bt('mwLightMode') : bt('mwDarkMode')"
        data-testid="wb-theme"
        @click="isDark = !isDark"
      >
        <el-icon :size="20">
          <Sunny v-if="isDark" />
          <Moon v-else />
        </el-icon>
      </button>
      <el-dropdown trigger="click" placement="bottom-end" @command="onCommand">
        <button type="button" class="wb-icon-btn" :aria-label="bt('mwMore')" data-testid="wb-more">
          <el-icon :size="20"><MoreFilled /></el-icon>
        </button>
        <template #dropdown>
          <el-dropdown-menu class="wb-menu">
            <el-dropdown-item command="desktop" :icon="Monitor" data-testid="wb-desktop">
              {{ bt('mwDesktopVersion') }}
            </el-dropdown-item>
            <el-dropdown-item command="logout" :icon="SwitchButton" divided>{{ bt('mwSignOut') }}</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </header>

    <main class="wb-main">
      <router-view v-slot="{ Component, route: viewRoute }">
        <keep-alive :include="['WorkbenchOrders', 'WorkbenchMessages', 'WorkbenchReviews', 'WorkbenchDepartures']">
          <component :is="Component" :key="viewRoute.meta.detail ? viewRoute.fullPath : viewRoute.name" />
        </keep-alive>
      </router-view>
    </main>

    <nav class="wb-tabs" :aria-label="bt('mwTitle')">
      <router-link
        v-for="tab in tabs"
        :key="tab.name"
        :to="{ name: tab.name }"
        class="wb-tab"
        :class="{ active: activeTab === tab.name }"
        :data-testid="`wb-tab-${tab.name}`"
      >
        <el-icon :size="22"><component :is="tab.icon" /></el-icon>
        <span>{{ bt(tab.label) }}</span>
      </router-link>
    </nav>
  </div>
</template>

<script setup name="WorkbenchShell" lang="ts">
import type { Component } from 'vue';
import {
  ArrowLeft,
  Calendar,
  ChatLineRound,
  House,
  Monitor,
  Moon,
  MoreFilled,
  Star,
  Sunny,
  SwitchButton,
  Tickets
} from '@element-plus/icons-vue';
import { useDark } from '@vueuse/core';
import { ElMessageBox } from 'element-plus';
import { computed, watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import appLogo from '@/assets/logo/logo.png';
import { useAppStore } from '@/store/modules/app';
import { useUserStore } from '@/store/modules/user';
import { useBoxhillI18n } from '@/views/boxhilltravel_manager/useBoxhillI18n';
import { canDo } from './useWorkbench';
import { browserStorage, writeWorkbenchMode } from './workbenchMode';

const { bt } = useBoxhillI18n();
const { locale } = useI18n();
const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const userStore = useUserStore();

// Same switch as the desktop layout settings, so both screens stay in the same theme
const isDark = useDark({ storageKey: 'useDarkKey', valueDark: 'dark', valueLight: 'light' });

interface Tab {
  name: string;
  label: string;
  icon: Component;
  show: boolean;
}

/** Sections this user may open (the same list permissions as the desktop pages). */
const tabs = computed<Tab[]>(() =>
  [
    { name: 'WorkbenchHome', label: 'mwTabToday', icon: House, show: true },
    { name: 'WorkbenchOrders', label: 'mwTabOrders', icon: Tickets, show: canDo('orders') },
    { name: 'WorkbenchMessages', label: 'mwTabMessages', icon: ChatLineRound, show: canDo('messages') },
    { name: 'WorkbenchReviews', label: 'mwTabReviews', icon: Star, show: canDo('reviews') },
    { name: 'WorkbenchDepartures', label: 'mwTabDepartures', icon: Calendar, show: canDo('departures') }
  ].filter(tab => tab.show)
);

const activeTab = computed(() => (route.meta.tab as string) || (route.name as string));
const isDetail = computed(() => Boolean(route.meta.detail));
const title = computed(() => bt(String(route.meta.label || 'mwTitle')));

watchEffect(() => {
  document.title = `${title.value} - ${import.meta.env.VITE_APP_TITLE}`;
});

const goBack = () => {
  if (window.history.state?.back) router.back();
  else router.push({ name: String(route.meta.tab || 'WorkbenchHome') });
};

const toggleLanguage = () => {
  const next = appStore.language === 'zh_CN' ? 'en_US' : 'zh_CN';
  locale.value = next;
  appStore.changeLanguage(next);
};

const onCommand = async (command: string) => {
  if (command === 'desktop') {
    writeWorkbenchMode('desktop', browserStorage());
    await router.push('/index');
    return;
  }
  if (command === 'logout') {
    await ElMessageBox.confirm(bt('mwSignOutConfirm'), bt('mwSignOut'), {
      confirmButtonText: bt('mwSignOut'),
      cancelButtonText: bt('cancel'),
      type: 'warning'
    });
    await userStore.logout();
    await router.replace({ path: '/login', query: { redirect: '/m' } });
  }
};
</script>

<style lang="scss">
/* Message boxes opened from the workbench fit a phone screen. */
.el-message-box {
  max-width: calc(100vw - 32px);
}
</style>

<style lang="scss" scoped>
.wb {
  --wb-bar-h: 56px;
  --wb-tabs-h: 60px;
  --wb-bg: var(--el-bg-color-page);
  --wb-card: var(--el-bg-color);
  --wb-line: var(--el-border-color-lighter);
  --wb-text: var(--el-text-color-primary);
  --wb-muted: var(--el-text-color-secondary);
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--wb-bg);
  color: var(--wb-text);
  font-size: 15px;
  -webkit-tap-highlight-color: transparent;
}

.wb-bar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 4px;
  height: calc(var(--wb-bar-h) + env(safe-area-inset-top));
  padding: env(safe-area-inset-top) max(8px, env(safe-area-inset-right), calc((100% - 736px) / 2)) 0
    max(12px, env(safe-area-inset-left), calc((100% - 736px) / 2));
  background: var(--wb-card);
  border-bottom: 1px solid var(--wb-line);
}

.wb-logo {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  margin-right: 6px;
}

.wb-title {
  flex: 1;
  min-width: 0;
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.wb-icon-btn,
.wb-lang {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  height: 44px;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--wb-text);
  cursor: pointer;

  &:active {
    background: var(--el-fill-color);
  }
}

.wb-lang {
  padding: 0 10px;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-color-primary);
}

.wb-main {
  padding: 12px max(16px, env(safe-area-inset-right)) calc(var(--wb-tabs-h) + env(safe-area-inset-bottom) + 20px)
    max(16px, env(safe-area-inset-left));
  max-width: 720px;
  margin: 0 auto;
}

.wb-tabs {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  height: calc(var(--wb-tabs-h) + env(safe-area-inset-bottom));
  padding: 0 max(env(safe-area-inset-right), calc((100% - 720px) / 2)) env(safe-area-inset-bottom)
    max(env(safe-area-inset-left), calc((100% - 720px) / 2));
  background: var(--wb-card);
  border-top: 1px solid var(--wb-line);
}

.wb-tab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  font-size: 11px;
  color: var(--wb-muted);
  text-decoration: none;

  span {
    max-width: 100%;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &.active {
    color: var(--el-color-primary);
    font-weight: 600;
  }
}
</style>
