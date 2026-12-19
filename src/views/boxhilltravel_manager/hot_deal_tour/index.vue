<template>
  <div class="p-2 page-shell boxhilltravel-manager-hot_deal_tour-page">
    <bht-filter-panel ref="queryFormRef" v-model:show="showSearch" :model="queryParams" @search="handleQuery" @reset="resetQuery">
      <el-form-item :label="bt('tourId')" prop="tourId">
        <el-input v-model="queryParams.tourId" :placeholder="bt('enterTourId')" clearable />
      </el-form-item>
    </bht-filter-panel>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ bt('hotDealTours') }}</h3>
          </div>
          <div class="toolbar-actions">
            <el-button type="primary" plain icon="Plus" @click="handleAdd" v-hasPermi="['boxhilltravel-manager:hot_deal_tour:add']">{{ bt('addTours') }}</el-button>
            <el-button v-if="!single" type="success" plain icon="Edit" @click="handleUpdate()" v-hasPermi="['boxhilltravel-manager:hot_deal_tour:edit']">{{ bt('editSort') }}</el-button>
            <el-button v-if="!multiple" type="danger" plain icon="Delete" @click="handleDelete()" v-hasPermi="['boxhilltravel-manager:hot_deal_tour:remove']">{{ bt('delete') }} ({{ ids.length }})</el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
          </div>
        </div>
      </template>

      <el-table v-loading="loading" border class="data-table" :data="hot_deal_tourList" @selection-change="handleSelectionChange">
        <el-table-column type="selection" width="44" align="center" />
        <el-table-column :label="bt('sortOrder')" align="center" prop="sortOrder" width="80" />
        <el-table-column :label="bt('cover')" align="center" width="72">
          <template #default="scope">
            <image-preview v-if="scope.row.tour?.coverImageUrl" :src="scope.row.tour.coverImageUrl" :width="48" :height="36" />
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('tour')" min-width="260" show-overflow-tooltip>
          <template #default="scope">
            <div class="bht-cell-stack">
              <span class="bht-cell-main">{{ scope.row.tour?.name || '-' }}</span>
              <span v-if="scope.row.tour?.code" class="bht-cell-sub">{{ scope.row.tour.code }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('days')" align="center" width="64">
          <template #default="scope">
            {{ scope.row.tour?.durationDays ?? '-' }}
          </template>
        </el-table-column>
        <el-table-column :label="bt('basePrice')" align="right" width="120">
          <template #default="scope">
            {{ scope.row.tour?.basePrice ?? '-' }}
          </template>
        </el-table-column>
        <el-table-column :label="bt('salePrice')" align="right" width="120">
          <template #default="scope">
            {{ scope.row.tour?.salePrice ?? '-' }}
          </template>
        </el-table-column>
        <el-table-column :label="bt('status')" align="center" width="130">
          <template #default="scope">
            <el-switch
              v-if="scope.row.tour && canEditTourStatus"
              v-model="scope.row.tour.status"
              :active-value="statusPublishedValue"
              :inactive-value="statusUnpublishedValue"
              :loading="tourStatusLoadingIds.includes(String(scope.row.tour.id))"
              :active-text="bt('on')"
              :inactive-text="bt('off')"
              inline-prompt
              @change="handleTourStatusChange(scope.row.tour)"
            />
            <el-tag v-else-if="scope.row.tour" size="small" :type="scope.row.tour.status === statusPublishedValue ? 'success' : 'info'" disable-transitions>{{ scope.row.tour.status === statusPublishedValue ? bt('published') : bt('draft') }}</el-tag>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column fixed="right" :label="bt('actions')" align="center" width="120">
          <template #default="scope">
            <div class="bht-row-actions">
              <el-button link type="primary" @click="handleUpdate(scope.row)" v-hasPermi="['boxhilltravel-manager:hot_deal_tour:edit']">{{ bt('editSort') }}</el-button>
              <el-button link type="danger" @click="handleDelete(scope.row)" v-hasPermi="['boxhilltravel-manager:hot_deal_tour:remove']">{{ bt('delete') }}</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <pagination v-show="total > 0" :total="total" v-model:page="queryParams.pageNum" v-model:limit="queryParams.pageSize" @pagination="getList" />
    </el-card>

    <el-dialog :title="bt('selectTours')" v-model="tourSelectVisible" width="980px" append-to-body @closed="handleTourSelectClosed">
      <el-form :model="tourSelectQuery" :inline="true" class="query-form">
        <el-form-item :label="bt('tourCode')">
          <el-input v-model="tourSelectQuery.code" :placeholder="bt('enterTourCode')" clearable @keyup.enter="handleTourSelectQuery" />
        </el-form-item>
        <el-form-item :label="bt('tourName')">
          <el-input v-model="tourSelectQuery.name" :placeholder="bt('enterTourName')" clearable @keyup.enter="handleTourSelectQuery" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" icon="Search" @click="handleTourSelectQuery">{{ bt('search') }}</el-button>
          <el-button icon="Refresh" @click="resetTourSelectQuery">{{ bt('reset') }}</el-button>
        </el-form-item>
      </el-form>

      <el-table
        v-loading="tourSelectLoading"
        border
        class="data-table"
        :data="tourSelectList"
        row-key="id"
        @selection-change="handleTourSelectChange"
      >
        <el-table-column type="selection" width="44" align="center" :selectable="isTourSelectable" />
        <el-table-column :label="bt('tourCode')" align="center" prop="code" min-width="140" />
        <el-table-column :label="bt('tourName')" align="center" prop="name" min-width="220" show-overflow-tooltip />
        <el-table-column :label="bt('cover')" align="center" width="100">
          <template #default="scope">
            <image-preview v-if="scope.row.coverImageUrl" :src="scope.row.coverImageUrl" :width="50" :height="50" />
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('days')" align="center" prop="durationDays" width="90" />
        <el-table-column :label="bt('basePrice')" align="center" prop="basePrice" width="120" />
        <el-table-column :label="bt('salePrice')" align="center" prop="salePrice" width="120" />
        <el-table-column :label="bt('status')" align="center" width="110">
          <template #default="scope">
            <el-tag :type="scope.row.status === statusPublishedValue ? 'success' : 'info'">
              {{ scope.row.status === statusPublishedValue ? bt('published') : bt('unpublished') }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>

      <pagination
        v-show="tourSelectTotal > 0"
        :total="tourSelectTotal"
        v-model:page="tourSelectQuery.pageNum"
        v-model:limit="tourSelectQuery.pageSize"
        @pagination="getTourSelectList"
      />

      <template #footer>
        <div class="dialog-footer">
          <el-button v-hasPermi="['boxhilltravel-manager:hot_deal_tour:add']" :loading="tourAddLoading" type="primary" @click="confirmAddTours">{{ bt('addSelected') }}</el-button>
          <el-button @click="tourSelectVisible = false">{{ bt('cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>

    <el-dialog :title="dialog.title" v-model="dialog.visible" width="500px" append-to-body>
      <el-form ref="hot_deal_tourFormRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item :label="bt('tourCode')">
          <el-input :model-value="getFormTour()?.code || '-'" disabled />
        </el-form-item>
        <el-form-item :label="bt('tourName')">
          <el-input :model-value="getFormTour()?.name || '-'" disabled />
        </el-form-item>
        <el-form-item :label="bt('sortOrder')" prop="sortOrder">
          <el-input-number v-model="form.sortOrder" controls-position="right" :min="1" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button v-hasPermi="['boxhilltravel-manager:hot_deal_tour:edit']" :loading="buttonLoading" type="primary" @click="submitForm">{{ bt('confirm') }}</el-button>
          <el-button @click="cancel">{{ bt('cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="Hot_deal_tour" lang="ts">
import {
  addHot_deal_tour,
  delHot_deal_tour,
  getHot_deal_tour,
  listHot_deal_tour,
  updateHot_deal_tour
} from '@/api/boxhilltravel_manager/hot_deal_tour';
import type { Hot_deal_tourForm, Hot_deal_tourQuery, Hot_deal_tourVO } from '@/api/boxhilltravel_manager/hot_deal_tour/types';
import { changeTourStatus, getTour, listTour } from '@/api/boxhilltravel_manager/tour';
import type { TourQuery, TourVO } from '@/api/boxhilltravel_manager/tour/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import modal from '@/plugins/modal';
import { parseTime } from '@/utils/ruoyi';
import { useBoxhillI18n } from '../useBoxhillI18n';
import { checkPermi } from '@/utils/permission';

const { bt } = useBoxhillI18n();
// Publish/unpublish calls tour/changeStatus, backend validates boxhilltravel_manager:tour:edit
const canEditTourStatus = checkPermi(['boxhilltravel_manager:tour:edit']);
type HotDealTourRow = Hot_deal_tourVO & {
  tour?: TourVO;
};

type TourSelectQuery = TourQuery & {
  pageNum: number;
  pageSize: number;
};

const statusPublishedValue = 1;
const statusUnpublishedValue = 2;

const hot_deal_tourList = ref<HotDealTourRow[]>([]);
const buttonLoading = ref(false);
const tourSelectVisible = ref(false);
const tourSelectLoading = ref(false);
const tourAddLoading = ref(false);
const tourSelectList = ref<TourVO[]>([]);
const selectedTours = ref<TourVO[]>([]);
const tourSelectTotal = ref(0);
const tourMap = ref<Record<string, TourVO>>({});
const existingHotDealRows = ref<Hot_deal_tourVO[]>([]);
const existingHotDealTourIds = ref<Set<string>>(new Set());
const tourStatusLoadingIds = ref<string[]>([]);
const tourStatusSnapshot = ref<Record<string, number>>({});
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const total = ref(0);

const queryFormRef = ref<ElFormInstance>();
const hot_deal_tourFormRef = ref<ElFormInstance>();

const initFormData: Hot_deal_tourForm = {
  id: undefined,
  tourId: undefined,
  sortOrder: undefined
};

const data = reactive<PageData<Hot_deal_tourForm, Hot_deal_tourQuery>>({
  form: { ...initFormData },
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    tourId: undefined,
    sortOrder: undefined,
    params: {}
  },
  rules: {
    sortOrder: [{ required: true, message: bt('sortRequired'), trigger: 'change' }]
  }
});

const tourSelectQuery = reactive<TourSelectQuery>({
  pageNum: 1,
  pageSize: 10,
  code: undefined,
  name: undefined,
  params: {}
});

const { queryParams, form, rules } = toRefs(data);
const { ids, single, multiple, handleSelectionChange } = useTableSelection<HotDealTourRow>(item => item.id);
const { dialog, resetForm: reset, showDialog, closeDialog } = useFormDialog({
  form,
  formRef: hot_deal_tourFormRef,
  initialFormData: initFormData
});

const setTourInMap = (tour?: TourVO) => {
  if (!tour?.id) {
    return;
  }
  tourMap.value[String(tour.id)] = tour;
  tourStatusSnapshot.value[String(tour.id)] = tour.status;
};

const getFormTour = () => {
  if (!form.value.tourId) {
    return undefined;
  }
  return tourMap.value[String(form.value.tourId)];
};

const getAllTourList = async () => {
  const res = await listTour({ pageNum: 1, pageSize: 10000, params: {} });
  return res.data?.rows || [];
};

const loadToursForRows = async (rows: Hot_deal_tourVO[]) => {
  if (!rows.length) {
    return [];
  }
  const tours = await getAllTourList();
  tours.forEach(setTourInMap);

  const missingTourIds = rows
    .map(item => item.tourId)
    .filter(tourId => tourId && !tourMap.value[String(tourId)]);

  for (const tourId of missingTourIds) {
    const res = await getTour(tourId);
    setTourInMap(res.data);
  }

  return rows.map(item => ({
    ...item,
    tour: tourMap.value[String(item.tourId)]
  }));
};

/** Query hot deal tour list. */
const getList = async () => {
  await withLoading(async () => {
    const res = await listHot_deal_tour(queryParams.value);
    const rows = res.data?.rows || [];
    hot_deal_tourList.value = await loadToursForRows(rows);
    total.value = res.data?.total || 0;
  });
};

/** Cancel edit dialog. */
const cancel = () => {
  reset();
  closeDialog();
};

/** Search. */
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
  resetExtras: () => {},
  afterReset: () => {
    handleQuery();
  }
});

const loadExistingHotDealTourIds = async () => {
  const res = await listHot_deal_tour({ pageNum: 1, pageSize: 10000, params: {} });
  const rows = res.data?.rows || [];
  existingHotDealRows.value = rows;
  existingHotDealTourIds.value = new Set(rows.map(item => String(item.tourId)));
};

const getTourSelectList = async () => {
  tourSelectLoading.value = true;
  try {
    const res = await listTour(tourSelectQuery);
    tourSelectList.value = res.data?.rows || [];
    tourSelectList.value.forEach(setTourInMap);
    tourSelectTotal.value = res.data?.total || 0;
  } finally {
    tourSelectLoading.value = false;
  }
};

const handleTourSelectQuery = () => {
  tourSelectQuery.pageNum = 1;
  getTourSelectList();
};

const resetTourSelectQuery = () => {
  tourSelectQuery.pageNum = 1;
  tourSelectQuery.pageSize = 10;
  tourSelectQuery.code = undefined;
  tourSelectQuery.name = undefined;
  getTourSelectList();
};

const handleTourSelectChange = (selection: TourVO[]) => {
  selectedTours.value = selection;
};

const isTourSelectable = (row: TourVO) => !existingHotDealTourIds.value.has(String(row.id));

const handleTourSelectClosed = () => {
  selectedTours.value = [];
};

/** Open tour selection dialog. */
const handleAdd = async () => {
  selectedTours.value = [];
  tourSelectVisible.value = true;
  await loadExistingHotDealTourIds();
  await getTourSelectList();
};

const getNextSortOrder = () => {
  const sortOrders = existingHotDealRows.value.map(item => Number(item.sortOrder) || 0);
  return Math.max(0, ...sortOrders) + 1;
};

const confirmAddTours = async () => {
  const selected = selectedTours.value.filter(tour => !existingHotDealTourIds.value.has(String(tour.id)));
  if (!selected.length) {
    modal.msgWarning(bt('selectNewHotDealToursWarning'));
    return;
  }

  tourAddLoading.value = true;
  try {
    let nextSortOrder = getNextSortOrder();
    for (const tour of selected) {
      await addHot_deal_tour({
        tourId: tour.id,
        sortOrder: nextSortOrder
      });
      nextSortOrder += 1;
    }
    modal.msgSuccess(bt('addSuccess'));
    tourSelectVisible.value = false;
    await getList();
  } finally {
    tourAddLoading.value = false;
  }
};

/** Edit sort order. */
const handleUpdate = async (row?: Partial<Hot_deal_tourVO>) => {
  reset();
  const _id = row?.id || ids.value[0];
  const res = await getHot_deal_tour(_id);
  Object.assign(form.value, res.data);
  if (form.value.tourId && !tourMap.value[String(form.value.tourId)]) {
    const tourRes = await getTour(form.value.tourId);
    setTourInMap(tourRes.data);
  }
  showDialog(bt('editHotDealTour'));
};

/** Submit edit. */
const submitForm = () => {
  hot_deal_tourFormRef.value?.validate(async (valid: boolean) => {
    if (valid) {
      buttonLoading.value = true;
      await updateHot_deal_tour(form.value).finally(() => (buttonLoading.value = false));
      modal.msgSuccess(bt('operationSuccess'));
      closeDialog();
      await getList();
    }
  });
};

/** Delete. */
const handleDelete = async (row?: Partial<Hot_deal_tourVO>) => {
  const _ids = row?.id || ids.value;
  await modal.confirm(bt('confirmDeleteHotDealTour', { ids: _ids }));
  await delHot_deal_tour(_ids);
  modal.msgSuccess(bt('deleteSuccess'));
  await getList();
};

const addTourStatusLoading = (tourId: string) => {
  tourStatusLoadingIds.value = [...tourStatusLoadingIds.value, tourId];
};

const removeTourStatusLoading = (tourId: string) => {
  tourStatusLoadingIds.value = tourStatusLoadingIds.value.filter(item => item !== tourId);
};

/** Publish or unpublish the linked tour. */
const handleTourStatusChange = async (tour: TourVO) => {
  const tourId = String(tour.id);
  const oldStatus = tourStatusSnapshot.value[tourId] ?? statusUnpublishedValue;
  const text = tour.status === statusPublishedValue ? bt('publishAction') : bt('unpublishAction');
  addTourStatusLoading(tourId);
  try {
    await modal.confirm(bt('confirmTourStatus', { action: text }));
    await changeTourStatus(tour.id, tour.status);
    tourStatusSnapshot.value[tourId] = tour.status;
    modal.msgSuccess(bt('statusUpdateSuccess'));
  } catch (err) {
    tour.status = oldStatus;
  } finally {
    removeTourStatusLoading(tourId);
  }
};

onMounted(() => {
  getList();
});
</script>

<style lang="scss" scoped>
.boxhilltravel-manager-hot_deal_tour-page {
  :deep(.el-dialog__body .pagination-container) {
    padding-bottom: 0;
  }
}
</style>
