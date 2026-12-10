<template>
  <div class="wb-page">
    <div class="wb-chips" role="tablist">
      <button
        v-for="item in TABS"
        :key="item.key"
        type="button"
        role="tab"
        class="wb-chip"
        :class="{ active: tab === item.key }"
        :aria-selected="tab === item.key"
        :data-testid="`wb-review-tab-${item.key}`"
        @click="router.replace({ query: { tab: item.key } })"
      >
        {{ bt(item.label) }}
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
        <li v-for="review in rows" :key="review.id">
          <article class="wb-card" :data-testid="`wb-review-${review.id}`">
            <div class="wb-card-top">
              <div class="wb-review-who">
                <p class="wb-card-title">{{ review.nickname || '-' }}</p>
                <el-rate :model-value="Number(review.rating) || 0" disabled size="small" />
              </div>
              <el-tag size="small" :type="statusType(review.status)" class="wb-tag">
                {{ statusLabel(review.status) }}
              </el-tag>
            </div>
            <p v-if="review.tourName" class="wb-card-sub">{{ bt('mwReviewOnTour', { tour: review.tourName }) }}</p>
            <p v-if="review.title" class="wb-review-title">{{ review.title }}</p>
            <p class="wb-review-text" :class="{ clamp: !expanded.has(review.id) }" @click="toggle(review.id)">
              {{ review.content }}
            </p>
            <p v-if="review.status === 2 && review.rejectReason" class="wb-note">
              {{ bt('rejectReason') }}: {{ review.rejectReason }}
            </p>
            <p class="wb-note">{{ relativeTime(review.createTime) }}</p>
            <div v-if="canAudit && review.source !== 1 && review.status !== undefined" class="wb-actions">
              <button
                v-if="review.status !== 1"
                type="button"
                class="wb-action primary"
                :disabled="busy === review.id"
                :data-testid="`wb-approve-${review.id}`"
                @click="approve(review)"
              >
                <el-icon><Check /></el-icon>
                {{ bt('approve') }}
              </button>
              <button
                v-if="review.status !== 2"
                type="button"
                class="wb-action danger"
                :disabled="busy === review.id"
                :data-testid="`wb-reject-${review.id}`"
                @click="reject(review)"
              >
                <el-icon><Close /></el-icon>
                {{ bt('reject') }}
              </button>
            </div>
          </article>
        </li>
      </ul>
      <el-button v-if="rows.length < total" class="wb-more" size="large" :loading="loading" @click="loadMore">
        {{ bt('mwLoadMore') }}
      </el-button>
    </template>
  </div>
</template>

<script setup name="WorkbenchReviews" lang="ts">
import type { TagProps } from 'element-plus';
import { Check, Close } from '@element-plus/icons-vue';
import { ElMessageBox } from 'element-plus';
import { onActivated, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { ReviewVO } from '@/api/boxhilltravel_manager/review/types';
import { auditReview, listReview } from '@/api/boxhilltravel_manager/review';
import modal from '@/plugins/modal';
import { canDo, useWorkbench } from './useWorkbench';

const TABS = [
  { key: 'pending', label: 'pending', status: 0 },
  { key: 'approved', label: 'approved', status: 1 },
  { key: 'rejected', label: 'rejected', status: 2 },
  { key: 'all', label: 'mwTabAll', status: undefined }
] as const;
type Tab = (typeof TABS)[number]['key'];
const PAGE_SIZE = 20;

const { bt, relativeTime } = useWorkbench();
const route = useRoute();
const router = useRouter();
const canAudit = canDo('reviewAudit');

const tab = ref<Tab>('pending');
const rows = ref<ReviewVO[]>([]);
const total = ref(0);
const pageNum = ref(1);
const loading = ref(false);
const error = ref(false);
const busy = ref<string | number>();
const expanded = ref(new Set<string | number>());

const statusLabel = (status?: number) => {
  const item = TABS.find(entry => entry.status === status);
  return item ? bt(item.label) : '-';
};
const statusType = (status?: number): TagProps['type'] =>
  status === 1 ? 'success' : status === 2 ? 'danger' : 'warning';

const toggle = (id: string | number) => {
  const next = new Set(expanded.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  expanded.value = next;
};

const loadPage = async (append: boolean) => {
  if (!canDo('reviews')) return;
  loading.value = true;
  error.value = false;
  try {
    const res = await listReview({
      pageNum: pageNum.value,
      pageSize: PAGE_SIZE,
      status: TABS.find(item => item.key === tab.value)?.status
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

const approve = async (review: ReviewVO) => {
  try {
    await modal.confirm(bt('confirmApproveReview'));
  } catch {
    return;
  }
  busy.value = review.id;
  try {
    await auditReview({ id: review.id, status: 1 });
    modal.msgSuccess(bt('approved'));
    await reload();
  } finally {
    busy.value = undefined;
  }
};

const reject = async (review: ReviewVO) => {
  let reason = '';
  try {
    const result = await ElMessageBox.prompt(bt('mwConfirmRejectReview'), bt('reject'), {
      confirmButtonText: bt('reject'),
      cancelButtonText: bt('cancel'),
      confirmButtonClass: 'el-button--danger',
      inputPlaceholder: bt('rejectReason'),
      type: 'warning'
    });
    reason = String(result.value ?? '').trim();
  } catch {
    return;
  }
  busy.value = review.id;
  try {
    await auditReview({ id: review.id, status: 2, rejectReason: reason || undefined });
    modal.msgSuccess(bt('rejected'));
    await reload();
  } finally {
    busy.value = undefined;
  }
};

watch(
  () => route.query.tab,
  value => {
    if (route.name !== 'WorkbenchReviews') return;
    const next = (TABS.find(item => item.key === value)?.key ?? 'pending') as Tab;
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

.wb-tag {
  flex: none;
}

.wb-review-who {
  min-width: 0;
}

.wb-review-title {
  margin: 10px 0 0;
  font-weight: 600;
}

.wb-review-text {
  margin: 6px 0 0;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;

  &.clamp {
    display: -webkit-box;
    -webkit-line-clamp: 4;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
}
</style>
