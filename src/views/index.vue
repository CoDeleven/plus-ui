<template>
  <div class="home">
    <header class="home-header">
      <div>
        <h1>{{ bt('homeTitle') }}</h1>
        <p class="muted">{{ todayLabel }}</p>
      </div>
      <el-button :icon="Refresh" :loading="loading" @click="loadAll">{{ bt('homeRefresh') }}</el-button>
    </header>

    <!-- Today's to-dos -->
    <section v-if="visibleTodos.length" class="home-section" aria-labelledby="home-todos">
      <h2 id="home-todos">{{ bt('homeTodos') }}</h2>
      <div class="todo-grid">
        <button
          v-for="todo in visibleTodos"
          :key="todo.key"
          type="button"
          class="todo-card"
          :class="{ 'is-clear': todo.result.state === 'ok' && todo.result.count === 0, 'is-error': todo.result.state === 'error' }"
          :data-testid="`todo-${todo.key}`"
          @click="todo.open()"
        >
          <span class="todo-icon" :class="`tone-${todo.tone}`"><el-icon><component :is="todo.icon" /></el-icon></span>
          <span class="todo-body">
            <span class="todo-label">{{ bt(todo.label) }}</span>
            <span class="todo-count">
              <el-skeleton v-if="todo.result.state === 'loading'" animated :rows="0" class="todo-skeleton" />
              <template v-else>{{ countText(todo.result) }}</template>
            </span>
            <span class="todo-hint">
              {{ todo.result.state === 'error' ? bt('homeLoadFailed') : todo.result.state === 'ok' && todo.result.count === 0 ? bt('homeAllClear') : todo.hintText || bt(todo.hint) }}
            </span>
          </span>
          <el-icon class="todo-arrow"><ArrowRight /></el-icon>
        </button>
      </div>
      <p v-if="departing.result.state === 'ok' && departing.result.partial" class="muted small">{{ bt('homeDepartingPartial', { n: DEPARTING_SCAN_LIMIT }) }}</p>
    </section>

    <!-- Departing within 30 days (the click-through of that card) -->
    <section v-if="canOrders && departing.result.state === 'ok' && departingRows.length" ref="departingRef" class="home-section panel" aria-labelledby="home-departing">
      <div class="panel-head">
        <h2 id="home-departing">{{ bt('homeDepartingTitle', { days: DEPARTING_SOON_DAYS }) }}</h2>
      </div>
      <ul class="row-list">
        <li v-for="order in departingRows" :key="order.id">
          <button type="button" class="row-item" @click="openOrder(order)">
            <span class="date-chip" :class="{ urgent: (daysUntil(order.departureDate, today) ?? 99) <= 7 }">
              <strong>{{ shortDate(order.departureDate) }}</strong>
              <small>{{ daysLeftText(order.departureDate) }}</small>
            </span>
            <span class="row-main">
              <span class="row-title">{{ order.tourName }}</span>
              <span class="row-sub">{{ order.orderNo }} · {{ customerName(order) }} · {{ bt('homeTravellers', { n: order.travelerCount }) }}</span>
            </span>
            <el-tag :type="statusTagType(order.status)" size="small">{{ orderStatusLabel(order.status) }}</el-tag>
          </button>
        </li>
      </ul>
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
            <li v-for="order in latestOrders" :key="order.id">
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
            <li v-for="item in latestEnquiries" :key="item.id">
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

    <!-- Quick links -->
    <section v-if="quickLinks.length" class="home-section" aria-labelledby="home-links">
      <h2 id="home-links">{{ bt('homeQuickLinks') }}</h2>
      <div class="link-grid">
        <button
          v-for="link in quickLinks"
          :key="link.key"
          type="button"
          class="link-card"
          :data-testid="`quick-${link.key}`"
          @click="router.push(link.path)"
        >
          <el-icon><component :is="link.icon" /></el-icon>
          <span>{{ link.label }}</span>
          <span v-if="link.badge" class="link-badge" :title="link.page === 'enquiry' ? bt('inboxAttention') : bt('homeUnread')">{{ link.badge }}</span>
        </button>
      </div>
    </section>

    <!-- Business overview: real figures once the statistics API answers; a placeholder otherwise
         (no permission, or the request failed) so the page never shows broken numbers. -->
    <section v-if="overview.state === 'ok'" class="home-section panel overview-panel" aria-labelledby="home-overview" data-testid="business-overview">
      <div class="panel-head">
        <h2 id="home-overview">{{ bt('homeOverview') }}</h2>
        <span class="muted small">{{ bt('homeOverviewGenerated', { time: relativeTime(overview.data.generatedAt) }) }}</span>
      </div>

      <div class="overview-tiles">
        <div class="overview-tile">
          <span class="overview-tile-label">{{ bt('homeOverviewThisMonth') }}</span>
          <span class="overview-tile-value">{{ overview.data.thisMonth.orders }}</span>
          <span class="overview-tile-sub">{{ bt('homeOverviewTravellers', { n: overview.data.thisMonth.travellers }) }}</span>
        </div>
        <div class="overview-tile">
          <span class="overview-tile-label">{{ bt('homeOverviewRevenueThisMonth') }}</span>
          <span class="overview-tile-value">{{ overviewFormatMoneyList(overview.data.thisMonth.revenue) }}</span>
          <span class="overview-tile-sub">{{ bt('homeOverviewRefunds') }}: {{ overviewFormatMoneyList(overview.data.thisMonth.refunds) }}</span>
        </div>
        <div class="overview-tile">
          <span class="overview-tile-label">{{ bt('homeOverviewLastMonth') }}</span>
          <span class="overview-tile-value">{{ overview.data.lastMonth.orders }}</span>
          <span class="overview-tile-sub">{{ overviewFormatMoneyList(overview.data.lastMonth.revenue) }}</span>
        </div>
        <div class="overview-tile">
          <span class="overview-tile-label">{{ bt('homeOverviewCancellations') }}</span>
          <span class="overview-tile-value">{{ overview.data.thisMonth.cancellations }}</span>
        </div>
        <div v-if="overview.data.todos.balanceDue !== null" class="overview-tile">
          <span class="overview-tile-label">{{ bt('homeOverviewBalanceDue') }}</span>
          <span class="overview-tile-value">{{ overview.data.todos.balanceDue }}</span>
          <span v-if="overview.data.todos.balanceOverdue" class="overview-tile-sub overview-tile-warn">
            {{ bt('homeOverviewBalanceOverdue', { n: overview.data.todos.balanceOverdue }) }}
          </span>
        </div>
        <div class="overview-tile">
          <span class="overview-tile-label">{{ bt('homeOverviewPassportsSoon') }}</span>
          <span class="overview-tile-value">{{ overview.data.todos.passportsIncompleteDeparting60 }}</span>
          <span class="overview-tile-sub">{{ bt('homeOverviewPassportsTotal', { n: overview.data.todos.passportsIncomplete }) }}</span>
        </div>
      </div>

      <div class="overview-grid">
        <div class="panel overview-chart-panel">
          <h3>{{ bt('homeOverviewTrend') }}</h3>
          <div ref="trendChartEl" class="overview-chart" data-testid="overview-trend-chart"></div>
        </div>

        <div class="panel">
          <h3>{{ bt('homeOverviewTopTours') }}</h3>
          <el-empty v-if="!overview.data.topTours.length" :image-size="50" :description="bt('homeOverviewNoData')" />
          <ul v-else class="row-list">
            <li v-for="tour in overview.data.topTours" :key="tour.tourId">
              <div class="row-item overview-static-row">
                <span class="row-main">
                  <span class="row-title">{{ tour.tourName }}</span>
                  <span class="row-sub">{{ bt('homeOverviewTourOrders', { orders: tour.orders, travellers: tour.travellers }) }}</span>
                </span>
                <span class="row-meta">{{ overviewFormatMoneyList(tour.revenue) }}</span>
              </div>
            </li>
          </ul>
        </div>

        <div class="panel overview-departures-panel">
          <h3>{{ bt('homeOverviewDepartures') }}</h3>
          <el-empty v-if="!overview.data.upcomingDepartures.length" :image-size="50" :description="bt('homeOverviewNoData')" />
          <ul v-else class="row-list">
            <li v-for="departure in overview.data.upcomingDepartures" :key="departure.departureId">
              <div class="row-item overview-static-row">
                <span class="date-chip">
                  <strong>{{ shortDate(departure.departureDate) }}</strong>
                </span>
                <span class="row-main">
                  <span class="row-title">{{ departure.tourName }}</span>
                  <span class="row-sub">
                    {{ bt('homeOverviewSeats', { booked: departure.bookedCount, max: departure.maxCapacity, left: departure.availableCount }) }}
                  </span>
                </span>
                <span class="row-side overview-flags">
                  <el-tag v-for="flag in departureFlags(departure)" :key="flag.key" :type="flag.tone" size="small">
                    {{ flag.key === 'passportsIncomplete' ? bt('homeOverviewFlagPassports', { n: flag.count }) : bt(`homeOverviewFlag${flag.key}`) }}
                  </el-tag>
                </span>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <section v-else-if="overview.state !== 'hidden'" class="home-section overview-placeholder" aria-labelledby="home-overview" data-testid="business-overview">
      <div class="panel-head">
        <h2 id="home-overview">{{ bt('homeOverview') }}</h2>
        <el-tag v-if="overview.state === 'loading'" type="info" effect="plain" size="small">{{ bt('homeOverviewLoading') }}</el-tag>
        <el-tag v-else type="danger" effect="plain" size="small">{{ bt('homeLoadFailed') }}</el-tag>
      </div>
      <el-skeleton v-if="overview.state === 'loading'" animated :rows="4" />
      <p v-else class="muted">{{ bt('homeOverviewText') }}</p>
    </section>

    <!-- One enquiry or message, opened from the card above: the same centred window as Bookings > Enquiries -->
    <enquiry-detail-drawer v-model="messageDialogOpen" :enquiry-id="messageDialogId" :staff-options="staffOptions" @changed="loadInboxCards" @moved="loadInboxCards" @deleted="loadInboxCards" />
  </div>
</template>

<script setup name="Index" lang="ts">
import type { Component } from 'vue';
import type { TagProps } from 'element-plus';
import { ArrowRight, ChatDotRound, ChatLineRound, Finished, Location, Promotion, Refresh, ShoppingCart, Star, Tickets, Van } from '@element-plus/icons-vue';
import * as echarts from 'echarts';
import { computed, nextTick, onMounted, onUnmounted, ref, toRefs } from 'vue';
import { useRouter } from 'vue-router';
import type { StaffOptionVO } from '@/api/boxhilltravel_manager/enquiry/types';
import { getDashboardSummary } from '@/api/boxhilltravel_manager/dashboard';
import type { DashboardSummaryVO, MoneyAmount } from '@/api/boxhilltravel_manager/dashboard/types';
import { listOrder } from '@/api/boxhilltravel_manager/order';
import type { OrderAmount, OrderVO } from '@/api/boxhilltravel_manager/order/types';
import { listReview } from '@/api/boxhilltravel_manager/review';
import { menuTitles } from '@/lang/menuTitles';
import { resolveMenuPath } from '@/router/menuPath';
import { useAppStore } from '@/store/modules/app';
import { usePermissionStore } from '@/store/modules/permission';
import { useDict } from '@/utils/dict';
import { checkPermi } from '@/utils/permission';
import { useBoxhillI18n } from '@/views/boxhilltravel_manager/useBoxhillI18n';
import { useMenuNav } from '@/views/boxhilltravel_manager/useMenuNav';
import { enquiryTypeKey } from '@/views/boxhilltravel_manager/contact_us/contactView';
import { backFromTrip } from '@/views/boxhilltravel_manager/order/orderView';
import {
  countText,
  DEPARTING_SCAN_LIMIT,
  DEPARTING_SOON_DAYS,
  daysUntil,
  departingSoon,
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
import { type InboxRow, inboxCounts, readOverrides, tabOf } from '@/views/boxhilltravel_manager/enquiry/inbox';
import { INBOX_PERMS, loadInbox } from '@/views/boxhilltravel_manager/enquiry/inboxApi';
import { enquiryPagePath } from '@/views/boxhilltravel_manager/enquiry/inboxLinks';
import { loadStaffOptions } from '@/views/boxhilltravel_manager/enquiry/staffOptions';
import { departureFlags, formatMoneyList, monthLabel, trendSeries } from './dashboard/overviewData';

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

const menuTitle = (key: string) => {
  const entry = menuTitles[key];
  return entry ? (isZh.value ? entry.zh : entry.en) : key;
};

// ---- To-dos ----
const paidUnconfirmed = ref<TodoResult>({ state: 'loading' });
const pendingReviews = ref<TodoResult>({ state: 'loading' });
/* Enquiries page (sales enquiries + other messages): counted once from the same records it shows */
const salesAttention = ref<TodoResult>({ state: 'loading' });
const otherUnread = ref<TodoResult>({ state: 'loading' });
const salesHint = ref('');
const departing = ref<{ result: TodoResult; rows: OrderVO[] }>({ result: { state: 'loading' }, rows: [] });
/** Paid / confirmed orders whose return date has passed: still to be marked as traveled. */
const toMark = ref<TodoResult>({ state: 'loading' });
const departingRows = computed(() => departing.value.rows);
const departingRef = ref<HTMLElement>();

const scrollToDeparting = async () => {
  await nextTick();
  departingRef.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

interface Todo {
  key: string;
  label: string;
  hint: string;
  /** Hint with figures, replacing `hint` when set */
  hintText?: string;
  icon: Component;
  tone: 'blue' | 'green' | 'amber' | 'violet' | 'teal';
  show: boolean;
  result: TodoResult;
  open: () => void;
}

const todos = computed<Todo[]>(() => [
  {
    key: 'paid',
    label: 'homeTodoPaid',
    hint: 'homeTodoPaidHint',
    icon: Tickets,
    tone: 'blue',
    show: canOrders,
    result: paidUnconfirmed.value,
    open: () => go('order', { status: String(ORDER_STATUS_PAID) })
  },
  {
    key: 'departing',
    label: 'homeTodoDeparting',
    hint: 'homeTodoDepartingHint',
    icon: Van,
    tone: 'green',
    show: canOrders,
    result: departing.value.result,
    open: () => (departingRows.value.length ? scrollToDeparting() : go('order'))
  },
  {
    key: 'toMark',
    label: 'homeTodoToMark',
    hint: 'homeTodoToMarkHint',
    icon: Finished,
    tone: 'teal',
    show: canOrders,
    result: toMark.value,
    open: () => go('order', { view: 'toMark' })
  },
  {
    // Sales enquiries needing attention: new, unread or follow-up overdue (each enquiry once)
    key: 'salesAttention',
    label: 'homeTodoSalesAttention',
    hint: 'homeTodoSalesAttentionHint',
    hintText: salesHint.value,
    icon: ChatDotRound,
    tone: 'amber',
    show: canEnquiries,
    result: salesAttention.value,
    open: () => go('enquiry', { tab: 'sales', attention: '1' })
  },
  {
    // Other messages (general questions, feedback...) nobody has opened yet
    key: 'otherUnread',
    label: 'homeTodoOtherUnread',
    hint: 'homeTodoOtherUnreadHint',
    icon: ChatLineRound,
    tone: 'amber',
    show: canEnquiries,
    result: otherUnread.value,
    open: () => go('enquiry', { tab: 'other', unread: '1' })
  },
  {
    key: 'reviews',
    label: 'homeTodoReviews',
    hint: 'homeTodoReviewsHint',
    icon: Star,
    tone: 'violet',
    show: canReviews,
    result: pendingReviews.value,
    open: () => go('review', { status: String(REVIEW_STATUS_PENDING) })
  }
]);

/** A card disappears when the user lacks the permission or the API answers 403. */
const visibleTodos = computed(() => todos.value.filter(todo => todo.show && todo.result.state !== 'hidden'));

const loadDeparting = async () => {
  departing.value = { result: { state: 'loading' }, rows: [] };
  toMark.value = { state: 'loading' };
  try {
    // Only paid and confirmed orders can depart; read the most recent ones of each (no departure filter exists yet).
    const pages = await Promise.all(
      [ORDER_STATUS_PAID, ORDER_STATUS_CONFIRMED].map(status => listOrder({ pageNum: 1, pageSize: DEPARTING_SCAN_LIMIT, status }))
    );
    const rows = pages.flatMap(page => page.data?.rows ?? []);
    const partial = pages.some(page => Number(page.data?.total ?? 0) > (page.data?.rows?.length ?? 0));
    const soon = departingSoon(rows, today);
    departing.value = { result: { state: 'ok', count: soon.length, partial }, rows: soon };
    toMark.value = { state: 'ok', count: backFromTrip(rows, today).length, partial };
  } catch (error) {
    departing.value = { result: isForbidden(error) ? { state: 'hidden' } : { state: 'error' }, rows: [] };
    toMark.value = departing.value.result;
  }
};

// ---- Latest activity ----
const latestOrders = ref<OrderVO[]>([]);
const latestOrdersLoading = ref(false);
const ordersHidden = ref(false);
const latestEnquiries = ref<InboxRow[]>([]);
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
  salesAttention.value = { state: 'loading' };
  otherUnread.value = { state: 'loading' };
  try {
    const { rows, truncated } = await loadInbox();
    inboxOverrides.value = readOverrides();
    const counts = inboxCounts(rows, inboxOverrides.value);
    salesAttention.value = { state: 'ok', count: counts.salesAttention, partial: truncated };
    otherUnread.value = { state: 'ok', count: counts.otherUnread, partial: truncated };
    salesHint.value = bt('homeTodoSalesAttentionDetail', { fresh: counts.salesNew, overdue: counts.salesOverdue });
    latestEnquiries.value = rows.slice(0, 8);
  } catch (error) {
    const hidden = isForbidden(error);
    if (hidden) enquiriesHidden.value = true;
    salesAttention.value = hidden ? { state: 'hidden' } : { state: 'error' };
    otherUnread.value = salesAttention.value;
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
    legend: { data: [bt('homeOverviewOrders'), bt('homeOverviewRevenueShort')] },
    grid: { left: 48, right: 20, top: 40, bottom: 30 },
    xAxis: { type: 'category', data: series.labels.map(m => monthLabel(m, isZh.value)) },
    yAxis: [{ type: 'value' }, { type: 'value', splitLine: { show: false } }],
    series: [
      { name: bt('homeOverviewOrders'), type: 'bar', data: series.orders },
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
  if (canOrders) {
    paidUnconfirmed.value = { state: 'loading' };
    jobs.push(
      settleCount(async () => (await listOrder({ pageNum: 1, pageSize: 1, status: ORDER_STATUS_PAID })).data).then(r => (paidUnconfirmed.value = r)),
      loadDeparting(),
      loadLatestOrders()
    );
  }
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

// ---- Quick links ----
/** Resolved URL of each page (menus are loaded before this page renders). */
const links = computed(() => Object.fromEntries((Object.keys(PAGES) as PageName[]).map(page => [page, can(page) ? pagePath(page) : undefined])) as Record<PageName, string | undefined>);

interface QuickLink {
  page: PageName;
  key: string;
  label: string;
  icon: Component;
  path: string;
  /** Unread count shown on the button ('' for none) */
  badge: string;
}

/** Unread messages on the "Customer messages" button: '' while loading, on error or at 0 */
const countBadge = (result: TodoResult) => {
  if (result.state !== 'ok' || !result.count) return '';
  return result.count > 99 ? '99+' : String(result.count);
};
const attentionBadge = computed(() => countBadge(salesAttention.value));
const otherUnreadBadge = computed(() => countBadge(otherUnread.value));

const quickLinks = computed(() => {
  const list: Array<Omit<QuickLink, 'path'> & { path?: string }> = (['order', 'enquiry', 'tour', 'destination', 'review'] as PageName[]).map(page => ({
    page,
    key: PAGES[page].key as string,
    label: menuTitle(PAGES[page].key),
    icon: PAGES[page].icon as Component,
    path: page === 'enquiry' && links.value.enquiry ? `${links.value.enquiry}?tab=sales` : links.value[page],
    badge: page === 'enquiry' ? attentionBadge.value : ''
  }));
  // Other messages: the second tab of Enquiries (what used to be Messages)
  if (links.value.enquiry) {
    list.push({
      page: 'enquiry',
      key: 'enquiry-other',
      label: bt('inboxOtherTab'),
      icon: ChatLineRound,
      path: `${links.value.enquiry}?tab=other`,
      badge: otherUnreadBadge.value
    });
  }
  return list.filter((link): link is QuickLink => Boolean(link.path));
});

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
</style>
