<template>
  <div class="wb-page">
    <div class="wb-head">
      <div>
        <p class="wb-hello">{{ userName ? bt('mwHello', { name: userName }) : bt('mwTitle') }}</p>
        <p class="wb-muted">{{ todayLabel }}</p>
      </div>
      <button type="button" class="wb-round" :aria-label="bt('homeRefresh')" :disabled="loading" @click="loadAll">
        <el-icon :size="20" :class="{ spin: loading }"><Refresh /></el-icon>
      </button>
    </div>

    <h2 class="wb-h2">{{ bt('homeTodos') }}</h2>
    <p v-if="!visibleTodos.length" class="wb-empty">{{ bt('mwNoAccess') }}</p>
    <div class="wb-todos">
      <button
        v-for="todo in visibleTodos"
        :key="todo.key"
        type="button"
        class="wb-todo"
        :class="[`tone-${todo.tone}`, { clear: todo.result.state === 'ok' && todo.result.count === 0 }]"
        :data-testid="`wb-todo-${todo.key}`"
        @click="router.push(todo.to)"
      >
        <span class="wb-todo-icon">
          <el-icon :size="22"><component :is="todo.icon" /></el-icon>
        </span>
        <span class="wb-todo-body">
          <span class="wb-todo-label">{{ bt(todo.label) }}</span>
          <span class="wb-todo-hint">
            {{
              todo.result.state === 'error'
                ? bt('homeLoadFailed')
                : todo.result.state === 'ok' && todo.result.count === 0
                  ? bt('homeAllClear')
                  : bt(todo.hint)
            }}
          </span>
        </span>
        <span class="wb-todo-count">
          <el-skeleton v-if="todo.result.state === 'loading'" animated :rows="0" class="wb-count-skeleton" />
          <template v-else>{{ countText(todo.result) }}</template>
        </span>
      </button>
    </div>
    <p v-if="scanPartial" class="wb-note">{{ bt('mwScanPartial', { n: DEPARTING_SCAN_LIMIT }) }}</p>
  </div>
</template>

<script setup name="WorkbenchHome" lang="ts">
import type { Component } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { ChatLineRound, Finished, Refresh, Star, Tickets, Van } from '@element-plus/icons-vue';
import { computed, onActivated, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { CountResult } from '@/views/dashboard/homeData';
import { listCustomerContactUs } from '@/api/boxhilltravel_manager/contact_us';
import { listOrder } from '@/api/boxhilltravel_manager/order';
import { listReview } from '@/api/boxhilltravel_manager/review';
import { useUserStore } from '@/store/modules/user';
import { backFromTrip } from '@/views/boxhilltravel_manager/order/orderView';
import {
  countText,
  DEPARTING_SCAN_LIMIT,
  departingSoon,
  ENQUIRY_UNREAD,
  isForbidden,
  ORDER_STATUS_CONFIRMED,
  ORDER_STATUS_PAID,
  REVIEW_STATUS_PENDING,
  settleCount
} from '@/views/dashboard/homeData';
import { canDo, useWorkbench } from './useWorkbench';

type TodoResult = CountResult | { state: 'loading' };

const { bt, isZh } = useWorkbench();
const router = useRouter();
const userStore = useUserStore();
const userName = computed(() => userStore.nickname || '');
const todayLabel = computed(() =>
  new Intl.DateTimeFormat(isZh.value ? 'zh-CN' : 'en-AU', { weekday: 'long', day: 'numeric', month: 'long' }).format(
    new Date()
  )
);

const canOrders = canDo('orders');
const canEnquiries = canDo('messages');
const canReviews = canDo('reviews');

const paid = ref<TodoResult>({ state: 'loading' });
const departing = ref<TodoResult>({ state: 'loading' });
const toMark = ref<TodoResult>({ state: 'loading' });
const unread = ref<TodoResult>({ state: 'loading' });
const pendingReviews = ref<TodoResult>({ state: 'loading' });
const scanPartial = computed(() => departing.value.state === 'ok' && Boolean(departing.value.partial));

interface Todo {
  key: string;
  label: string;
  hint: string;
  icon: Component;
  tone: string;
  show: boolean;
  result: TodoResult;
  to: RouteLocationRaw;
}

/** The same five to-dos as the desktop home page; each opens the matching workbench list. */
const todos = computed<Todo[]>(() => [
  {
    key: 'paid',
    label: 'homeTodoPaid',
    hint: 'homeTodoPaidHint',
    icon: Tickets,
    tone: 'blue',
    show: canOrders,
    result: paid.value,
    to: { name: 'WorkbenchOrders', query: { tab: 'paid' } }
  },
  {
    key: 'departing',
    label: 'homeTodoDeparting',
    hint: 'homeTodoDepartingHint',
    icon: Van,
    tone: 'green',
    show: canOrders,
    result: departing.value,
    to: { name: 'WorkbenchOrders', query: { tab: 'departing' } }
  },
  {
    key: 'enquiries',
    label: 'homeTodoEnquiries',
    hint: 'homeTodoEnquiriesHint',
    icon: ChatLineRound,
    tone: 'amber',
    show: canEnquiries,
    result: unread.value,
    to: { name: 'WorkbenchMessages', query: { tab: 'unread' } }
  },
  {
    key: 'reviews',
    label: 'homeTodoReviews',
    hint: 'homeTodoReviewsHint',
    icon: Star,
    tone: 'violet',
    show: canReviews,
    result: pendingReviews.value,
    to: { name: 'WorkbenchReviews', query: { tab: 'pending' } }
  },
  {
    key: 'toMark',
    label: 'homeTodoToMark',
    hint: 'homeTodoToMarkHint',
    icon: Finished,
    tone: 'teal',
    show: canOrders,
    result: toMark.value,
    to: { name: 'WorkbenchOrders', query: { tab: 'toMark' } }
  }
]);

const visibleTodos = computed(() => todos.value.filter(todo => todo.show && todo.result.state !== 'hidden'));

const loadDeparting = async () => {
  departing.value = { state: 'loading' };
  toMark.value = { state: 'loading' };
  try {
    const today = new Date();
    const pages = await Promise.all(
      [ORDER_STATUS_PAID, ORDER_STATUS_CONFIRMED].map(status =>
        listOrder({ pageNum: 1, pageSize: DEPARTING_SCAN_LIMIT, status })
      )
    );
    const rows = pages.flatMap(page => page.data?.rows ?? []);
    const partial = pages.some(page => Number(page.data?.total ?? 0) > (page.data?.rows?.length ?? 0));
    departing.value = { state: 'ok', count: departingSoon(rows, today).length, partial };
    toMark.value = { state: 'ok', count: backFromTrip(rows, today).length, partial };
  } catch (error) {
    departing.value = isForbidden(error) ? { state: 'hidden' } : { state: 'error' };
    toMark.value = departing.value;
  }
};

const loading = ref(false);
const loadAll = async () => {
  loading.value = true;
  const jobs: Promise<unknown>[] = [];
  if (canOrders) {
    paid.value = { state: 'loading' };
    jobs.push(
      settleCount(async () => (await listOrder({ pageNum: 1, pageSize: 1, status: ORDER_STATUS_PAID })).data).then(
        r => (paid.value = r)
      ),
      loadDeparting()
    );
  }
  if (canEnquiries) {
    unread.value = { state: 'loading' };
    jobs.push(
      settleCount(
        async () => (await listCustomerContactUs({ pageNum: 1, pageSize: 1, readStatus: ENQUIRY_UNREAD })).data
      ).then(r => (unread.value = r))
    );
  }
  if (canReviews) {
    pendingReviews.value = { state: 'loading' };
    jobs.push(
      settleCount(async () => (await listReview({ pageNum: 1, pageSize: 1, status: REVIEW_STATUS_PENDING })).data).then(
        r => (pendingReviews.value = r)
      )
    );
  }
  await Promise.allSettled(jobs);
  loading.value = false;
};

let loadedOnce = false;
onMounted(async () => {
  await loadAll();
  loadedOnce = true;
});
// Counts change after work in the other tabs: refresh when coming back
onActivated(() => {
  if (loadedOnce && !loading.value) loadAll();
});
</script>

<style lang="scss" scoped>
@use './workbench.scss';

.wb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 4px 0 16px;
}

.wb-hello {
  margin: 0 0 2px;
  font-size: 20px;
  font-weight: 600;
}

.wb-todos {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.wb-todo {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 76px;
  padding: 12px 14px;
  border: 1px solid var(--wb-line);
  border-radius: 14px;
  background: var(--wb-card);
  color: var(--wb-text);
  text-align: left;
  font: inherit;
  cursor: pointer;

  &:active {
    background: var(--el-fill-color-light);
  }

  &.clear .wb-todo-count {
    color: var(--wb-muted);
  }
}

.wb-todo-icon {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
}

.tone-blue .wb-todo-icon {
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}
.tone-green .wb-todo-icon {
  color: var(--el-color-success);
  background: var(--el-color-success-light-9);
}
.tone-amber .wb-todo-icon {
  color: var(--el-color-warning);
  background: var(--el-color-warning-light-9);
}
.tone-violet .wb-todo-icon {
  color: #8b5cf6;
  background: rgba(139, 92, 246, 0.12);
}
.tone-teal .wb-todo-icon {
  color: #0d9488;
  background: rgba(13, 148, 136, 0.12);
}

.wb-todo-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.wb-todo-label {
  font-weight: 600;
  line-height: 1.3;
}

.wb-todo-hint {
  font-size: 13px;
  color: var(--wb-muted);
  line-height: 1.35;
}

.wb-todo-count {
  flex: none;
  min-width: 40px;
  text-align: right;
  font-size: 26px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.wb-count-skeleton {
  width: 40px;
}

.spin {
  animation: wb-spin 1s linear infinite;
}

@keyframes wb-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
