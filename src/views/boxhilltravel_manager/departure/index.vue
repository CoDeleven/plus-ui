<template>
  <div class="p-2 page-shell boxhilltravel_manager-departure-page">
    <div class="search-wrap">
      <el-card shadow="hover" class="search-panel" :class="{ 'is-collapsed': !showSearch }">
        <template #header>
          <div class="panel-heading search-panel-toggle" @click.stop="showSearch = !showSearch">
            <div><h3>{{ bt('filters') }}</h3></div>
          </div>
        </template>
        <el-form ref="queryFormRef" :model="queryParams" :inline="true" class="query-form">
          <el-form-item :label="bt('status')" prop="status">
            <el-select v-model="queryParams.status" :placeholder="bt('selectStatus')" clearable>
              <el-option v-for="item in departureStatusOptions" :key="item.value" :label="item.label" :value="item.value" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" icon="Search" @click="handleQuery">{{ bt('search') }}</el-button>
            <el-button icon="Refresh" @click="resetQuery">{{ bt('reset') }}</el-button>
          </el-form-item>
        </el-form>
      </el-card>
    </div>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ bt('departureList') }}{{ lockedTourName ? ' - ' + lockedTourName : '' }}</h3>
          </div>
          <div class="toolbar-actions">
            <el-button v-hasPermi="['boxhilltravel_manager:departure:add']" type="primary" plain icon="Plus" @click="handleAdd">
              {{ bt('add') }}</el-button>
            <el-button
              v-hasPermi="['boxhilltravel_manager:departure:edit']"
              type="success"
              plain
              icon="Edit"
              :disabled="single"
              @click="handleUpdate()"
            >
              {{ bt('edit') }}</el-button>
            <el-button
              v-hasPermi="['boxhilltravel_manager:departure:remove']"
              type="danger"
              plain
              icon="Delete"
              :disabled="multiple"
              @click="handleDelete()"
            >
              {{ bt('delete') }}</el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
          </div>
        </div>
      </template>

      <div class="list-bar">
        <el-switch v-model="showPast" :active-text="bt('showPastDepartures')" />
        <span v-if="!showPast && hiddenPastCount > 0" class="muted">{{ bt('hiddenPastDepartures', { n: hiddenPastCount }) }}</span>
      </div>

      <el-table v-loading="loading" border class="data-table" :data="shownDepartures" @selection-change="handleSelectionChange">
        <el-table-column type="selection" width="55" align="center" />
        <el-table-column :label="bt('id')" align="center" prop="id" width="70" />
        <el-table-column :label="bt('departureDate')" align="center" prop="departureDate" width="120">
          <template #default="scope">
            <span>{{ parseTime(scope.row.departureDate, '{y}-{m}-{d}') }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('returnDate')" align="center" prop="returnDate" width="120">
          <template #default="scope">
            <span>{{ parseTime(scope.row.returnDate, '{y}-{m}-{d}') }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('durationDays')" align="center" prop="durationDays" />
        <el-table-column :label="bt('departureType')" align="center" prop="departureType">
          <template #default="scope">
            <span>{{ departureTypeLabel(scope.row.departureType) }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('capacity')" align="center" prop="maxCapacity" />
        <el-table-column :label="bt('minimumGroupSize')" align="center" prop="minCapacity" />
        <el-table-column :label="bt('bookedSeats')" align="center" prop="bookedCount" />
        <el-table-column :label="bt('remainingSeats')" align="center" prop="availableCount" />
        <el-table-column :label="bt('originalPrice')" align="center" prop="basePrice" />
        <el-table-column :label="bt('price')" align="center" prop="salePrice" />
        <el-table-column :label="bt('discount')" align="center" min-width="150">
          <template #default="scope">{{ discountLabel(scope.row.basePrice, scope.row.salePrice) }}</template>
        </el-table-column>
        <el-table-column :label="bt('status')" align="center" prop="status" width="120">
          <template #default="scope">
            <span>{{ departureStatusLabel(scope.row.status) }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('remark')" align="center" prop="remark" show-overflow-tooltip />
        <el-table-column :label="bt('actions')" align="center" class-name="small-padding fixed-width">
          <template #default="scope">
            <el-tooltip :content="bt('edit')" placement="top">
              <el-button
                v-hasPermi="['boxhilltravel_manager:departure:edit']"
                link
                type="primary"
                icon="Edit"
                @click="handleUpdate(scope.row)"
              />
            </el-tooltip>
            <el-tooltip :content="bt('delete')" placement="top">
              <el-button
                v-hasPermi="['boxhilltravel_manager:departure:remove']"
                link
                type="primary"
                icon="Delete"
                @click="handleDelete(scope.row)"
              />
            </el-tooltip>
          </template>
        </el-table-column>
      </el-table>

    </el-card>

    <el-dialog v-model="dialog.visible" :title="dialog.title" width="750px" append-to-body>
      <el-form ref="departureFormRef" :model="form" :rules="rules" label-width="150px">
        <el-form-item :label="bt('departureDate')" prop="departureDate">
          <el-date-picker
            v-model="form.departureDate"
            clearable
            type="date"
            value-format="YYYY-MM-DD"
            :placeholder="bt('selectDepartureDate')"
          />
        </el-form-item>
        <el-form-item :label="bt('returnDate')" prop="returnDate">
          <el-date-picker
            v-model="form.returnDate"
            clearable
            type="date"
            value-format="YYYY-MM-DD"
            :placeholder="bt('selectReturnDate')"
          />
        </el-form-item>
        <el-form-item :label="bt('durationDays')" prop="durationDays">
          <el-input-number v-model="form.durationDays" controls-position="right" disabled />
          <span class="muted form-hint">{{ bt('durationFromDates') }}</span>
        </el-form-item>
        <el-form-item :label="bt('departureType')" prop="departureType">
          <el-select v-model="form.departureType" :placeholder="bt('selectDepartureType')">
            <el-option v-for="item in departureTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('capacity')" prop="maxCapacity">
          <el-input-number v-model="form.maxCapacity" :min="1" :precision="0" controls-position="right" />
        </el-form-item>
        <el-form-item :label="bt('minimumGroupSize')" prop="minCapacity">
          <el-input-number v-model="form.minCapacity" :min="0" :precision="0" controls-position="right" />
        </el-form-item>
        <el-form-item :label="bt('originalPrice')" prop="basePrice">
          <el-input-number v-model="form.basePrice" :min="0" controls-position="right" />
        </el-form-item>
        <el-form-item :label="bt('price')" prop="salePrice">
          <el-input-number v-model="form.salePrice" :min="0" controls-position="right" />
          <div v-if="salePriceAboveBase(form)" class="form-warning">{{ bt('salePriceAboveBase') }}</div>
        </el-form-item>
        <el-form-item :label="bt('discount')" prop="discountRate">
          <span>{{ discountLabel(form.basePrice, form.salePrice) }}</span>
        </el-form-item>
        <el-form-item :label="bt('status')" prop="status">
          <el-select v-model="form.status" :placeholder="bt('selectStatus')">
            <el-option v-for="item in departureStatusOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('remark')" prop="remark">
          <el-input v-model="form.remark" type="textarea" :placeholder="bt('enterRemark')" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button :loading="buttonLoading" type="primary" @click="submitForm">{{ bt('confirm') }}</el-button>
          <el-button @click="cancel">{{ bt('cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="Departure" lang="ts">
import { useBoxhillI18n } from '../useBoxhillI18n';
import { useDepartureGuard } from './useDepartureGuard';
import {
  DEPARTURE_STATUS_CANCELLED,
  departureErrors,
  isPastDeparture,
  salePriceAboveBase,
  sortByDepartureDate,
  tripDays
} from './departureView';
import {
  addDeparture,
  delDeparture,
  getDeparture,
  listDeparture,
  updateDeparture
} from '@/api/boxhilltravel_manager/departure';
import type { DepartureForm, DepartureQuery, DepartureVO } from '@/api/boxhilltravel_manager/departure/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import modal from '@/plugins/modal';
import { parseTime } from '@/utils/ruoyi';
import { useRoute } from 'vue-router';

const { bt } = useBoxhillI18n();

const route = useRoute();
const lockedTourId = computed(() => {
  const tourId = route.query.tourId;
  return Array.isArray(tourId) ? tourId[0] : tourId;
});
const lockedTourName = computed(() => {
  const tourName = route.query.tourName;
  return Array.isArray(tourName) ? tourName[0] : tourName;
});
const hasLockedTour = computed(() => lockedTourId.value !== undefined && lockedTourId.value !== '');

// computed so the labels follow a language switch (the page is not reloaded)
const departureTypeOptions = computed(() => [
  { label: bt('fixed'), value: 1 },
  { label: bt('flexible'), value: 2 }
]);

const departureStatusOptions = computed(() => [
  { label: bt('available'), value: 1 },
  { label: bt('full'), value: 2 },
  { label: bt('ended'), value: 3 },
  { label: bt('cancelled'), value: DEPARTURE_STATUS_CANCELLED }
]);

const departureTypeLabel = (value?: number) => departureTypeOptions.value.find(item => item.value === value)?.label || '-';
const departureStatusLabel = (value?: number) => departureStatusOptions.value.find(item => item.value === value)?.label || '-';

const today = new Date();
const departureList = ref<DepartureVO[]>([]);
const showPast = ref(false);
const sortedDepartures = computed(() => sortByDepartureDate(departureList.value));
const shownDepartures = computed(() =>
  showPast.value ? sortedDepartures.value : sortedDepartures.value.filter(row => !isPastDeparture(row.departureDate, today))
);
const hiddenPastCount = computed(() => sortedDepartures.value.length - shownDepartures.value.length);
/** Status the open form had when it was loaded, to notice a change to Cancelled. */
const loadedStatus = ref<number>();

const { discountLabel, confirmWithBookings } = useDepartureGuard();
const buttonLoading = ref(false);
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const total = ref(0);

const queryFormRef = ref<ElFormInstance>();
const departureFormRef = ref<ElFormInstance>();

const initFormData: DepartureForm = {
  id: undefined,
  tourId: undefined,
  departureDate: undefined,
  returnDate: undefined,
  durationDays: undefined,
  departureType: undefined,
  maxCapacity: undefined,
  minCapacity: undefined,
  bookedCount: undefined,
  availableCount: undefined,
  basePrice: undefined,
  salePrice: undefined,
  discountRate: undefined,
  status: undefined,
  remark: undefined
};

const data = reactive<PageData<DepartureForm, DepartureQuery>>({
  form: { ...initFormData },
  queryParams: {
    pageNum: 1,
    pageSize: 10000,
    tourId: undefined,
    status: undefined,
    params: {}
  },
  rules: {}
});

const { queryParams, form } = toRefs(data);

/** Required check plus the departure form checks (departureView.departureErrors). */
const fieldRule = (requiredKey: string | undefined, field?: keyof ReturnType<typeof departureErrors>, trigger = 'change') => [
  ...(requiredKey ? [{ required: true, message: bt(requiredKey), trigger }] : []),
  ...(field
    ? [
        {
          validator: (_rule: unknown, _value: unknown, callback: (error?: Error) => void) => {
            const key = departureErrors(form.value as any)[field];
            callback(key ? new Error(bt(key)) : undefined);
          },
          trigger
        }
      ]
    : [])
];

// computed so the messages follow a language switch
const rules = computed(() => ({
  tourId: fieldRule('tourIdRequired'),
  departureDate: fieldRule('departureDateRequired', undefined, 'blur'),
  returnDate: fieldRule('returnDateRequired', 'returnDate'),
  // durationDays is computed from the dates; the date rules cover it
  departureType: fieldRule('departureTypeRequired'),
  maxCapacity: fieldRule('capacityRequired', 'maxCapacity'),
  minCapacity: fieldRule(undefined, 'minCapacity'),
  basePrice: fieldRule('originalPriceRequired', 'basePrice'),
  salePrice: fieldRule('priceRequired', 'salePrice'),
  status: fieldRule('text004')
}));

// Days always follow the dates (departure and return day both count, as in the tour editor)
watch(
  () => [form.value.departureDate, form.value.returnDate],
  () => {
    const days = tripDays(normalizeDateValue(form.value.departureDate), normalizeDateValue(form.value.returnDate));
    form.value.durationDays = days;
    if (form.value.returnDate && form.value.departureDate) departureFormRef.value?.validateField?.('returnDate').catch(() => {});
  }
);
const { ids, single, multiple, handleSelectionChange } = useTableSelection<DepartureVO>(item => item.id);
const {
  dialog,
  resetForm: reset,
  openDialog,
  showDialog,
  closeDialog
} = useFormDialog({
  form,
  formRef: departureFormRef,
  initialFormData: initFormData
});

const lockTourParams = () => {
  queryParams.value.tourId = lockedTourId.value;
};

const lockTourForm = () => {
  form.value.tourId = lockedTourId.value;
};

const warnNoLockedTour = () => {
  modal.msgWarning(bt('enterDepartureFromTour'));
};

const refreshDiscountRate = () => {
  form.value.discountRate = calculatedDiscountRate.value;
};

const calculatedDiscountRate = computed(() => {
  // stored as sale / base (0.85 = 15% off); shown with discountLabel
  const basePrice = Number(form.value.basePrice);
  const salePrice = Number(form.value.salePrice);
  if (!Number.isFinite(basePrice) || !Number.isFinite(salePrice) || basePrice <= 0) {
    return undefined;
  }
  return Number((salePrice / basePrice).toFixed(2));
});

const buildSubmitForm = (): DepartureForm => {
  const data = { ...form.value };
  delete data.bookedCount;
  delete data.availableCount;
  data.departureDate = normalizeDateValue(data.departureDate);
  data.returnDate = normalizeDateValue(data.returnDate);
  data.discountRate = calculatedDiscountRate.value;
  return data;
};

const normalizeDateValue = (value: unknown) => {
  if (!value) {
    return undefined;
  }

  const pad = (num: number) => String(num).padStart(2, '0');

  if (Array.isArray(value)) {
    const [year, month = 1, day = 1] = value as number[];
    if (!year) {
      return undefined;
    }
    return `${year}-${pad(month)}-${pad(day)}`;
  }

  if (value instanceof Date) {
    return parseTime(value, '{y}-{m}-{d}') || undefined;
  }

  const text = String(value).trim();
  if (!text) {
    return undefined;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return text;
  }

  const normalized = text.replace('T', ' ').replace(/\.\d+/, '').replace(/Z$/, '');
  const match = normalized.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) {
    return match[1];
  }

  return parseTime(text, '{y}-{m}-{d}') || text;
};


const getList = async () => {
  await withLoading(async () => {
    lockTourParams();
    if (!hasLockedTour.value) {
      departureList.value = [];
      total.value = 0;
      return;
    }
    const res = await listDeparture(queryParams.value);
    departureList.value = res.data?.rows || [];
    total.value = res.data?.total || 0;
  });
};

const cancel = () => {
  reset();
  closeDialog();
};


const handleQuery = () => {
  lockTourParams();
  queryParams.value.pageNum = 1;
  getList();
};

const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  pageSizeKey: 'pageSize',
  initialPageSize: 10000,
  resetExtras: () => {
    lockTourParams();
  },
  afterReset: () => {
    handleQuery();
  }
});


const handleAdd = () => {
  if (!hasLockedTour.value) {
    warnNoLockedTour();
    return;
  }
  openDialog(bt('addDeparture'));
  loadedStatus.value = undefined;
  lockTourForm();
};


const handleUpdate = async (row?: Partial<DepartureVO>) => {
  if (!hasLockedTour.value) {
    warnNoLockedTour();
    return;
  }
  reset();
  const _id = row?.id || ids.value[0];
  if (!_id) {
    return;
  }
  const res = await getDeparture(_id);
  Object.assign(form.value, res.data);
  form.value.departureDate = normalizeDateValue(res.data?.departureDate);
  form.value.returnDate = normalizeDateValue(res.data?.returnDate);
  loadedStatus.value = res.data?.status;
  lockTourForm();
  refreshDiscountRate();
  showDialog(bt('editDeparture'));
};


const submitForm = () => {
  lockTourForm();
  refreshDiscountRate();
  departureFormRef.value?.validate(async (valid: boolean) => {
    if (valid) {
      if (!hasLockedTour.value) {
        warnNoLockedTour();
        return;
      }
      if (salePriceAboveBase(form.value)) {
        await modal.confirm(bt('confirmSalePriceAboveBase'));
      }
      const cancelling = form.value.id && form.value.status === DEPARTURE_STATUS_CANCELLED && loadedStatus.value !== DEPARTURE_STATUS_CANCELLED;
      if (cancelling) {
        const current = departureList.value.find(row => String(row.id) === String(form.value.id));
        await confirmWithBookings('cancel', [
          { ...(current ?? form.value), departureDate: normalizeDateValue((current ?? form.value).departureDate) }
        ]);
      }
      buttonLoading.value = true;
      lockTourForm();
      if (form.value.id) {
        await updateDeparture(buildSubmitForm()).finally(() => (buttonLoading.value = false));
      } else {
        await addDeparture(buildSubmitForm()).finally(() => (buttonLoading.value = false));
      }
      modal.msgSuccess(bt('operationSuccess'));
      closeDialog();
      await getList();
    }
  });
};


const handleDelete = async (row?: Partial<DepartureVO>) => {
  const _ids = row?.id || ids.value;
  if (!_ids || (Array.isArray(_ids) && !_ids.length)) {
    return;
  }
  const idList = (Array.isArray(_ids) ? _ids : [_ids]).map(String);
  const rows = row?.id ? [row] : departureList.value.filter(item => idList.includes(String(item.id)));
  await confirmWithBookings('delete', rows.map(item => ({ ...item, departureDate: normalizeDateValue(item.departureDate) })));
  await delDeparture(_ids);
  modal.msgSuccess(bt('deleteSuccess'));
  await getList();
};

onMounted(() => {
  lockTourParams();
  getList();
});

watch(
  () => route.query.tourId,
  () => {
    lockTourParams();
    queryParams.value.pageNum = 1;
    getList();
  }
);
</script>

<style scoped>
.list-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.muted {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.form-hint {
  margin-left: 12px;
}

.form-warning {
  width: 100%;
  margin-top: 4px;
  color: var(--el-color-warning);
  font-size: 12px;
  line-height: 1.4;
}
</style>

