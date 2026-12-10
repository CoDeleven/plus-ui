<template>
  <div class="wb-page">
    <form class="wb-search" role="search" @submit.prevent="runSearch">
      <el-input
        v-model="keyword"
        :placeholder="bt('mwSearchOrders')"
        clearable
        enterkeyhint="search"
        :prefix-icon="Search"
        data-testid="wb-order-search"
        @clear="runSearch"
      />
    </form>

    <div v-if="!searching" class="wb-chips" role="tablist">
      <button
        v-for="item in ORDER_TABS"
        :key="item"
        type="button"
        role="tab"
        class="wb-chip"
        :class="{ active: tab === item }"
        :aria-selected="tab === item"
        :data-testid="`wb-order-tab-${item}`"
        @click="selectTab(item)"
      >
        {{ tabLabel(item) }}
      </button>
    </div>
    <p v-else class="wb-note wb-search-note">
      {{ bt('mwSearch') }}: “{{ activeKeyword }}”
      <el-button link type="primary" @click="clearSearch">{{ bt('mwClearSearch') }}</el-button>
    </p>

    <div v-if="error" class="wb-error">
      <span>{{ bt('homeLoadFailed') }}</span>
      <el-button @click="reload">{{ bt('mwRetry') }}</el-button>
    </div>
    <template v-else>
      <el-skeleton v-if="loading && !rows.length" animated :rows="6" />
      <p v-else-if="!rows.length" class="wb-empty">{{ bt('mwNothingHere') }}</p>
      <ul v-else class="wb-list">
        <li v-for="order in rows" :key="order.id">
          <button type="button" class="wb-card" :data-testid="`wb-order-${order.orderNo}`" @click="open(order)">
            <div class="wb-card-top">
              <p class="wb-card-title">{{ order.tourName || '-' }}</p>
              <el-tag :type="orderStatusType(order.status)" size="small" class="wb-tag">
                {{ orderStatusLabel(order.status) }}
              </el-tag>
            </div>
            <p class="wb-card-sub">
              {{ orderCustomer(order) }} · {{ bt('mwTravellersCount', { n: order.travelerCount ?? 0 }) }}
            </p>
            <div class="wb-card-foot">
              <span>
                <template v-if="order.departureDate">
                  {{ bt('departure') }} {{ shortDate(order.departureDate) }} ·
                </template>
                {{ order.orderNo }}
              </span>
              <strong class="wb-amount">{{ formatMoney(order.totalAmount, order.currency) }}</strong>
            </div>
          </button>
        </li>
      </ul>
      <el-button v-if="hasMore" class="wb-more" size="large" :loading="loading" @click="loadMore">
        {{ bt('mwLoadMore') }}
      </el-button>
      <p v-if="note" class="wb-note">{{ note }}</p>
    </template>
  </div>
</template>

<script setup name="WorkbenchOrders" lang="ts">
import { Search } from '@element-plus/icons-vue';
import { computed, onActivated, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { OrderVO } from '@/api/boxhilltravel_manager/order/types';
import { listOrder } from '@/api/boxhilltravel_manager/order';
import { backFromTrip, isAbandonedCheckout } from '@/views/boxhilltravel_manager/order/orderView';
import {
  DEPARTING_SCAN_LIMIT,
  departingSoon,
  ORDER_STATUS_CONFIRMED,
  ORDER_STATUS_PAID
} from '@/views/dashboard/homeData';
import type { OrderTab } from './workbenchData';
import { canDo, useWorkbench } from './useWorkbench';
import { isOrderTab, mergeOrderResults, ORDER_TAB_STATUS, ORDER_TABS, orderCustomer } from './workbenchData';

const PAGE_SIZE = 20;
const SEARCH_LIMIT = 50;

const { bt, orderStatusLabel, orderStatusType, formatMoney, shortDate } = useWorkbench();
const route = useRoute();
const router = useRouter();

const tab = ref<OrderTab>('paid');
const keyword = ref('');
const activeKeyword = ref('');
const searching = computed(() => Boolean(activeKeyword.value));
const rows = ref<OrderVO[]>([]);
const total = ref(0);
const pageNum = ref(1);
const loading = ref(false);
const error = ref(false);
const note = ref('');
/** Raw rows read from the API for the current paged tab (the "All" tab hides some of them). */
const fetched = ref(0);
const isPagedTab = computed(() => tab.value !== 'departing' && tab.value !== 'toMark');
const hasMore = computed(() => !searching.value && isPagedTab.value && fetched.value < total.value);

const tabLabel = (item: OrderTab) => {
  if (item === 'departing') return bt('mwTabDeparting');
  if (item === 'toMark') return bt('mwTabToMark');
  if (item === 'all') return bt('mwTabAll');
  return orderStatusLabel(ORDER_TAB_STATUS[item]);
};

/** Paid + confirmed orders (latest 100 of each, like the home page) for the computed tabs. */
const loadTravelling = async () => {
  const pages = await Promise.all(
    [ORDER_STATUS_PAID, ORDER_STATUS_CONFIRMED].map(status =>
      listOrder({ pageNum: 1, pageSize: DEPARTING_SCAN_LIMIT, status })
    )
  );
  const all = pages.flatMap(page => page.data?.rows ?? []);
  const partial = pages.some(page => Number(page.data?.total ?? 0) > (page.data?.rows?.length ?? 0));
  return { all, partial };
};

const loadPage = async (append: boolean) => {
  if (!canDo('orders')) return;
  loading.value = true;
  error.value = false;
  note.value = '';
  try {
    if (searching.value) {
      // One box for both: look up the order number and the customer, then merge
      const [byNo, byCustomer] = await Promise.all([
        listOrder({ pageNum: 1, pageSize: SEARCH_LIMIT, orderNo: activeKeyword.value }),
        listOrder({ pageNum: 1, pageSize: SEARCH_LIMIT, customerKeyword: activeKeyword.value })
      ]);
      rows.value = mergeOrderResults(byNo.data?.rows ?? [], byCustomer.data?.rows ?? []);
      if (Number(byNo.data?.total ?? 0) > SEARCH_LIMIT || Number(byCustomer.data?.total ?? 0) > SEARCH_LIMIT)
        note.value = bt('mwSearchLimited', { n: SEARCH_LIMIT });
      total.value = rows.value.length;
      return;
    }
    if (tab.value === 'departing' || tab.value === 'toMark') {
      const { all, partial } = await loadTravelling();
      const today = new Date();
      rows.value = tab.value === 'departing' ? departingSoon(all, today) : backFromTrip(all, today);
      total.value = rows.value.length;
      if (partial) note.value = bt('mwScanPartial', { n: DEPARTING_SCAN_LIMIT });
      return;
    }
    const res = await listOrder({ pageNum: pageNum.value, pageSize: PAGE_SIZE, status: ORDER_TAB_STATUS[tab.value] });
    const raw = res.data?.rows ?? [];
    // "All" leaves out unpaid checkouts the system cancelled (as on the desktop list)
    const pageRows = tab.value === 'all' ? raw.filter(order => !isAbandonedCheckout(order)) : raw;
    rows.value = append ? [...rows.value, ...pageRows] : pageRows;
    fetched.value = (append ? fetched.value : 0) + raw.length;
    total.value = Number(res.data?.total ?? 0);
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
};

const reload = () => {
  pageNum.value = 1;
  fetched.value = 0;
  rows.value = [];
  return loadPage(false);
};

const loadMore = () => {
  pageNum.value += 1;
  return loadPage(true);
};

const selectTab = (item: OrderTab) => {
  if (item === tab.value && rows.value.length) return;
  router.replace({ query: { ...route.query, tab: item } });
};

const runSearch = () => {
  activeKeyword.value = keyword.value.trim();
  reload();
};

const clearSearch = () => {
  keyword.value = '';
  runSearch();
};

const open = (order: OrderVO) => router.push({ name: 'WorkbenchOrderDetail', params: { id: String(order.id) } });

// The tab comes from the URL (to-do cards link to ?tab=…)
watch(
  () => route.query.tab,
  value => {
    if (route.name !== 'WorkbenchOrders') return;
    const next = isOrderTab(value) ? value : 'paid';
    const changed = next !== tab.value;
    tab.value = next;
    if (changed || !rows.value.length) {
      activeKeyword.value = '';
      keyword.value = '';
      reload();
    }
  },
  { immediate: true }
);

// Coming back from an order: refresh so a status change shows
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

.wb-tag {
  flex: none;
}

.wb-amount {
  color: var(--wb-text);
  font-variant-numeric: tabular-nums;
}

.wb-search-note {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 0 12px;
}
</style>
