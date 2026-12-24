<template>
  <div v-loading="loading" class="te-departures">
    <div class="te-list-toolbar">
      <div class="te-list-summary">
        <span>{{ bt('teDeparturesSummary', { n: rows.length, open: openCount }) }}</span>
        <el-radio-group v-model="filter" size="small">
          <el-radio-button value="upcoming">{{ bt('teUpcoming') }}</el-radio-button>
          <el-radio-button value="all">{{ bt('teAll') }}</el-radio-button>
        </el-radio-group>
      </div>
      <div class="te-list-actions">
        <el-button type="primary" plain icon="Plus" :disabled="!!newRow" @click="addRow()" v-hasPermi="['boxhilltravel_manager:departure:add']">{{ bt('addDeparture') }}</el-button>
      </div>
    </div>
    <p class="te-hint">{{ bt('teDeparturesHint') }}</p>

    <div class="te-table">
      <div class="te-table-head te-dep-grid">
        <span>{{ bt('departureDate') }}</span>
        <span>{{ bt('returnDate') }}</span>
        <span>{{ bt('departureType') }}</span>
        <span class="te-num">{{ bt('teSeats') }}</span>
        <span class="te-num">{{ bt('price') }}</span>
        <span>{{ bt('status') }}</span>
        <span></span>
      </div>
      <el-empty v-if="!loading && !visibleRows.length && !newRow" :image-size="64" :description="bt('teNoDepartures')" />

      <template v-for="row in visibleRowsWithNew" :key="rowKey(row)">
        <div v-if="!drafts[rowKey(row)]" class="te-table-row te-dep-grid" :class="{ 'is-past': isPast(row) }">
          <span>
            <strong>{{ formatDay(normalizeDateValue(row.departureDate)) }}</strong>
            <span v-if="row.remark" class="te-muted te-small te-block te-ellipsis" :title="row.remark">{{ row.remark }}</span>
          </span>
          <span>{{ formatDay(normalizeDateValue(row.returnDate)) }}<span class="te-muted te-small te-block">{{ bt('teNDays', { n: row.durationDays ?? '-' }) }}</span></span>
          <span>{{ typeLabel(row.departureType) }}</span>
          <span class="te-num">
            <el-progress
              :percentage="seatPercent(row)"
              :stroke-width="6"
              :show-text="false"
              :status="seatPercent(row) >= 100 ? 'exception' : undefined"
              class="te-seat-bar"
            />
            <span class="te-small">{{ bt('teSeatsLine', { booked: row.bookedCount ?? 0, max: row.maxCapacity ?? '-', left: row.availableCount ?? '-' }) }}</span>
            <span class="te-muted te-small te-block">{{ bt('teMinGroup', { n: row.minCapacity ?? '-' }) }}</span>
          </span>
          <span class="te-num">
            <strong>{{ money(row.salePrice) }}</strong>
            <span v-if="Number(row.basePrice) !== Number(row.salePrice)" class="te-strike te-small te-block">{{ money(row.basePrice) }}</span>
            <span v-if="discountRateOf(row.basePrice, row.salePrice) !== undefined && discountRateOf(row.basePrice, row.salePrice)! < 1" class="te-muted te-small te-block">
              {{ discountLabel(row.basePrice, row.salePrice) }}
            </span>
          </span>
          <span><el-tag :type="rowState(row) ? stateTag(rowState(row)) : statusTag(row.status)" :title="stateTip(rowState(row))" size="small" disable-transitions>{{ rowState(row) ? stateLabel(rowState(row)) : statusLabel(row.status) }}</el-tag></span>
          <span class="te-row-tools">
            <el-button link type="primary" @click="editRow(row)" v-hasPermi="['boxhilltravel_manager:departure:edit']">{{ bt('edit') }}</el-button>
            <el-button link type="primary" @click="duplicateRow(row)" v-hasPermi="['boxhilltravel_manager:departure:add']">{{ bt('teCopy') }}</el-button>
            <el-button link type="danger" @click="removeRow(row)" v-hasPermi="['boxhilltravel_manager:departure:remove']">{{ bt('delete') }}</el-button>
          </span>
        </div>

        <div v-else class="te-inline-form te-inline-form--row">
          <div class="te-inline-title">{{ row.id ? bt('editDeparture') : bt('addDeparture') }}</div>
          <el-form :ref="(el: any) => (formRefs[rowKey(row)] = el)" :model="drafts[rowKey(row)]" :rules="rulesFor(rowKey(row))" label-position="top">
            <div class="te-grid te-grid--4">
              <el-form-item :label="bt('departureDate')" prop="departureDate">
                <el-date-picker
                  v-model="drafts[rowKey(row)].departureDate"
                  type="date"
                  value-format="YYYY-MM-DD"
                  :placeholder="bt('selectDepartureDate')"
                  style="width: 100%"
                  @change="syncReturnDate(rowKey(row))"
                />
              </el-form-item>
              <el-form-item :label="bt('durationDays')" prop="durationDays">
                <el-input-number v-model="drafts[rowKey(row)].durationDays" :min="1" controls-position="right" style="width: 100%" @change="syncReturnDate(rowKey(row))" />
              </el-form-item>
              <el-form-item :label="bt('returnDate')" prop="returnDate">
                <el-date-picker
                  v-model="drafts[rowKey(row)].returnDate"
                  type="date"
                  value-format="YYYY-MM-DD"
                  :placeholder="bt('selectReturnDate')"
                  style="width: 100%"
                  @change="syncDays(rowKey(row))"
                />
              </el-form-item>
              <el-form-item :label="bt('departureType')" prop="departureType">
                <el-select v-model="drafts[rowKey(row)].departureType" style="width: 100%">
                  <el-option v-for="item in typeOptions" :key="item.value" :label="item.label" :value="item.value" />
                </el-select>
              </el-form-item>
              <el-form-item :label="bt('capacity')" prop="maxCapacity">
                <el-input-number v-model="drafts[rowKey(row)].maxCapacity" :min="1" :precision="0" controls-position="right" style="width: 100%" />
              </el-form-item>
              <el-form-item :label="bt('minimumGroupSize')" prop="minCapacity">
                <el-input-number v-model="drafts[rowKey(row)].minCapacity" :min="0" :precision="0" controls-position="right" style="width: 100%" />
              </el-form-item>
              <el-form-item :label="bt('bookedSeats')">
                <div class="te-readonly">{{ row.id ? bt('teBookedReadonly', { booked: row.bookedCount ?? 0, left: row.availableCount ?? '-' }) : bt('teBookedNew') }}</div>
              </el-form-item>
              <el-form-item :label="bt('status')" prop="status">
                <el-select v-model="drafts[rowKey(row)].status" style="width: 100%">
                  <el-option v-for="item in statusOptions" :key="item.value" :label="item.label" :value="item.value" />
                </el-select>
              </el-form-item>
              <el-form-item :label="bt('originalPrice')" prop="basePrice">
                <el-input-number v-model="drafts[rowKey(row)].basePrice" :min="0" controls-position="right" style="width: 100%" />
              </el-form-item>
              <el-form-item :label="bt('price')" prop="salePrice">
                <el-input-number v-model="drafts[rowKey(row)].salePrice" :min="0" controls-position="right" style="width: 100%" />
                <div v-if="salePriceAboveBase(drafts[rowKey(row)])" class="te-small te-warn">{{ bt('salePriceAboveBase') }}</div>
              </el-form-item>
              <el-form-item :label="bt('discount')">
                <div class="te-readonly">{{ discountLabel(drafts[rowKey(row)].basePrice, drafts[rowKey(row)].salePrice) }} <span class="te-muted te-small">{{ bt('teAutoCalculated') }}</span></div>
              </el-form-item>
              <el-form-item :label="bt('remark')">
                <el-input v-model="drafts[rowKey(row)].remark" :placeholder="bt('enterRemark')" />
              </el-form-item>
            </div>
          </el-form>
          <div class="te-inline-actions">
            <el-button v-if="checkPermi([row.id ? 'boxhilltravel_manager:departure:edit' : 'boxhilltravel_manager:departure:add'])" type="primary" :loading="savingKey === rowKey(row)" @click="saveRow(row)">{{ row.id ? bt('teSaveDeparture') : bt('addDeparture') }}</el-button>
            <el-button @click="cancelRow(row)">{{ bt('cancel') }}</el-button>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { addDeparture, delDeparture, listDeparture, updateDeparture } from '@/api/boxhilltravel_manager/departure';
import type { DepartureForm, DepartureVO } from '@/api/boxhilltravel_manager/departure/types';
import { addDays, discountRateOf, formatDay, normalizeDateValue, snapshotOf } from '../editorUtils';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import { DEPARTURE_STATUS_CANCELLED, bookingToday, departureErrors, departureState, salePriceAboveBase, tripDays } from '../../departure/departureView';
import { useDepartureGuard } from '../../departure/useDepartureGuard';

type Row = Partial<DepartureVO> & { tmpKey?: string };
type Draft = DepartureForm;

const props = defineProps<{
  tourId: string | number;
  durationDays?: number;
  basePrice?: number;
  salePrice?: number;
  currency?: string;
}>();
const emit = defineEmits<{ (e: 'dirty', value: boolean): void }>();
const { bt } = useBoxhillI18n();

const { discountLabel, confirmWithBookings, stateLabel, stateTag, stateTip } = useDepartureGuard();

// computed so the labels follow a language switch (the page is not reloaded)
const typeOptions = computed(() => [
  { label: bt('fixed'), value: 1 },
  { label: bt('flexible'), value: 2 }
]);
const statusOptions = computed(() => [
  { label: bt('available'), value: 1, tag: 'success' },
  { label: bt('full'), value: 2, tag: 'warning' },
  { label: bt('ended'), value: 3, tag: 'info' },
  { label: bt('cancelled'), value: DEPARTURE_STATUS_CANCELLED, tag: 'danger' }
]);
const typeLabel = (value?: number) => typeOptions.value.find((o) => o.value === value)?.label || '-';
const statusLabel = (value?: number) => statusOptions.value.find((o) => o.value === value)?.label || '-';
const statusTag = (value?: number) => (statusOptions.value.find((o) => o.value === value)?.tag || 'info') as any;

type CheckedField = 'returnDate' | 'maxCapacity' | 'minCapacity' | 'basePrice' | 'salePrice';

/**
 * Rules of one row's form: required checks plus the departure form checks (departureView.departureErrors).
 * Cached per row and language: el-form re-validates whenever its rules object changes.
 */
const rulesCache = new Map<string, ReturnType<typeof buildRules>>();
const rulesFor = (key: string) => {
  const cacheKey = `${key}|${bt('departureDateRequired')}`;
  if (!rulesCache.has(cacheKey)) rulesCache.set(cacheKey, buildRules(key));
  return rulesCache.get(cacheKey)!;
};
function buildRules(key: string) {
  const checked = (requiredKey: string | undefined, field?: CheckedField) => [
    ...(requiredKey ? [{ required: true, message: bt(requiredKey), trigger: 'change' }] : []),
    ...(field
      ? [
          {
            validator: (_rule: unknown, _value: unknown, callback: (error?: Error) => void) => {
              const error = drafts[key] ? departureErrors(drafts[key] as any)[field] : undefined;
              callback(error ? new Error(bt(error)) : undefined);
            },
            trigger: 'change'
          }
        ]
      : [])
  ];
  return {
    departureDate: checked('departureDateRequired'),
    returnDate: checked('returnDateRequired', 'returnDate'),
    durationDays: checked('durationDaysRequired'),
    departureType: checked('departureTypeRequired'),
    maxCapacity: checked('capacityRequired', 'maxCapacity'),
    minCapacity: checked(undefined, 'minCapacity'),
    basePrice: checked('originalPriceRequired', 'basePrice'),
    salePrice: checked('priceRequired', 'salePrice'),
    status: checked('text004')
  };
}

const loading = ref(false);
const savingKey = ref<string>();
const rows = ref<Row[]>([]);
const newRow = ref<Row>();
const filter = ref<'upcoming' | 'all'>('upcoming');
const drafts = reactive<Record<string, Draft>>({});
const originals: Record<string, string> = {};
const formRefs: Record<string, ElFormInstance | undefined> = {};
let tmpSeq = 0;

const today = new Date().toISOString().slice(0, 10);
const rowKey = (row: Row) => (row.id ? `p${row.id}` : row.tmpKey!);
const isPast = (row: Row) => (normalizeDateValue(row.departureDate) || '') < today;
// Status tag as the website treats the date today (adds "Sales closed" and "Closed (7-day)")
const bookingDay = bookingToday();
const rowState = (row: Row) => (row.id ? departureState({ ...row, departureDate: normalizeDateValue(row.departureDate) }, bookingDay) : undefined);
const openCount = computed(() => rows.value.filter((r) => r.status === 1 && !isPast(r)).length);
const visibleRows = computed(() => (filter.value === 'all' ? rows.value : rows.value.filter((r) => !isPast(r) || drafts[rowKey(r)])));
const visibleRowsWithNew = computed(() => (newRow.value ? [newRow.value, ...visibleRows.value] : visibleRows.value));

const money = (value: unknown) => {
  if (value === undefined || value === null || value === '') return '-';
  const num = Number(value);
  const code = /^[A-Z]{3}$/.test(props.currency || '') ? props.currency! : 'USD';
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: code, maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(num);
  } catch {
    return String(value);
  }
};
const seatPercent = (row: Row) => {
  const max = Number(row.maxCapacity);
  if (!max) return 0;
  return Math.min(100, Math.round((Number(row.bookedCount || 0) / max) * 100));
};

const load = async () => {
  loading.value = true;
  try {
    const res = await listDeparture({ tourId: props.tourId, pageNum: 1, pageSize: 10000 });
    rows.value = (res.data?.rows || []).toSorted((a, b) =>
      String(normalizeDateValue(a.departureDate)).localeCompare(String(normalizeDateValue(b.departureDate)))
    );
  } finally {
    loading.value = false;
  }
};

const draftFromRow = (row: Row): Draft => ({
  id: row.id,
  tourId: props.tourId,
  departureDate: normalizeDateValue(row.departureDate),
  returnDate: normalizeDateValue(row.returnDate),
  durationDays: num(row.durationDays),
  departureType: num(row.departureType),
  maxCapacity: num(row.maxCapacity),
  minCapacity: num(row.minCapacity),
  basePrice: num(row.basePrice),
  salePrice: num(row.salePrice),
  status: num(row.status),
  remark: row.remark
});

const num = (value: unknown) => (value === undefined || value === null || value === '' ? undefined : Number(value));
const startEdit = (row: Row, draft: Draft) => {
  const key = rowKey(row);
  drafts[key] = draft;
  originals[key] = '';
  // inputs may normalise values on first render; take the "unchanged" copy after that
  setTimeout(() => {
    if (drafts[key] && row.id) originals[key] = snapshotOf(drafts[key]);
  });
};
const editRow = (row: Row) => startEdit(row, draftFromRow(row));

const addRow = (from?: Row) => {
  const row: Row = { tmpKey: `new-dep-${++tmpSeq}` };
  newRow.value = row;
  const base: Draft = from
    ? { ...draftFromRow(from), id: undefined, departureDate: undefined, returnDate: undefined, status: 1 }
    : {
        tourId: props.tourId,
        durationDays: props.durationDays,
        departureType: 1,
        status: 1,
        basePrice: props.basePrice,
        salePrice: props.salePrice
      };
  startEdit(row, base);
};
const duplicateRow = (row: Row) => {
  if (newRow.value) cancelRow(newRow.value);
  addRow(row);
};

/** Return date = departure + (days - 1); only filled automatically, can still be changed by hand */
const syncReturnDate = (key: string) => {
  const draft = drafts[key];
  if (draft?.departureDate && draft.durationDays) draft.returnDate = addDays(draft.departureDate, Number(draft.durationDays) - 1);
};

/** Days follow a return date changed by hand (departure and return day both count). */
const syncDays = (key: string) => {
  const draft = drafts[key];
  const days = tripDays(draft?.departureDate, draft?.returnDate);
  if (draft && days !== undefined) draft.durationDays = days;
  formRefs[key]?.validateField?.('returnDate').catch(() => {});
};

const dropDraft = (key: string) => {
  delete drafts[key];
  delete originals[key];
};
const cancelRow = (row: Row) => {
  dropDraft(rowKey(row));
  if (!row.id) newRow.value = undefined;
};

const saveRow = async (row: Row) => {
  const key = rowKey(row);
  const valid = await formRefs[key]?.validate().catch(() => false);
  if (!valid) return;
  const draft = drafts[key];
  if (salePriceAboveBase(draft)) await modal.confirm(bt('confirmSalePriceAboveBase'));
  if (row.id && draft.status === DEPARTURE_STATUS_CANCELLED && Number(row.status) !== DEPARTURE_STATUS_CANCELLED) {
    await confirmWithBookings('cancel', [{ ...row, departureDate: normalizeDateValue(row.departureDate) }]);
  }
  savingKey.value = key;
  try {
    // booked / remaining seats are managed by the backend (same as the Departures page)
    const payload: Draft = { ...draft, tourId: props.tourId, discountRate: discountRateOf(draft.basePrice, draft.salePrice) };
    if (row.id) await updateDeparture(payload);
    else await addDeparture(payload);
    dropDraft(key);
    if (!row.id) newRow.value = undefined;
    modal.msgSuccess(bt('teSaved'));
    await load();
  } finally {
    savingKey.value = undefined;
  }
};

const removeRow = async (row: Row) => {
  await confirmWithBookings('delete', [{ ...row, departureDate: normalizeDateValue(row.departureDate) }]);
  await delDeparture(row.id!);
  dropDraft(rowKey(row));
  modal.msgSuccess(bt('deleteSuccess'));
  await load();
};

const dirty = computed(() =>
  Object.keys(drafts).some((key) => key.startsWith('new-') || (originals[key] !== '' && snapshotOf(drafts[key]) !== originals[key]))
);
watch(dirty, (value) => emit('dirty', value), { immediate: true });

const discardAll = () => {
  Object.keys(drafts).forEach(dropDraft);
  newRow.value = undefined;
};

watch(
  () => props.tourId,
  (id) => id && load(),
  { immediate: true }
);

defineExpose({ reload: load, discardAll });
</script>
