<template>
  <div class="wb-page">
    <div class="wb-chips" role="tablist">
      <button
        v-for="item in TABS"
        :key="item"
        type="button"
        role="tab"
        class="wb-chip"
        :class="{ active: tab === item }"
        :aria-selected="tab === item"
        :data-testid="`wb-message-tab-${item}`"
        @click="router.replace({ query: { tab: item } })"
      >
        {{ item === 'unread' ? bt('homeUnread') : bt('mwTabAll') }}
      </button>
    </div>

    <div v-if="error" class="wb-error">
      <span>{{ bt('homeLoadFailed') }}</span>
      <el-button @click="reload">{{ bt('mwRetry') }}</el-button>
    </div>
    <template v-else>
      <el-skeleton v-if="loading && !rows.length" animated :rows="6" />
      <p v-else-if="!rows.length" class="wb-empty">{{ bt('mwNothingHere') }}</p>
      <ul v-else class="wb-list">
        <li v-for="item in rows" :key="item.id">
          <component
            :is="canOpen ? 'button' : 'div'"
            type="button"
            class="wb-card"
            :data-testid="`wb-message-${item.id}`"
            @click="open(item)"
          >
            <div class="wb-card-top">
              <p class="wb-card-title">
                <span v-if="item.readStatus === ENQUIRY_UNREAD" class="wb-dot" :aria-label="bt('homeUnread')" />
                {{ enquirySender(item) }}
              </p>
              <span class="wb-muted wb-time">{{ relativeTime(item.createTime) }}</span>
            </div>
            <p v-if="item.enquiryType" class="wb-card-sub">{{ enquiryTypeLabel(item.enquiryType) }}</p>
            <p class="wb-card-sub wb-clamp">{{ messagePreview(item.message) || '-' }}</p>
          </component>
        </li>
      </ul>
      <el-button v-if="rows.length < total" class="wb-more" size="large" :loading="loading" @click="loadMore">
        {{ bt('mwLoadMore') }}
      </el-button>
    </template>
  </div>
</template>

<script setup name="WorkbenchMessages" lang="ts">
import { onActivated, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { CustomerContactUsVO } from '@/api/boxhilltravel_manager/contact_us/types';
import { listCustomerContactUs } from '@/api/boxhilltravel_manager/contact_us';
import { ENQUIRY_UNREAD, enquirySender, messagePreview } from '@/views/dashboard/homeData';
import { canDo, useWorkbench } from './useWorkbench';

const TABS = ['unread', 'all'] as const;
type Tab = (typeof TABS)[number];
const PAGE_SIZE = 20;

const { bt, relativeTime, enquiryTypeLabel } = useWorkbench();
const route = useRoute();
const router = useRouter();
const canOpen = canDo('messageDetail');

const tab = ref<Tab>('unread');
const rows = ref<CustomerContactUsVO[]>([]);
const total = ref(0);
const pageNum = ref(1);
const loading = ref(false);
const error = ref(false);

const loadPage = async (append: boolean) => {
  if (!canDo('messages')) return;
  loading.value = true;
  error.value = false;
  try {
    const res = await listCustomerContactUs({
      pageNum: pageNum.value,
      pageSize: PAGE_SIZE,
      readStatus: tab.value === 'unread' ? ENQUIRY_UNREAD : undefined
    });
    const pageRows = res.data?.rows ?? [];
    rows.value = append ? [...rows.value, ...pageRows] : pageRows;
    total.value = Number(res.data?.total ?? 0);
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
};

const reload = () => {
  pageNum.value = 1;
  return loadPage(false);
};

const loadMore = () => {
  pageNum.value += 1;
  return loadPage(true);
};

const open = (item: CustomerContactUsVO) => {
  if (canOpen) router.push({ name: 'WorkbenchMessageDetail', params: { id: String(item.id) } });
};

watch(
  () => route.query.tab,
  value => {
    if (route.name !== 'WorkbenchMessages') return;
    const next: Tab = value === 'all' ? 'all' : 'unread';
    const changed = next !== tab.value;
    tab.value = next;
    if (changed || !rows.value.length) {
      rows.value = [];
      reload();
    }
  },
  { immediate: true }
);

let firstActivation = true;
onActivated(() => {
  if (firstActivation) {
    firstActivation = false;
    return;
  }
  if (!loading.value) reload();
});
</script>

<style lang="scss" scoped>
@use './workbench.scss';

.wb-dot {
  display: inline-block;
  width: 9px;
  height: 9px;
  margin-right: 6px;
  border-radius: 50%;
  background: var(--el-color-primary);
  vertical-align: middle;
}

.wb-time {
  flex: none;
  font-size: 12px;
}

.wb-clamp {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
