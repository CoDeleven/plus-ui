<template>
  <div class="home">
    <header class="home-header">
      <div>
        <h1>{{ bt('homeTitle') }}</h1>
        <p class="muted">{{ todayLabel }}</p>
      </div>
      <el-button :icon="Refresh" :loading="loading" @click="loadAll">{{ bt('homeRefresh') }}</el-button>
    </header>

    <!-- Needs attention (owner approved 2026-12-22): what staff must do, grouped by action.
         Every enquiry and booking is counted on one line only (see dashboard/attention.ts). -->
    <section v-if="attentionGroups.length" class="home-section" aria-labelledby="home-attention">
      <div class="section-head">
        <h2 id="home-attention">{{ bt('homeAttention') }}</h2>
        <span class="muted small" data-testid="attention-total">
          {{ attentionTotal ? bt('homeAttentionSummary', { n: attentionTotal }) : attentionLoading ? '' : bt('homeAttentionAllClear') }}
        </span>
      </div>
      <div class="attn-grid">
        <div v-for="group in attentionGroups" :key="group.key" class="panel attn-group" :data-testid="`attn-${group.key}`">
          <div class="attn-head">
            <span class="todo-icon" :class="`tone-${group.tone}`"><el-icon><component :is="group.icon" /></el-icon></span>
            <h3>{{ group.title }}</h3>
            <span v-if="group.state === 'ok'" class="attn-total" :class="{ clear: !group.total }">{{ group.total || '✓' }}</span>
          </div>
          <el-skeleton v-if="group.state === 'loading'" animated :rows="2" />
          <p v-else-if="group.state === 'error'" class="attn-error">{{ bt('homeLoadFailed') }}</p>
          <ul v-else class="attn-lines">
            <li v-for="line in group.lines.filter(l => l.count)" :key="line.key">
              <button type="button" class="attn-line" :data-testid="`attn-line-${line.key}`" @click="line.open()">
                <span class="attn-count">{{ line.count }}</span>
                <span class="attn-text">{{ line.label }}</span>
                <el-icon class="todo-arrow"><ArrowRight /></el-icon>
              </button>
            </li>
            <li v-if="!group.total" class="attn-clear">{{ group.clear }}</li>
          </ul>
        </div>
      </div>
      <p v-if="ordersPartial" class="muted small">{{ bt('homeOrdersPartial', { n: ORDER_SCAN_LIMIT }) }}</p>
    </section>

    <!-- This month: the few numbers that matter, against last month -->
    <section v-if="overview.state === 'ok'" class="home-section" aria-labelledby="home-kpis" data-testid="business-overview">
      <div class="section-head">
        <h2 id="home-kpis">{{ bt('homeThisMonth') }}</h2>
        <span class="muted small">{{ bt('homeThisMonthNote', { time: relativeTime(overview.data.generatedAt) }) }}</span>
      </div>
      <div class="kpi-grid">
        <div v-for="kpi in kpis" :key="kpi.key" class="kpi" :data-testid="`kpi-${kpi.key}`">
          <span class="kpi-label">{{ kpi.label }}</span>
          <span class="kpi-value">{{ kpi.value }}</span>
          <span class="kpi-sub" :class="kpi.trend">{{ kpi.sub }}</span>
        </div>
      </div>
    </section>
    <section v-else-if="overview.state !== 'hidden'" class="home-section overview-placeholder" aria-labelledby="home-kpis" data-testid="business-overview">
      <div class="panel-head">
        <h2 id="home-kpis">{{ bt('homeThisMonth') }}</h2>
        <el-tag v-if="overview.state === 'loading'" type="info" effect="plain" size="small">{{ bt('homeOverviewLoading') }}</el-tag>
        <el-tag v-else type="danger" effect="plain" size="small">{{ bt('homeLoadFailed') }}</el-tag>
      </div>
      <el-skeleton v-if="overview.state === 'loading'" animated :rows="2" />
    </section>

    <!-- Departures in the next 14 days that have travellers (5 at most) and the 12-month trend -->
    <section v-if="overview.state === 'ok'" class="home-section two-col">
      <div class="panel" data-testid="coming-up">
        <div class="panel-head">
          <h3>{{ bt('homeComingUpTitle', { days: COMING_UP_DAYS }) }}</h3>
          <el-link v-if="canDepartures" type="primary" underline="never" @click="router.push(DEPARTURE_PAGE)">{{ bt('homeComingUpViewAll') }}</el-link>
        </div>
        <el-empty v-if="!comingUp.length" :image-size="50" :description="bt('homeComingUpEmpty', { days: COMING_UP_DAYS })" />
        <ul v-else class="row-list">
          <li v-for="departure in comingUp" :key="departure.departureId">
            <div class="row-item overview-static-row">
              <span class="date-chip" :class="{ urgent: (daysUntil(departure.departureDate, today) ?? 99) <= 7 }">
                <strong>{{ shortDate(departure.departureDate) }}</strong>
                <small>{{ daysLeftText(departure.departureDate) }}</small>
              </span>
              <span class="row-main">
                <span class="row-title">{{ departure.tourName }}</span>
                <span class="row-sub">{{ bt('homeComingUpRow', { travellers: departure.bookedCount, orders: departure.orders, left: departure.availableCount }) }}</span>
              </span>
              <span class="row-side overview-flags">
                <el-tag v-if="departure.passportsIncomplete" type="danger" size="small">{{ bt('homeComingUpPassports', { n: departure.passportsIncomplete }) }}</el-tag>
              </span>
            </div>
          </li>
        </ul>
        <p v-if="comingUpMore" class="muted small">{{ bt('homeComingUpMore', { n: comingUpMore, days: COMING_UP_DAYS }) }}</p>
      </div>
      <div class="panel overview-chart-panel">
        <div class="panel-head"><h3>{{ bt('homeTrendTitle') }}</h3></div>
        <div ref="trendChartEl" class="overview-chart compact-chart" data-testid="overview-trend-chart"></div>
        <p v-if="overview.data.topTours[0]" class="muted small">{{ bt('homeTopTourYear', { name: overview.data.topTours[0].tourName }) }}</p>
      </div>
    </section>

    <!-- Latest activity -->
    <section v-if="canOrders || canEnquiries" class="home-section" aria-labelledby="home-activity">
      <h2 id="home-activity">{{ bt('homeLatest') }}</h2>
      <div class="activity-grid">
        <div v-if="canOrders && !ordersHidden" class="panel">
          <div class="panel-head">
            <h3>{{ bt('homeLatestOrders') }}</h3>
            <el-link v-if="links.order" type="primary" underline="never" @click="go('order')">{{ bt('homeViewAll') }}</el-link>
          </div>
          <el-skeleton v-if="latestOrdersLoading" animated :rows="4" />
          <el-empty v-else-if="!latestOrders.length" :image-size="60" :description="bt('homeNoOrders')" />
          <ul v-else class="row-list">
            <li v-for="order in latestOrders.slice(0, 5)" :key="order.id">
              <button type="button" class="row-item" @click="openOrder(order)">
                <span class="row-main">
                  <span class="row-title">{{ order.tourName }}</span>
                  <span class="row-sub">
                    {{ order.orderNo }} · {{ customerName(order) }}
                    <template v-if="order.departureDate"> · {{ bt('homeDeparts') }} {{ shortDate(order.departureDate) }}</template>
                  </span>
                </span>
                <span class="row-side">
                  <el-tag :type="statusTagType(order.status)" size="small">{{ orderStatusLabel(order.status) }}</el-tag>
                  <span class="row-meta">{{ formatMoney(order.totalAmount, order.currency) }}</span>
                  <span class="row-meta" :title="order.createTime">{{ relativeTime(order.createTime) }}</span>
                </span>
              </button>
            </li>
          </ul>
          <p class="muted small">{{ bt('homeLatestOrdersNote') }}</p>
        </div>

        <div v-if="canEnquiries && !enquiriesHidden" class="panel">
          <div class="panel-head">
            <h3>{{ bt('homeLatestEnquiries') }}</h3>
            <el-link v-if="links.enquiry" type="primary" underline="never" @click="go('enquiry')">{{ bt('homeViewAll') }}</el-link>
          </div>
          <el-skeleton v-if="latestEnquiriesLoading" animated :rows="4" />
          <el-empty v-else-if="!latestEnquiries.length" :image-size="60" :description="bt('homeNoEnquiries')" />
          <ul v-else class="row-list">
            <li v-for="item in latestEnquiries.slice(0, 5)" :key="item.id">
              <button type="button" class="row-item" @click="openEnquiry(item)">
                <span class="unread-dot" :class="{ on: item.readStatus === ENQUIRY_UNREAD }" :title="item.readStatus === ENQUIRY_UNREAD ? bt('homeUnread') : ''" />
                <span class="row-main">
                  <span class="row-title">
                    {{ enquirySender(item) }}<template v-if="item.enquiryType"> · {{ enquiryTypeLabel(item.enquiryType) }}</template>
                    <el-tag size="small" :type="tabOf(item, inboxOverrides) === 'sales' ? 'primary' : 'info'" effect="plain" class="ml-1" disable-transitions>
                      {{ tabOf(item, inboxOverrides) === 'sales' ? bt('inboxSalesShort') : bt('inboxOtherShort') }}
                    </el-tag>
                  </span>
                  <span class="row-sub clamp">{{ messagePreview(item.message) || '-' }}</span>
                </span>
                <span class="row-side">
                  <span class="row-meta" :title="item.createTime">{{ relativeTime(item.createTime) }}</span>
                </span>
              </button>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <!-- One enquiry or message, opened from the card above: the same centred window as Bookings > Enquiries -->
    <enquiry-detail-drawer v-model="messageDialogOpen" :enquiry-id="messageDialogId" :staff-options="staffOptions" @changed="loadInboxCards" @moved="loadInboxCards" @deleted="loadInboxCards" />
  </div>
</template>

<script setup name="Index" lang="ts">
import type { Component } from 'vue';
import type { TagProps } from 'element-plus';
import { ArrowRight, ChatDotRound, ChatLineRound, Finished, Location, Promotion, Refresh, ShoppingCart, Star, Tickets } from '@element-plus/icons-vue';
import * as echarts from 'echarts';
import { computed, nextTick, onMounted, onUnmounted, ref, toRefs } from 'vue';
import { useRouter } from 'vue-router';
import type { StaffOptionVO } from '@/api/boxhilltravel_manager/enquiry/types';
import { getDashboardSummary } from '@/api/boxhilltravel_manager/dashboard';
import type { DashboardSummaryVO, MoneyAmount } from '@/api/boxhilltravel_manager/dashboard/types';
import { listOrder } from '@/api/boxhilltravel_manager/order';
import type { OrderAmount, OrderVO } from '@/api/boxhilltravel_manager/order/types';
import { listReview } from '@/api/boxhilltravel_manager/review';
import { resolveMenuPath } from '@/router/menuPath';
import { useAppStore } from '@/store/modules/app';
import { usePermissionStore } from '@/store/modules/permission';
import { useDict } from '@/utils/dict';
import { checkPermi } from '@/utils/permission';
import { useBoxhillI18n } from '@/views/boxhilltravel_manager/useBoxhillI18n';
import { useMenuNav } from '@/views/boxhilltravel_manager/useMenuNav';
import { enquiryTypeKey } from '@/views/boxhilltravel_manager/contact_us/contactView';
import { fetchAllPages, ORDER_STATUS_DEPOSIT_PAID, PASSPORT_URGENT_DAYS } from '@/views/boxhilltravel_manager/order/orderView';
import {
  daysUntil,
  ENQUIRY_UNREAD,
  enquirySender,
  isForbidden,
  latestRealOrders,
  messagePreview,
  ORDER_STATUS_CONFIRMED,
  ORDER_STATUS_PAID,
  relativeServerTime,
  REVIEW_STATUS_PENDING,
  settleCount
} from './dashboard/homeData';
import type { CountResult } from './dashboard/homeData';
import EnquiryDetailDrawer from '@/views/boxhilltravel_manager/enquiry/components/EnquiryDetailDrawer.vue';
import { type InboxRow, readOverrides, tabOf } from '@/views/boxhilltravel_manager/enquiry/inbox';
import { INBOX_PERMS, loadInbox } from '@/views/boxhilltravel_manager/enquiry/inboxApi';
import { enquiryPagePath } from '@/views/boxhilltravel_manager/enquiry/inboxLinks';
import { loadStaffOptions } from '@/views/boxhilltravel_manager/enquiry/staffOptions';
import { formatMoneyList, monthLabel, sumAmounts, trendSeries } from './dashboard/overviewData';
import {
  BALANCE_DUE_DAYS,
  countLines,
  type EnquiryLine,
  enquiryLine,
  type OrderLine,
  orderLine,
  percentChange,
  QUOTE_EXPIRING_DAYS,
  recentCounts
} from './dashboard/attention';

type TodoResult = CountResult | { state: 'loading' };

const { bt } = useBoxhillI18n();
const router = useRouter();
const appStore = useAppStore();
const permissionStore = usePermissionStore();
const { warnUnavailable } = useMenuNav();
const { holidays_currency_unit } = toRefs<any>(useDict('holidays_currency_unit'));

const today = new Date();
const isZh = computed(() => String(appStore.language || '').startsWith('zh'));
const todayLabel = computed(() =>
  new Intl.DateTimeFormat(isZh.value ? 'zh-CN' : 'en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(today)
);

// ---- Pages and permissions ----
const PAGES = {
  order: { key: 'boxhilltravel_manager/order', perm: 'boxhilltravel_manager:order:list', icon: ShoppingCart },
  tour: { key: 'boxhilltravel_manager/tour', perm: 'boxhilltravel_manager:tour:list', icon: Promotion },
  destination: { key: 'boxhilltravel_manager/destination', perm: 'boxhilltravel_manager:destination:list', icon: Location },
  review: { key: 'boxhilltravel_manager/review', perm: 'boxhilltravel_manager:review:list', icon: Star },
  // Bookings > Enquiries: sales enquiries and (since Messages was merged into it) other messages
  enquiry: { key: 'boxhilltravel_manager/enquiry', perm: 'boxhilltravel_manager:enquiry:list', icon: ChatDotRound }
} as const;
type PageName = keyof typeof PAGES;

/** Enquiries opens with either the enquiry or the old Messages permission */
const can = (page: PageName) => checkPermi(page === 'enquiry' ? INBOX_PERMS : [PAGES[page].perm]);
const canOrders = can('order');
const canReviews = can('review');
const canEnquiries = can('enquiry');

/**
 * Real URL of a page, looked up by its component in the menu the backend sent (sys_menu paths can
 * differ from the file paths), or undefined when this user has no such menu. Never a guessed URL.
 * Enquiries is found the same way, with its usual address as the fallback (old Messages users).
 */
const pagePath = (page: PageName): string | undefined => {
  if (page === 'enquiry') return can('enquiry') ? enquiryPagePath() : undefined;
  return resolveMenuPath(PAGES[page].key, {
    menuTree: permissionStore.getSidebarRoutes() as any,
    registered: router.getRoutes() as any
  });
};

const go = (page: PageName, query?: Record<string, string>) => {
  const path = pagePath(page);
  if (path) router.push({ path, query });
  else warnUnavailable(PAGES[page].key, PAGES[page].perm);
};

// ---- Needs attention: each enquiry and booking counted on one line only ----
type LoadState = 'loading' | 'ok' | 'hidden' | 'error';
/** Paid / confirmed / deposit-paid orders read per status to sort them into the lines */
const ORDER_SCAN_LIMIT = 2000;
const ordersState = ref<LoadState>(canOrders ? 'loading' : 'hidden');
const ordersPartial = ref(false);
const orderCounts = ref<Partial<Record<OrderLine, number>>>({});
const enquiriesState = ref<LoadState>(canEnquiries ? 'loading' : 'hidden');
const enquiryCounts = ref<Partial<Record<EnquiryLine, number>>>({});
const pendingReviews = ref<TodoResult>({ state: 'loading' });

const loadOrderCards = async () => {
  ordersState.value = 'loading';
  try {
    const results = await Promise.all(
      [ORDER_STATUS_PAID, ORDER_STATUS_CONFIRMED, ORDER_STATUS_DEPOSIT_PAID].map(status =>
        fetchAllPages<OrderVO>(async (pageNum, pageSize) => (await listOrder({ pageNum, pageSize, status })).data, { maxRows: ORDER_SCAN_LIMIT })
      )
    );
    orderCounts.value = countLines(
      results.flatMap(result => result.rows),
      order => orderLine(order, today)
    );
    ordersPartial.value = results.some(result => !result.complete);
    ordersState.value = 'ok';
  } catch (error) {
    ordersState.value = isForbidden(error) ? 'hidden' : 'error';
  }
};

// ---- Latest activity ----
const latestOrders = ref<OrderVO[]>([]);
const latestOrdersLoading = ref(false);
const ordersHidden = ref(false);
const latestEnquiries = ref<InboxRow[]>([]);
/** Every enquiry / message the Enquiries page shows (for the attention lines and the numbers) */
const inboxRows = ref<InboxRow[]>([]);
const latestEnquiriesLoading = ref(false);
const enquiriesHidden = ref(false);

const loadLatestOrders = async () => {
  latestOrdersLoading.value = true;
  try {
    // Read a few more than 10 so unpaid auto-cancelled checkouts can be left out
    const res = await listOrder({ pageNum: 1, pageSize: 30 });
    latestOrders.value = latestRealOrders(res.data?.rows ?? [], 10);
  } catch (error) {
    if (isForbidden(error)) ordersHidden.value = true;
    latestOrders.value = [];
  } finally {
    latestOrdersLoading.value = false;
  }
};

/** Staff choices "Move to sales" / "Not a sales enquiry" (kept in this browser, see inbox.ts) */
const inboxOverrides = ref(readOverrides());

/**
 * The enquiry cards: one read of the records the Enquiries page shows, so the counts here match
 * its tabs exactly and nothing is counted twice.
 */
const loadInboxCards = async () => {
  latestEnquiriesLoading.value = true;
  enquiriesState.value = 'loading';
  try {
    const { rows } = await loadInbox();
    inboxOverrides.value = readOverrides();
    enquiryCounts.value = countLines(rows, row => enquiryLine(row, inboxOverrides.value, today));
    latestEnquiries.value = rows.slice(0, 5);
    inboxRows.value = rows;
    enquiriesState.value = 'ok';
  } catch (error) {
    const hidden = isForbidden(error);
    if (hidden) enquiriesHidden.value = true;
    enquiriesState.value = hidden ? 'hidden' : 'error';
    latestEnquiries.value = [];
  } finally {
    latestEnquiriesLoading.value = false;
  }
};

// ---- Business overview ----
type OverviewState = { state: 'loading' } | { state: 'hidden' } | { state: 'error' } | { state: 'ok'; data: DashboardSummaryVO };
const canOverview = checkPermi(['boxhilltravel_manager:dashboard:summary']);
const overview = ref<OverviewState>(canOverview ? { state: 'loading' } : { state: 'hidden' });
const trendChartEl = ref<HTMLElement>();
let trendChartInstance: echarts.ECharts | undefined;

const overviewFormatMoneyList = (list: MoneyAmount[]) => formatMoneyList(list, isZh.value ? 'zh-CN' : 'en-AU');

const renderTrendChart = (data: DashboardSummaryVO) => {
  if (!trendChartEl.value) return;
  trendChartInstance?.dispose();
  trendChartInstance = echarts.init(trendChartEl.value, 'macarons');
  const series = trendSeries(data.monthly);
  trendChartInstance.setOption({
    tooltip: { trigger: 'axis' },
    // Legend above the chart, so it never runs into the month labels
    legend: { top: 0, left: 'center', data: [bt('homeTrendBookings'), bt('homeOverviewRevenueShort')] },
    grid: { left: 8, right: 8, top: 36, bottom: 4, containLabel: true },
    xAxis: { type: 'category', data: series.labels.map(m => monthLabel(m, isZh.value)) },
    yAxis: [{ type: 'value' }, { type: 'value', splitLine: { show: false } }],
    series: [
      { name: bt('homeTrendBookings'), type: 'bar', data: series.orders },
      { name: bt('homeOverviewRevenueShort'), type: 'line', yAxisIndex: 1, smooth: true, data: series.revenue }
    ]
  });
};

const handleTrendResize = () => trendChartInstance?.resize();

const loadOverview = async () => {
  if (!canOverview) return;
  overview.value = { state: 'loading' };
  try {
    const res = await getDashboardSummary();
    if (!res.data) throw new Error('No dashboard data');
    overview.value = { state: 'ok', data: res.data };
    await nextTick();
    renderTrendChart(res.data);
  } catch (error) {
    overview.value = isForbidden(error) ? { state: 'hidden' } : { state: 'error' };
  }
};

const loading = ref(false);
const loadAll = async () => {
  loading.value = true;
  const jobs: Promise<unknown>[] = [];
  if (canOverview) jobs.push(loadOverview());
  if (canOrders) jobs.push(loadOrderCards(), loadLatestOrders());
  if (canEnquiries) jobs.push(loadInboxCards());
  if (canReviews) {
    pendingReviews.value = { state: 'loading' };
    jobs.push(
      settleCount(async () => (await listReview({ pageNum: 1, pageSize: 1, status: REVIEW_STATUS_PENDING })).data).then(r => (pendingReviews.value = r))
    );
  }
  await Promise.allSettled(jobs);
  loading.value = false;
};

// ---- Links ----
/** Resolved URL of each page (menus are loaded before this page renders). */
const links = computed(() => Object.fromEntries((Object.keys(PAGES) as PageName[]).map(page => [page, can(page) ? pagePath(page) : undefined])) as Record<PageName, string | undefined>);

// ---- Formatting ----
const orderStatusKeys: Record<number, string> = { 0: 'pendingPayment', 1: 'paid', 2: 'confirmed', 3: 'completed', 4: 'cancelled', 5: 'refunded' };
const orderStatusLabel = (status?: number) => (status != null && orderStatusKeys[status] ? bt(orderStatusKeys[status]) : '-');
const statusTagType = (status?: number): TagProps['type'] => {
  if (status === 0) return 'warning';
  if (status === ORDER_STATUS_CONFIRMED) return 'primary';
  if (status === ORDER_STATUS_PAID || status === 3) return 'success';
  return 'info';
};

const customerName = (order: OrderVO) => order.contactName || order.customerUsername || order.customerEmail || '-';

const openOrder = (order: OrderVO) => go('order', { orderNo: order.orderNo });

const shortDate = (value?: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  if (!match) return value || '-';
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return new Intl.DateTimeFormat(isZh.value ? 'zh-CN' : 'en-AU', { day: 'numeric', month: 'short' }).format(date);
};

const daysLeftText = (value?: string) => {
  const days = daysUntil(value, today);
  if (days === undefined) return '';
  if (days === 0) return bt('homeToday');
  return bt('homeInDays', { n: days });
};

/** "5 min ago" etc. Server times are UTC+8 without a zone (see SERVER_UTC_OFFSET). */
const relativeTime = (value?: string) => {
  const ago = relativeServerTime(value, Date.now());
  if (!ago) return '';
  if (ago.unit === 'date') return ago.text;
  if (ago.unit === 'now') return bt('homeJustNow');
  if (ago.unit === 'minutes') return bt('homeMinutesAgo', { n: ago.n });
  if (ago.unit === 'hours') return bt('homeHoursAgo', { n: ago.n });
  return bt('homeDaysAgo', { n: ago.n });
};

const enquiryTypeLabel = (type?: string) => {
  const key = enquiryTypeKey(type);
  return key ? bt(key) : type;
};

// ---- One enquiry or message, in the same centred window as the Enquiries page ----
const messageDialogOpen = ref(false);
const messageDialogId = ref<string | number>();
const staffOptions = ref<StaffOptionVO[]>([]);
let staffLoaded = false;

const openEnquiry = (item: InboxRow) => {
  if (checkPermi(['boxhilltravel_manager:contact_us:query', 'boxhilltravel_manager:enquiry:query'])) {
    messageDialogId.value = item.id;
    messageDialogOpen.value = true;
    if (!staffLoaded) {
      staffLoaded = true;
      loadStaffOptions().then(list => (staffOptions.value = list));
    }
  } else {
    go('enquiry', { id: String(item.id) });
  }
};

const resolveCurrencyCode = (currency?: string) => {
  const dictLabel = holidays_currency_unit.value?.find((item: DictDataOption) => String(item.value) === String(currency))?.label;
  const code = String(dictLabel || currency || '')
    .trim()
    .toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : '';
};

const formatMoney = (amount?: OrderAmount, currency?: string) => {
  const code = resolveCurrencyCode(currency);
  if (!code) return `${amount ?? '-'} ${currency || ''}`.trim();
  return new Intl.NumberFormat('en-AU', { style: 'currency', currency: code }).format(Number(amount || 0));
};

onMounted(() => {
  loadAll();
  window.addEventListener('resize', handleTrendResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', handleTrendResize);
  trendChartInstance?.dispose();
});
// ---- Needs attention groups ----
const countOf = (result: TodoResult) => (result.state === 'ok' ? result.count : 0);
interface AttentionLine {
  key: string;
  count: number;
  label: string;
  open: () => void;
}
interface AttentionGroup {
  key: string;
  title: string;
  icon: Component;
  tone: string;
  clear: string;
  state: LoadState;
  lines: AttentionLine[];
  total: number;
}
const groupState = (...states: LoadState[]): LoadState => {
  const shown = states.filter(state => state !== 'hidden');
  if (shown.includes('loading')) return 'loading';
  if (shown.length && shown.every(state => state === 'error')) return 'error';
  return shown.length ? 'ok' : 'hidden';
};
const reviewsState = computed<LoadState>(() => (canReviews ? (pendingReviews.value.state === 'loading' ? 'loading' : pendingReviews.value.state) : 'hidden'));

const attentionGroups = computed<AttentionGroup[]>(() => {
  const e = enquiryCounts.value;
  const o = orderCounts.value;
  const groups: Omit<AttentionGroup, 'total'>[] = [
    {
      key: 'reply',
      title: bt('homeGroupReply'),
      icon: ChatDotRound,
      tone: 'amber',
      clear: bt('homeGroupReplyClear'),
      state: enquiriesState.value,
      lines: [
        { key: 'newSales', count: e.newSales ?? 0, label: bt('homeLineNewSales'), open: () => go('enquiry', { tab: 'sales', attention: '1' }) },
        { key: 'changes', count: e.changes ?? 0, label: bt('homeLineChanges'), open: () => go('enquiry', { tab: 'sales', status: 'PROPOSAL_SENT' }) },
        { key: 'otherUnread', count: e.otherUnread ?? 0, label: bt('homeLineOtherUnread'), open: () => go('enquiry', { tab: 'other', unread: '1' }) }
      ]
    },
    {
      key: 'follow',
      title: bt('homeGroupFollow'),
      icon: ChatLineRound,
      tone: 'violet',
      clear: bt('homeGroupFollowClear'),
      state: enquiriesState.value,
      lines: [
        { key: 'followUpOverdue', count: e.followUpOverdue ?? 0, label: bt('homeLineFollowUp'), open: () => go('enquiry', { tab: 'sales', overdue: '1' }) },
        { key: 'quoteExpiring', count: e.quoteExpiring ?? 0, label: bt('homeLineQuoteExpiring', { days: QUOTE_EXPIRING_DAYS }), open: () => go('enquiry', { tab: 'sales', status: 'PROPOSAL_SENT' }) },
        { key: 'quoteWaiting', count: e.quoteWaiting ?? 0, label: bt('homeLineQuoteWaiting'), open: () => go('enquiry', { tab: 'sales', status: 'PROPOSAL_SENT' }) }
      ]
    },
    {
      key: 'orders',
      title: bt('homeGroupBookings'),
      icon: Tickets,
      tone: 'blue',
      clear: bt('homeGroupBookingsClear'),
      state: ordersState.value,
      lines: [
        { key: 'paid', count: o.paid ?? 0, label: bt('homeLinePaid'), open: () => go('order', { status: String(ORDER_STATUS_PAID) }) },
        { key: 'passports', count: o.passports ?? 0, label: bt('homeLinePassports', { days: PASSPORT_URGENT_DAYS }), open: () => go('order', { view: 'passports' }) },
        { key: 'toMark', count: o.toMark ?? 0, label: bt('homeLineToMark'), open: () => go('order', { view: 'toMark' }) }
      ]
    },
    {
      key: 'payments',
      title: bt('homeGroupPayments'),
      icon: Finished,
      tone: 'teal',
      clear: bt('homeGroupPaymentsClear'),
      state: groupState(ordersState.value, reviewsState.value),
      lines: [
        { key: 'balanceOverdue', count: o.balanceOverdue ?? 0, label: bt('homeLineBalanceOverdue'), open: () => go('order', { balanceFilter: 'OVERDUE' }) },
        { key: 'balanceDue', count: o.balanceDue ?? 0, label: bt('homeLineBalanceDue', { days: BALANCE_DUE_DAYS }), open: () => go('order', { balanceFilter: 'DUE_SOON' }) },
        ...(canReviews
          ? [{ key: 'reviews', count: countOf(pendingReviews.value), label: bt('homeLineReviews'), open: () => go('review', { status: String(REVIEW_STATUS_PENDING) }) }]
          : [])
      ]
    }
  ];
  return groups
    .filter(group => group.state !== 'hidden')
    .map(group => ({ ...group, total: group.state === 'ok' ? group.lines.reduce((n, line) => n + line.count, 0) : 0 }));
});
const attentionTotal = computed(() => attentionGroups.value.reduce((n, group) => n + group.total, 0));
const attentionLoading = computed(() => attentionGroups.value.some(group => group.state === 'loading'));

// ---- This month ----
const trendText = (now: number, before: number) => {
  const change = percentChange(now, before);
  return bt('homeKpiTrend', { arrow: change >= 0 ? '▲' : '▼', pct: Math.abs(change), before });
};
const kpis = computed(() => {
  if (overview.value.state !== 'ok') return [];
  const d = overview.value.data;
  const recent = recentCounts(inboxRows.value, today);
  const quotesOut = inboxRows.value.filter(row => ['PROPOSAL_SENT', 'ACCEPTED'].includes(String(row.pipelineStatus))).length;
  const revenueNow = sumAmounts(d.thisMonth.revenue);
  const revenueBefore = sumAmounts(d.lastMonth.revenue);
  const revenueChange = percentChange(revenueNow, revenueBefore);
  const list = [
    ...(canEnquiries && enquiriesState.value === 'ok'
      ? [
          {
            key: 'enquiries',
            label: bt('homeKpiEnquiries'),
            value: recent.current,
            sub: bt('homeKpiEnquiriesSub', { n: recent.previous }),
            trend: recent.current >= recent.previous ? 'up' : 'down'
          },
          { key: 'quotes', label: bt('homeKpiQuotes'), value: quotesOut, sub: bt('homeKpiQuotesSub'), trend: '' }
        ]
      : []),
    {
      key: 'bookings',
      label: bt('homeKpiBookings'),
      value: d.thisMonth.orders,
      sub: trendText(d.thisMonth.orders, d.lastMonth.orders),
      trend: d.thisMonth.orders >= d.lastMonth.orders ? 'up' : 'down'
    },
    {
      key: 'revenue',
      label: bt('homeKpiRevenue'),
      // Whole amounts in the tile (cents only add width): USD 14,000.00 → USD 14,000
      value: overviewFormatMoneyList(d.thisMonth.revenue).replace(/\.00\b/g, ''),
      sub: bt('homeKpiRevenueTrend', { arrow: revenueChange >= 0 ? '▲' : '▼', pct: Math.abs(revenueChange) }),
      trend: revenueNow >= revenueBefore ? 'up' : 'down'
    },
    { key: 'travellers', label: bt('homeKpiTravellers'), value: d.thisMonth.travellers, sub: bt('homeKpiLastMonth', { n: d.lastMonth.travellers }), trend: '' },
    { key: 'cancellations', label: bt('homeKpiCancellations'), value: d.thisMonth.cancellations, sub: bt('homeKpiLastMonth', { n: d.lastMonth.cancellations }), trend: '' }
  ];
  return list;
});

// ---- Departing soon: departures with travellers in the next 14 days, 5 at most ----
const COMING_UP_DAYS = 14;
const DEPARTURE_PAGE = '/boxhilltravel_manager/departure';
const canDepartures = checkPermi(['boxhilltravel_manager:departure:list']);
const comingUpAll = computed(() =>
  overview.value.state === 'ok'
    ? overview.value.data.upcomingDepartures.filter(d => d.bookedCount > 0 && (daysUntil(d.departureDate, today) ?? 99) <= COMING_UP_DAYS)
    : []
);
const comingUp = computed(() => comingUpAll.value.slice(0, 5));
const comingUpMore = computed(() => Math.max(0, comingUpAll.value.length - 5));

</script>

<style lang="scss" scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 1280px;
}

.muted {
  color: var(--app-text-muted);
  margin: 0;
}

.small {
  font-size: 12px;
  margin-top: 8px;
}

.home-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;

  h1 {
    margin: 0 0 4px;
    font-size: 24px;
    color: var(--app-text-title);
  }
}

.home-section h2,
.panel-head h2,
.panel-head h3 {
  margin: 0 0 12px;
  font-size: 16px;
  font-weight: 600;
  color: var(--app-text-title);
}

/* Card titles match the card headers of the list pages (Tour List) */
.panel-head h2,
.panel-head h3 {
  font-size: 15px;
}

.panel {
  padding: 16px;
  border-radius: var(--app-radius-lg);
  border: 1px solid var(--app-surface-border);
  background: var(--app-surface-bg);
  box-shadow: var(--app-shadow-sm);
  min-width: 0;
}

.panel-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

/* To-do cards */
.todo-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}

.todo-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
  text-align: left;
  font: inherit;
  color: inherit;
  cursor: pointer;
  border-radius: var(--app-radius-lg);
  border: 1px solid var(--app-surface-border);
  background: var(--app-surface-bg);
  box-shadow: var(--app-shadow-sm);
  transition:
    border-color 0.15s,
    box-shadow 0.15s;

  &:hover,
  &:focus-visible {
    border-color: var(--el-color-primary);
    box-shadow: var(--app-shadow-md);
    outline: none;
  }

  &.is-clear .todo-count {
    color: var(--app-text-muted);
  }

  &.is-error .todo-hint {
    color: var(--el-color-danger);
  }
}

.todo-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 12px;
  font-size: 20px;

  &.tone-blue {
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }
  &.tone-green {
    color: var(--el-color-success);
    background: var(--el-color-success-light-9);
  }
  &.tone-amber {
    color: var(--el-color-warning);
    background: var(--el-color-warning-light-9);
  }
  &.tone-violet {
    color: #8b5cf6;
    background: rgba(139, 92, 246, 0.12);
  }
  &.tone-teal {
    color: #0d9488;
    background: rgba(13, 148, 136, 0.12);
  }
}

.todo-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.todo-label {
  font-size: 13px;
  color: var(--app-text-muted);
}

.todo-count {
  font-size: 28px;
  font-weight: 700;
  line-height: 1.15;
  color: var(--app-text-title);
  font-variant-numeric: tabular-nums;
}

.todo-skeleton {
  width: 48px;
  padding: 6px 0;
}

.todo-hint {
  font-size: 12px;
  color: var(--app-text-muted);
}

.todo-arrow {
  flex: none;
  color: var(--app-text-muted);
}

/* Lists */
.activity-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr));
  gap: 12px;
}

.row-list {
  list-style: none;
  margin: 0;
  padding: 0;

  li + li {
    border-top: 1px solid var(--app-surface-border);
  }
}

.row-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 4px;
  text-align: left;
  font: inherit;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
  border-radius: 8px;

  &:hover,
  &:focus-visible {
    background: var(--app-elevated-soft-bg);
    outline: none;
  }
}

.row-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.row-title {
  color: var(--app-text-title);
  font-size: 14px;
  font-weight: 400;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.row-sub {
  font-size: 12px;
  color: var(--app-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.clamp {
    white-space: normal;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }
}

.row-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  flex: none;
}

.row-meta {
  font-size: 12px;
  color: var(--app-text-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.date-chip {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 64px;
  padding: 6px 8px;
  border-radius: 10px;
  background: var(--el-color-success-light-9);
  color: var(--el-color-success);

  strong {
    font-size: 14px;
  }
  small {
    font-size: 11px;
  }

  &.urgent {
    background: var(--el-color-warning-light-9);
    color: var(--el-color-warning);
  }
}

.unread-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: transparent;

  &.on {
    background: var(--el-color-primary);
  }
}

/* Quick links */
.link-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px;
}

.link-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  font: inherit;
  color: var(--app-text-title);
  cursor: pointer;
  border-radius: var(--app-radius-md);
  border: 1px solid var(--app-surface-border);
  background: var(--app-surface-bg);

  .el-icon {
    color: var(--el-color-primary);
    font-size: 18px;
  }

  .link-badge {
    margin-left: auto;
    min-width: 20px;
    padding: 0 6px;
    line-height: 20px;
    font-size: 12px;
    font-weight: 600;
    text-align: center;
    border-radius: 10px;
    color: #fff;
    background: var(--el-color-danger);
  }

  &:hover,
  &:focus-visible {
    border-color: var(--el-color-primary);
    outline: none;
  }
}

/* Business overview placeholder (no permission / loading / failed) */
.overview-placeholder {
  padding: 16px;
  border-radius: var(--app-radius-lg);
  border: 1px dashed var(--app-surface-border);
  background: var(--app-elevated-soft-bg);

  .overview-list {
    margin: 10px 0 0;
    padding-left: 18px;
    color: var(--app-text-muted);
    font-size: 13px;
    columns: 2 240px;
    line-height: 1.8;
  }
}

/* Business overview, with real numbers */
.overview-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.overview-tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 12px;
}

.overview-tile {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 12px 14px;
  border-radius: var(--app-radius-md);
  border: 1px solid var(--app-surface-border);
  background: var(--app-elevated-soft-bg);
}

.overview-tile-label {
  font-size: 12px;
  color: var(--app-text-muted);
}

.overview-tile-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--app-text-title);
  font-variant-numeric: tabular-nums;
}

.overview-tile-sub {
  font-size: 12px;
  color: var(--app-text-muted);
}

.overview-tile-warn {
  color: var(--el-color-warning);
}

.overview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr));
  gap: 12px;
  align-items: start;
}

.overview-chart-panel {
  grid-column: span 1;
}

.overview-chart {
  width: 100%;
  height: 220px;
}

.overview-static-row {
  cursor: default;

  &:hover,
  &:focus-visible {
    background: none;
  }
}

.overview-flags {
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
}

@media (max-width: 600px) {
  .todo-count {
    font-size: 24px;
  }
  .row-side .row-meta:last-child {
    display: none;
  }
}

/* Needs attention, This month, Departing soon */
.section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
.section-head h2 { margin: 0; }
.attn-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
@media (max-width: 1100px) { .attn-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .attn-grid { grid-template-columns: 1fr; } }
.attn-group { padding: 14px 16px; }
.attn-head { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.attn-head h3 { margin: 0; font-size: 15px; flex: 1; }
.attn-total { min-width: 28px; height: 28px; padding: 0 8px; border-radius: 14px; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; background: var(--el-color-warning-light-8); color: var(--el-color-warning-dark-2); }
.attn-total.clear { background: var(--el-color-success-light-8); color: var(--el-color-success-dark-2); }
.attn-lines { list-style: none; margin: 0; padding: 0; }
.attn-line { width: 100%; display: flex; align-items: center; gap: 10px; padding: 7px 6px; border: 0; background: none; border-radius: 6px; cursor: pointer; text-align: left; font-size: 13px; color: var(--el-text-color-regular); }
.attn-line:hover { background: var(--el-fill-color-light); }
.attn-count { min-width: 26px; font-size: 18px; font-weight: 700; color: var(--el-text-color-primary); }
.attn-text { flex: 1; }
.attn-error { margin: 0; padding: 7px 6px; font-size: 13px; color: var(--el-color-danger); }
.attn-clear { padding: 7px 6px; font-size: 13px; color: var(--el-color-success); }
.kpi-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 12px; }
@media (max-width: 1100px) { .kpi-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 640px) { .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.kpi { display: flex; flex-direction: column; gap: 4px; padding: 14px 16px; border: 1px solid var(--el-border-color-lighter); border-radius: 10px; background: var(--el-bg-color); }
.kpi-label { font-size: 12px; color: var(--el-text-color-secondary); }
.kpi-value { font-size: clamp(17px, 1.6vw, 22px); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 700; color: var(--el-text-color-primary); }
.kpi-sub { font-size: 12px; color: var(--el-text-color-secondary); }
.kpi-sub.up { color: var(--el-color-success); }
.kpi-sub.down { color: var(--el-color-danger); }
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.compact-chart { height: 220px !important; }
@media (max-width: 1100px) { .two-col { grid-template-columns: 1fr; } }
</style>
