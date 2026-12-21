<!--
  Cost sheet of one proposal version (staff with boxhilltravel_manager:resource:cost only; never on
  the customer page or the preview). Lines are built from the days with the owner's costing method
  (api/.../resource/costing.ts) and a rate snapshot frozen with the version, so later rate changes do
  not alter this quote. Staff can override any unit rate and add lines; margin, holiday surcharge
  and payment fee give a suggested selling price that can be copied into the quote price.
-->
<template>
  <el-drawer v-model="visible" :title="bt('csTitle')" size="min(1180px, 96vw)" append-to-body destroy-on-close class="cs-drawer">
    <div v-loading="loading" class="cs">
      <el-alert type="info" :closable="false" show-icon :title="bt('csStaffOnly')" class="cs-alert" />
      <el-alert v-if="mockOn" type="warning" :closable="false" show-icon :title="bt('csMockBanner')" class="cs-alert" />

      <div class="cs-snapshot">
        <el-icon><Lock /></el-icon>
        <span>{{ snapshot ? bt('csSnapshotTaken', { date: snapshot.takenAt.slice(0, 16) }) : bt('csNoSnapshot') }}</span>
        <span v-if="cardNames" class="bht-cell-sub">· {{ cardNames }}</span>
        <el-button v-if="editable" link type="primary" icon="Refresh" @click="refreshRates">{{ bt('csRefreshRates') }}</el-button>
      </div>

      <el-form label-position="top" :disabled="!editable" class="cs-inputs">
        <el-form-item :label="bt('csTravellers')">
          <el-input-number v-model="inputs.travellers" :min="1" :max="99" controls-position="right" />
        </el-form-item>
        <el-form-item :label="bt('csRooms')">
          <el-input-number v-model="inputs.rooms" :min="0" :max="60" controls-position="right" />
        </el-form-item>
        <el-form-item :label="bt('csVehicle')">
          <div class="cs-inline">
            <el-switch v-model="inputs.withVehicle" />
            <el-select v-if="inputs.withVehicle" v-model="inputs.vehicleClass" clearable size="small" :placeholder="bt('csBySize')" style="width: 130px">
              <el-option v-for="c in vehicleClasses" :key="c.code" :label="c.label" :value="c.code" />
            </el-select>
            <span v-else class="bht-cell-sub">{{ bt('csPublicTransport') }}</span>
          </div>
        </el-form-item>
        <el-form-item :label="bt('csGuide')">
          <div class="cs-inline">
            <el-switch v-model="inputs.withGuide" />
            <el-checkbox v-if="inputs.withGuide" v-model="inputs.guideTravels">{{ bt('csGuideTravels') }}</el-checkbox>
          </div>
        </el-form-item>
        <el-form-item :label="bt('csOvertime')">
          <div class="cs-inline">
            <el-input-number v-model="inputs.vehicleOvertimeHours" :min="0" :max="200" size="small" controls-position="right" />
            <span class="bht-cell-sub">{{ bt('csOvertimeVehicle') }}</span>
            <el-input-number v-model="inputs.guideOvertimeHours" :min="0" :max="200" size="small" controls-position="right" />
            <span class="bht-cell-sub">{{ bt('csOvertimeGuide') }}</span>
          </div>
        </el-form-item>
        <el-form-item :label="bt('csTransferOnlyDays')">
          <el-input-number v-model="inputs.transferOnlyDays" :min="0" :max="60" controls-position="right" />
        </el-form-item>
      </el-form>

      <el-table :data="sortedLines" border size="small" class="data-table cs-lines" :row-class-name="rowClass" show-summary :summary-method="summary">
        <el-table-column :label="bt('csCategory')" width="110">
          <template #default="{ row }">
            <el-tag size="small" :type="CATEGORY_TAG[row.category as CostCategory]" disable-transitions>{{ bt(`csCat${row.category}`) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="bt('csItem')" min-width="240">
          <template #default="{ row }">
            <el-input v-if="row.manual && editable" v-model="row.label" size="small" />
            <span v-else class="bht-cell-main">{{ row.label }}</span>
            <span class="bht-cell-sub">{{ row.basis }}</span>
            <span v-if="row.warning" class="cs-warning"><el-icon><WarningFilled /></el-icon>{{ row.warning }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('csQuantity')" width="100" align="right">
          <template #default="{ row }">
            <el-input-number v-if="row.manual && editable" v-model="row.quantity" :min="0" :controls="false" size="small" style="width: 100%" />
            <span v-else>{{ row.quantity }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('csUnitRate')" width="110" align="right">
          <template #default="{ row }">
            <span :class="{ 'cs-struck': row.override != null }">{{ money(row.unitRate) }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('csOverride')" width="120" align="right">
          <template #default="{ row }">
            <el-input-number
              :model-value="row.override ?? undefined"
              :min="0"
              :precision="2"
              :controls="false"
              size="small"
              :disabled="!editable"
              :placeholder="'-'"
              style="width: 100%"
              @update:model-value="(v: number | undefined | null) => (row.override = v ?? undefined)"
            />
          </template>
        </el-table-column>
        <el-table-column :label="bt('csLineTotalUsd')" width="120" align="right">
          <template #default="{ row }">
            <strong>{{ money(lineTotal(row as CostLine)) }}</strong>
          </template>
        </el-table-column>
        <el-table-column v-if="editable" width="44" align="center">
          <template #default="{ row }">
            <el-button v-if="row.manual" link type="danger" icon="Delete" @click="removeLine(row as CostLine)" />
          </template>
        </el-table-column>
      </el-table>
      <div v-if="editable" class="cs-add">
        <el-button link type="primary" icon="Box" @click="addService">{{ bt('csAddService') }}</el-button>
        <el-button link type="primary" icon="Plus" @click="addBlank">{{ bt('csAddLine') }}</el-button>
      </div>

      <div class="cs-price">
        <el-form label-position="top" :disabled="!editable" class="cs-price-inputs">
          <el-form-item :label="bt('csMargin')">
            <el-input-number v-model="inputs.marginPct" :min="0" :max="200" :precision="1" controls-position="right" />
          </el-form-item>
          <el-form-item :label="bt('csHolidaySurcharge')">
            <el-input-number v-model="inputs.holidaySurchargePct" :min="0" :max="100" :precision="1" controls-position="right" />
            <div v-if="holiday.pct" class="bht-cell-sub cs-suggest">
              {{ bt('csHolidaySuggest', { name: holiday.name || '', pct: holiday.pct }) }}
              <el-button v-if="editable && inputs.holidaySurchargePct !== holiday.pct" link type="primary" size="small" @click="inputs.holidaySurchargePct = holiday.pct">{{ bt('csUse') }}</el-button>
            </div>
          </el-form-item>
          <el-form-item :label="bt('csPaymentFee')">
            <el-input-number v-model="inputs.paymentFeePct" :min="0" :max="20" :precision="2" controls-position="right" />
          </el-form-item>
        </el-form>
        <dl class="cs-result">
          <dt>{{ bt('csBase') }}</dt>
          <dd>{{ money(price.base) }} <span class="bht-cell-sub">({{ bt('csPerPersonShort', { v: money(price.base / Math.max(1, inputs.travellers)) }) }})</span></dd>
          <dt>{{ bt('csMarginAmount') }}</dt>
          <dd>{{ money(price.margin) }}</dd>
          <dt>{{ bt('csHolidayAmount') }}</dt>
          <dd>{{ money(price.holiday) }}</dd>
          <dt>{{ bt('csFeeAmount') }}</dt>
          <dd>{{ money(price.paymentFee) }}</dd>
          <dt class="cs-total">{{ bt('csSuggested') }}</dt>
          <dd class="cs-total">
            {{ money(price.total) }}
            <span class="bht-cell-sub">{{ bt('csPerPersonShort', { v: money(price.perPerson) }) }}</span>
          </dd>
        </dl>
      </div>
    </div>
    <template #footer>
      <span v-if="quotePrice != null" class="bht-cell-sub cs-current">{{ bt('csCurrentQuotePrice', { v: money(quotePrice) }) }}</span>
      <el-button v-if="editable" :disabled="!price.total" @click="usePrice">{{ bt('csUsePrice') }}</el-button>
      <el-button v-if="editable" type="primary" :loading="saving" @click="save">{{ bt('csSave') }}</el-button>
      <el-button @click="visible = false">{{ bt('close') }}</el-button>
    </template>
    <resource-picker ref="pickerRef" />
  </el-drawer>
</template>

<script setup lang="ts">
import { getCostSheet, getCostingSnapshot, getResourceCosts, saveCostSheet } from '@/api/boxhilltravel_manager/resource';
import {
  CATEGORY_ORDER,
  type CostingDay,
  buildCostLines,
  costRowFor,
  dayPlace,
  defaultInputs,
  lineTotal,
  mergeLines,
  snapshotRequestFor,
  suggestHolidaySurcharge,
  suggestPrice,
  toUsd
} from '@/api/boxhilltravel_manager/resource/costing';
import { resourceMockOn } from '@/api/boxhilltravel_manager/resource/mock/resRequest';
import type { CostCategory, CostLine, CostSheetInputs, CostingSnapshot, ServiceVO } from '@/api/boxhilltravel_manager/resource/types';
import modal from '@/plugins/modal';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import ResourcePicker from './ResourcePicker.vue';

const props = defineProps<{
  versionId?: string | number;
  days: CostingDay[];
  adults?: number;
  children?: number;
  hotelLevel?: string;
  startDate?: string;
  endDate?: string;
  editable: boolean;
  quotePrice?: number;
}>();
const emit = defineEmits<{ 'use-price': [total: number] }>();

const { bt } = useBoxhillI18n();
const t = (key: string, params?: Record<string, unknown>) => bt(key, params);
const mockOn = resourceMockOn();

const CATEGORY_TAG: Record<CostCategory, 'primary' | 'success' | 'warning' | 'info' | 'danger'> = {
  HOTEL: 'primary',
  MEAL: 'success',
  VEHICLE: 'info',
  GUIDE: 'warning',
  TICKET: 'danger',
  EXPERIENCE: 'success',
  TRANSPORT: 'info',
  SERVICE: 'primary',
  OTHER: 'info'
};

const visible = ref(false);
const loading = ref(false);
const saving = ref(false);
const snapshot = ref<CostingSnapshot>();
const lines = ref<CostLine[]>([]);
const inputs = ref<CostSheetInputs>(defaultInputs(2, [], 1));
const pickerRef = ref<InstanceType<typeof ResourcePicker>>();
let manualSeq = 0;

const cards = computed(() => Object.values(snapshot.value?.rateCards || {}));
const cardNames = computed(() => cards.value.map(card => card.countryName || card.countryId).join(', '));
const vehicleClasses = computed(() => cards.value[0]?.vehicleClasses || []);
const holiday = computed(() => suggestHolidaySurcharge(cards.value, props.startDate, props.endDate));
const price = computed(() => suggestPrice(lines.value, inputs.value));
const sortedLines = computed(() => lines.value.toSorted((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category)));
const money = (v?: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(Number(v || 0));
const rowClass = ({ row }: { row: CostLine }) => (row.warning ? 'cs-row-warning' : '');
const summary = ({ columns }: { columns: any[] }) => columns.map((_c, i) => (i === 1 ? bt('csBaseTotal') : i === 5 ? money(price.value.base) : ''));

const rebuild = () => {
  if (!snapshot.value) return;
  const fresh = buildCostLines({ days: props.days, tripHotelLevel: props.hotelLevel, inputs: inputs.value }, snapshot.value, t);
  lines.value = mergeLines(fresh, lines.value);
};
watch(inputs, rebuild, { deep: true });

const takeSnapshot = async () => {
  snapshot.value = (await getCostingSnapshot(snapshotRequestFor(props.days))).data;
};

/** Opens the sheet: the saved one (its frozen rates), or a new one with today's rates */
const open = async () => {
  visible.value = true;
  loading.value = true;
  lines.value = [];
  try {
    const saved = props.versionId ? (await getCostSheet(props.versionId)).data : null;
    if (saved) {
      snapshot.value = saved.snapshot;
      lines.value = saved.lines;
      inputs.value = { ...saved.inputs };
    } else {
      await takeSnapshot();
      const travellers = Math.max(1, Number(props.adults || 0) + Number(props.children || 0));
      const cities = new Set(props.days.map(day => String(dayPlace(day) ?? '')).filter(Boolean));
      inputs.value = defaultInputs(travellers, Object.values(snapshot.value?.rateCards || {}), cities.size);
      inputs.value.holidaySurchargePct = holiday.value.pct;
    }
    rebuild();
  } finally {
    loading.value = false;
  }
};

const refreshRates = async () => {
  await modal.confirm(bt('csRefreshConfirm'));
  loading.value = true;
  try {
    await takeSnapshot();
    rebuild();
  } finally {
    loading.value = false;
  }
};

const removeLine = (line: CostLine) => (lines.value = lines.value.filter(l => l !== line));
const addBlank = () => {
  lines.value = [...lines.value, { key: `MANUAL:${Date.now()}:${++manualSeq}`, category: 'OTHER', label: '', basis: bt('csManual'), quantity: 1, unitRate: 0, manual: true }];
};

/** A service from the library: its price row becomes a line (and is added to the frozen snapshot) */
const addService = () => {
  pickerRef.value?.open({ types: ['SERVICE'], title: bt('csAddService'), destinationId: dayPlace(props.days[0] || ({} as CostingDay)) }, async (_type, row) => {
    const service = row as ServiceVO;
    const costs = (await getResourceCosts('SERVICE', service.id)).data || [];
    const cost = costRowFor(costs, 'PRICE', props.startDate);
    const card = snapshot.value?.rateCards[String(service.countryId)] || cards.value[0];
    const unit = cost ? toUsd(cost.costAdult, cost.currency, card, 'OTHER') : undefined;
    const quantity = service.unit === 'PER_PERSON' ? inputs.value.travellers : service.unit === 'PER_DAY' ? props.days.length : 1;
    if (snapshot.value) snapshot.value.resources.push({ type: 'SERVICE', record: { ...service }, costs });
    lines.value = [
      ...lines.value,
      {
        key: `MANUAL:SERVICE:${service.id}:${++manualSeq}`,
        category: 'SERVICE',
        label: service.name,
        basis: bt(`rlUnit${service.unit}`),
        quantity,
        unitRate: unit ?? 0,
        warning: unit === undefined ? bt('csNoRate', { what: service.name }) : undefined,
        manual: true,
        source: { type: 'SERVICE', id: service.id }
      }
    ];
  });
};

const usePrice = () => {
  emit('use-price', price.value.total);
  modal.msgSuccess(bt('csPriceCopied', { v: money(price.value.total) }));
};

const save = async () => {
  if (!props.versionId || !snapshot.value) return;
  saving.value = true;
  try {
    await saveCostSheet(props.versionId, { inputs: inputs.value, lines: lines.value, snapshot: snapshot.value });
    modal.msgSuccess(bt('csSaved'));
  } finally {
    saving.value = false;
  }
};

defineExpose({ open });
</script>

<style scoped>
.cs-alert {
  margin-bottom: 8px;
}

.cs-snapshot {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  font-size: 13px;
}

.cs-inputs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 14px;
}

.cs-inline {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.cs-warning {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--el-color-warning-dark-2);
}

.cs-struck {
  text-decoration: line-through;
  color: var(--el-text-color-placeholder);
}

.cs-lines :deep(.cs-row-warning) {
  --el-table-tr-bg-color: var(--el-color-warning-light-9);
}

.cs-add {
  margin: 8px 0 16px;
}

.cs-price {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 20px;
  padding: 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: var(--el-fill-color-lighter);
}

.cs-price-inputs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 14px;
}

.cs-suggest {
  margin-top: 4px;
}

.cs-result {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 14px;
  margin: 0;
}

.cs-result dt {
  color: var(--el-text-color-secondary);
}

.cs-result dd {
  margin: 0;
  text-align: right;
}

.cs-total {
  font-size: 16px;
  font-weight: 600;
  color: var(--el-color-primary);
}

.cs-current {
  margin-right: 12px;
}

@media (max-width: 900px) {
  .cs-inputs,
  .cs-price,
  .cs-price-inputs {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
