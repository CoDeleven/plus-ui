<template>
  <div class="p-2 page-shell boxhilltravel_manager-review-page">
    <bht-filter-panel ref="queryFormRef" v-model:show="showSearch" :model="queryParams" :extra="[dateRange]" @search="handleQuery" @reset="resetQuery">
      <el-form-item :label="bt('tour')" prop="tourId">
        <el-select v-model="queryParams.tourId" :placeholder="bt('anyStatus')" clearable filterable @change="handleQuery">
          <el-option v-for="tour in tourOptions" :key="tour.id" :label="tour.name" :value="tour.id" />
        </el-select>
      </el-form-item>
      <el-form-item :label="bt('keyword')" prop="keyword">
        <el-input v-model="queryParams.keyword" :placeholder="bt('titleContent')" clearable />
      </el-form-item>
      <el-form-item :label="bt('status')" prop="status">
        <el-select v-model="queryParams.status" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
          <el-option v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>
      <el-form-item :label="bt('source')" prop="source">
        <el-select v-model="queryParams.source" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
          <el-option v-for="item in sourceOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>
      <el-form-item class="bht-filter-span-2" :label="bt('published')">
        <el-date-picker
          v-model="dateRange"
          value-format="YYYY-MM-DD HH:mm:ss"
          type="daterange"
          range-separator="-"
          :start-placeholder="bt('start')"
          :end-placeholder="bt('end')"
          :default-time="[new Date(2000, 1, 1, 0, 0, 0), new Date(2000, 1, 1, 23, 59, 59)]"
          @change="handleQuery"
        />
      </el-form-item>
    </bht-filter-panel>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ bt('reviews') }}</h3>
          </div>
          <div class="toolbar-actions">
            <el-button v-hasPermi="['boxhilltravel_manager:review:add']" type="primary" plain icon="Plus" @click="handleAdd">{{ bt('add') }}</el-button>
            <el-button v-if="!single" v-hasPermi="['boxhilltravel_manager:review:edit']" type="success" plain icon="Edit" @click="handleUpdate()">{{ bt('edit') }}</el-button>
            <el-button v-if="!multiple" v-hasPermi="['boxhilltravel_manager:review:remove']" type="danger" plain icon="Delete" @click="handleDelete()">{{ bt('delete') }} ({{ ids.length }})</el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
          </div>
        </div>
      </template>

      <el-table v-loading="loading" border class="data-table" :data="reviewList" @selection-change="handleSelectionChange">

        <template #empty>

          <bht-empty :filtered="filtersInUse" @clear="resetQuery" />

        </template>
        <el-table-column type="selection" width="44" align="center" />
        <el-table-column :label="bt('avatar')" align="center" width="64">
          <template #default="scope">
            <el-avatar :size="32" :src="scope.row.userAvatar || scope.row.avatar">{{ avatarInitial(scope.row.nickname) }}</el-avatar>
          </template>
        </el-table-column>
        <el-table-column :label="bt('nickname')" prop="nickname" min-width="130" show-overflow-tooltip />
        <el-table-column :label="bt('tour')" prop="tourName" min-width="220" show-overflow-tooltip />
        <el-table-column :label="bt('orderNo')" min-width="170">
          <template #default="scope">
            <template v-if="scope.row.orderId">
              <el-link
                v-if="orderNos[String(scope.row.orderId)]"
                type="primary"
                underline="never"
                :title="bt('openOrder')"
                @click="openOrder(scope.row.orderId)"
              >
                {{ orderNos[String(scope.row.orderId)] }}
              </el-link>
              <span v-else class="bht-cell-sub">{{ bt('orderIdShort', { id: scope.row.orderId }) }}</span>
            </template>
            <span v-else class="bht-cell-sub">{{ scope.row.source === 1 ? bt('addedByStaff') : '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('title')" prop="title" min-width="180" show-overflow-tooltip />
        <el-table-column :label="bt('content')" prop="content" min-width="260" show-overflow-tooltip />
        <el-table-column :label="bt('rating')" align="center" width="150">
          <template #default="scope">
            <el-rate :model-value="scope.row.rating" disabled />
          </template>
        </el-table-column>
        <el-table-column :label="bt('source')" align="center" prop="source" width="120">
          <template #default="scope">
            <el-tag size="small" :type="scope.row.source === 2 ? 'success' : 'info'">{{ sourceLabel(scope.row.source) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="bt('status')" align="center" prop="status" width="120">
          <template #default="scope">
            <el-tag size="small" :type="statusTagType(scope.row.status)">{{ statusLabel(scope.row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="bt('featured')" align="center" prop="featured" :width="canEditReview ? 110 : 130">
          <template #default="scope">
            <el-switch
              v-if="canEditReview"
              v-model="scope.row.featured"
              :active-value="1"
              :inactive-value="0"
              :disabled="scope.row.status !== 1"
              @change="handleFeaturedChange(scope.row)"
            />
            <el-tag v-else size="small" :type="scope.row.featured === 1 ? 'success' : 'info'" disable-transitions>{{ scope.row.featured === 1 ? bt('featured') : bt('notFeatured') }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="bt('published')" align="center" prop="publishedAt" width="170">
          <template #default="scope">
            {{ scope.row.publishedAt ? parseTime(scope.row.publishedAt) : '-' }}
          </template>
        </el-table-column>
        <el-table-column :label="bt('action')" align="center" fixed="right" width="200">
          <template #default="scope">
            <div class="bht-row-actions">
              <el-button v-if="showAuditActions(scope.row)" v-hasPermi="['boxhilltravel_manager:review:audit']" link type="primary" :disabled="scope.row.status === 1" @click="handleApprove(scope.row)">{{ bt('approve') }}</el-button>
              <el-button v-if="showAuditActions(scope.row)" v-hasPermi="['boxhilltravel_manager:review:audit']" link type="primary" :disabled="scope.row.status === 2" @click="handleReject(scope.row)">{{ bt('reject') }}</el-button>
              <el-button v-hasPermi="['boxhilltravel_manager:review:edit']" link type="primary" @click="handleUpdate(scope.row)">{{ bt('edit') }}</el-button>
              <el-button v-hasPermi="['boxhilltravel_manager:review:remove']" link type="danger" @click="handleDelete(scope.row)">{{ bt('delete') }}</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <pagination
        v-show="total > 0"
        v-model:page="queryParams.pageNum"
        v-model:limit="queryParams.pageSize"
        :total="total"
        @pagination="getList"
      />
    </el-card>

    <el-dialog :title="dialog.title" v-model="dialog.visible" width="720px" append-to-body>
      <el-form ref="reviewFormRef" :model="form" :rules="rules" label-width="110px">
        <el-form-item :label="bt('tour')" prop="tourId">
          <el-select v-model="form.tourId" :placeholder="bt('tour')" filterable>
            <el-option v-for="tour in tourOptions" :key="tour.id" :label="tour.name" :value="tour.id" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('nickname')" prop="nickname">
          <el-input v-model="form.nickname" :placeholder="bt('reviewerNickname')" />
        </el-form-item>
        <el-form-item :label="bt('avatar')" prop="avatar">
          <div v-if="isUrl(form.avatar)" class="avatar-url-editor">
            <el-avatar :size="56" :src="form.avatar">{{ avatarInitial(form.nickname) }}</el-avatar>
            <el-input v-model="form.avatar" :placeholder="bt('avatarUrl')" />
          </div>
          <image-upload v-else v-model="form.avatar" :limit="1" />
        </el-form-item>
        <el-form-item :label="bt('title')" prop="title">
          <el-input v-model="form.title" :placeholder="bt('reviewTitle')" />
        </el-form-item>
        <el-form-item :label="bt('content')" prop="content">
          <el-input v-model="form.content" type="textarea" :rows="5" :placeholder="bt('reviewContent')" />
        </el-form-item>
        <el-form-item :label="bt('rating')" prop="rating">
          <el-rate v-model="form.rating" />
        </el-form-item>
        <el-form-item :label="bt('sort')" prop="sortOrder">
          <el-input-number v-model="form.sortOrder" controls-position="right" :min="0" />
        </el-form-item>
        <el-form-item :label="bt('featured')" prop="featured">
          <el-switch v-model="form.featured" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item :label="bt('status')" prop="status">
          <el-select v-model="form.status" :placeholder="bt('status')">
            <el-option v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('publishedAt')" prop="publishedAt">
          <el-date-picker
            v-model="form.publishedAt"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            :placeholder="bt('publishedTime')"
            clearable
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button v-if="checkPermi([form.id ? 'boxhilltravel_manager:review:edit' : 'boxhilltravel_manager:review:add'])" :loading="buttonLoading" type="primary" @click="submitForm">{{ bt('confirm') }}</el-button>
          <el-button @click="cancel">{{ bt('cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="Review" lang="ts">
import { activeFilterCount } from '@/components/BhtFilterPanel/activeFilters';
import {
  addReview,
  auditReview,
  changeReviewFeatured,
  delReview,
  getReview,
  listReview,
  updateReview
} from '@/api/boxhilltravel_manager/review';
import type { ReviewForm, ReviewQuery, ReviewVO } from '@/api/boxhilltravel_manager/review/types';
import { getOrder } from '@/api/boxhilltravel_manager/order';
import { listTour } from '@/api/boxhilltravel_manager/tour';
import { checkPermi } from '@/utils/permission';
import { useMenuNav } from '../useMenuNav';
import type { TourVO } from '@/api/boxhilltravel_manager/tour/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useDateRangeQuery } from '@/hooks/form/useDateRangeQuery';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import modal from '@/plugins/modal';
import { parseTime } from '@/utils/ruoyi';
import { useBoxhillI18n } from '../useBoxhillI18n';
import { queryInt, useRouteFilter } from '../useRouteFilter';

const { bt } = useBoxhillI18n();
const statusOptions = computed(() => [
  { label: bt('pending'), value: 0 },
  { label: bt('published'), value: 1 },
  { label: bt('rejected'), value: 2 }
]);

const sourceOptions = computed(() => [
  { label: bt('manager'), value: 1 },
  { label: bt('customer'), value: 2 }
]);

const reviewList = ref<ReviewVO[]>([]);
const tourOptions = ref<TourVO[]>([]);
const buttonLoading = ref(false);
const total = ref(0);
const queryFormRef = ref<ElFormInstance>();
const reviewFormRef = ref<ElFormInstance>();
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const { dateRange, applyDateRange, resetDateRange } = useDateRangeQuery('PublishedAt');

const initFormData: ReviewForm = {
  id: undefined,
  tourId: undefined,
  orderId: undefined,
  customerUserId: undefined,
  nickname: undefined,
  avatar: undefined,
  title: undefined,
  content: undefined,
  rating: 5,
  source: 1,
  status: 1,
  featured: 0,
  sortOrder: 0,
  publishedAt: undefined,
  rejectReason: undefined
};

const data = reactive<PageData<ReviewForm, ReviewQuery>>({
  form: { ...initFormData },
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    tourId: undefined,
    keyword: undefined,
    status: undefined,
    source: undefined,
    params: {}
  },
  rules: {}
});

const { queryParams, form } = toRefs(data);
// computed so the messages follow a language switch
const rules = computed(() => ({
  tourId: [{ required: true, message: bt('tourRequired'), trigger: 'change' }],
  nickname: [{ required: true, message: bt('nicknameRequired'), trigger: 'blur' }],
  title: [{ required: true, message: bt('titleRequired'), trigger: 'blur' }],
  content: [{ required: true, message: bt('contentRequired'), trigger: 'blur' }],
  rating: [{ required: true, message: bt('ratingRequired'), trigger: 'change' }]
}));

// Opened from a link (e.g. the home page): /review?status=0
useRouteFilter(query => {
  queryParams.value.status = queryInt(query, 'status');
  queryParams.value.pageNum = 1;
}, () => getList());
const { ids, single, multiple, handleSelectionChange } = useTableSelection<ReviewVO>(item => item.id);
const { dialog, resetForm: reset, openDialog, showDialog, closeDialog } = useFormDialog({
  form,
  formRef: reviewFormRef,
  initialFormData: initFormData
});

/**
 * Order number of each review's order. The review list only returns the order id, so the numbers
 * are read one by one (at most one page of reviews); needs the order query permission.
 */
const orderNos = ref<Record<string, string>>({});
const { openPage } = useMenuNav();
const canQueryOrders = checkPermi(['boxhilltravel_manager:order:query']);
const canEditReview = checkPermi(['boxhilltravel_manager:review:edit']);

const loadOrderNos = async (reviews: ReviewVO[]) => {
  if (!canQueryOrders) return;
  const missing = [...new Set(reviews.map(review => review.orderId).filter(id => id != null && id !== '').map(String))].filter(
    id => !orderNos.value[id]
  );
  const found = await Promise.all(
    missing.map(id =>
      getOrder(id)
        .then(res => [id, res.data?.orderNo] as const)
        .catch(() => [id, undefined] as const)
    )
  );
  const next = { ...orderNos.value };
  for (const [id, orderNo] of found) if (orderNo) next[id] = orderNo;
  orderNos.value = next;
};

const openOrder = (orderId: string | number) => {
  const orderNo = orderNos.value[String(orderId)];
  if (orderNo) openPage('boxhilltravel_manager/order', { orderNo });
};

const getList = async () => {
  await withLoading(async () => {
    const res = await listReview(applyDateRange(queryParams.value));
    reviewList.value = res.data?.rows || [];
    total.value = res.data?.total || 0;
  });
  loadOrderNos(reviewList.value);
};

const getTourOptions = async () => {
  const res = await listTour({ pageNum: 1, pageSize: 1000, status: 1 });
  tourOptions.value = res.data?.rows || [];
};

/** Filters in use: the empty table then offers "Clear filters" */
const filtersInUse = computed(() => activeFilterCount(queryParams.value, [], [dateRange.value]) > 0);

const handleQuery = () => {
  queryParams.value.pageNum = 1;
  getList();
};

const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  pageSizeKey: 'pageSize',
  initialPageSize: 10,
  resetExtras: resetDateRange,
  afterReset: handleQuery
});

const handleAdd = () => {
  openDialog(bt('addReview'));
};

const handleUpdate = async (row?: Partial<ReviewVO>) => {
  reset();
  const id = row?.id || ids.value[0];
  const res = await getReview(id);
  Object.assign(form.value, res.data);
  showDialog(bt('editReview'));
};

const submitForm = () => {
  reviewFormRef.value?.validate(async (valid: boolean) => {
    if (!valid) return;
    buttonLoading.value = true;
    try {
      if (form.value.id) {
        await updateReview(form.value);
      } else {
        await addReview(form.value);
      }
      modal.msgSuccess(bt('saved'));
      closeDialog();
      await getList();
    } finally {
      buttonLoading.value = false;
    }
  });
};

const cancel = () => {
  reset();
  closeDialog();
};

const handleDelete = async (row?: Partial<ReviewVO>) => {
  const reviewIds = row?.id || ids.value;
  await modal.confirm(bt('confirmDeleteReview', { ids: reviewIds }));
  await delReview(reviewIds);
  modal.msgSuccess(bt('deleted'));
  await getList();
};

const handleApprove = async (row: ReviewVO) => {
  await modal.confirm(bt('confirmApproveReview'));
  await auditReview({ id: row.id, status: 1 });
  modal.msgSuccess(bt('approved'));
  await getList();
};

const handleReject = async (row: ReviewVO) => {
  const result = await modal.prompt(bt('rejectReason'));
  await auditReview({ id: row.id, status: 2, rejectReason: result.value });
  modal.msgSuccess(bt('rejected'));
  await getList();
};

const handleFeaturedChange = async (row: ReviewVO) => {
  try {
    await changeReviewFeatured({ id: row.id, featured: row.featured });
    modal.msgSuccess(bt('updated'));
  } catch (err) {
    row.featured = row.featured === 1 ? 0 : 1;
  }
};

const avatarInitial = (name?: string) => (name || bt('userInitial')).slice(0, 1).toUpperCase();
const isUrl = (value?: string) => Boolean(value && (/^https?:\/\//.test(value) || value.startsWith('//')));
const showAuditActions = (row: ReviewVO) => row.source !== 1;
const sourceLabel = (source?: number) => sourceOptions.value.find(item => item.value === source)?.label || '-';
const statusLabel = (status?: number) => statusOptions.value.find(item => item.value === status)?.label || '-';
const statusTagType = (status?: number) => {
  if (status === 1) return 'success';
  if (status === 2) return 'danger';
  return 'warning';
};

onMounted(() => {
  getTourOptions();
  getList();
});
</script>

<style scoped>
.boxhilltravel_manager-review-page :deep(.el-rate) {
  justify-content: center;
}

.avatar-url-editor {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  width: 100%;
}
</style>
