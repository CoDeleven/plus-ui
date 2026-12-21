<!--
  Edit one country's rate card. All amounts are USD base cost (no margin, fees or surcharges).
  Read-only without boxhilltravel_manager:rate_card:edit.
-->
<template>
  <el-dialog v-model="visible" :title="title" width="1040px" append-to-body destroy-on-close :close-on-click-modal="false">
    <div v-loading="loading">
      <el-tabs v-model="tab">
        <el-tab-pane :label="bt('rcTabSettings')" name="settings">
          <el-form label-position="top" :disabled="!editable" class="rc-grid">
            <el-form-item :label="bt('rcCountry')" required>
              <destination-select v-model="card.countryId" :placeholder="bt('rcChooseCountry')" />
            </el-form-item>
            <el-form-item :label="bt('rcLocalCurrency')">
              <el-select v-model="card.currency" style="width: 100%">
                <el-option v-for="code in COST_CURRENCIES" :key="code" :label="code" :value="code" />
              </el-select>
            </el-form-item>
            <el-form-item :label="bt('status')">
              <el-switch v-model="card.status" :active-value="1" :inactive-value="0" :active-text="bt('rlActive')" :inactive-text="bt('rlInactive')" inline-prompt />
            </el-form-item>

            <el-form-item :label="bt('rcExchangeRates')" class="rc-span-3">
              <div class="rc-block">
                <div v-for="(rate, code) in card.exchangeRates" :key="code" class="rc-inline">
                  <span>1 USD =</span>
                  <el-input-number v-model="card.exchangeRates[code]" :min="0.0001" :precision="4" :controls="false" size="small" />
                  <strong>{{ code }}</strong>
                  <el-button v-if="editable" link type="danger" icon="Delete" @click="removeCurrency(String(code))" />
                </div>
                <el-select v-if="editable" v-model="newCurrency" size="small" :placeholder="bt('rcAddCurrency')" style="width: 160px" @change="addCurrency">
                  <el-option v-for="code in COST_CURRENCIES.filter(c => c !== 'USD' && !(c in card.exchangeRates))" :key="code" :label="code" :value="code" />
                </el-select>
                <div class="bht-cell-sub">{{ bt('rcExchangeHint') }}</div>
              </div>
            </el-form-item>

            <el-form-item :label="bt('rcSteps')" class="rc-span-3">
              <div class="rc-block">
                <div class="rc-steps">
                  <label v-for="key in ROUNDING_KEYS" :key="key" class="rc-step">
                    <span class="bht-cell-sub">{{ bt(`rcStep${key}`) }}</span>
                    <el-input-number v-model="card.rules.steps[key]" :min="0" :precision="2" :controls="false" size="small" />
                  </label>
                </div>
                <div class="bht-cell-sub">{{ bt('rcStepsHint') }}</div>
              </div>
            </el-form-item>

            <el-form-item :label="bt('rcTicketMinimum')">
              <el-input-number v-model="card.rules.ticketMinimum" :min="0" :precision="2" controls-position="right" />
            </el-form-item>
            <el-form-item :label="bt('rcChildrenPayAdult')">
              <el-switch v-model="card.rules.childrenPayAdultTickets" />
            </el-form-item>
            <el-form-item :label="bt('rcFlightFactor')">
              <el-input-number v-model="card.rules.flightFareFactor" :min="0" :max="2" :precision="2" :step="0.05" controls-position="right" />
            </el-form-item>
            <el-form-item :label="bt('rcVehicleHours')">
              <el-input-number v-model="card.rules.vehicleHoursPerDay" :min="1" :max="24" controls-position="right" />
            </el-form-item>
            <el-form-item :label="bt('rcGuideHours')">
              <el-input-number v-model="card.rules.guideHoursPerDay" :min="1" :max="24" controls-position="right" />
            </el-form-item>
            <el-form-item :label="bt('rcGuideMealsPerDay')">
              <el-input-number v-model="card.rules.guideMealsPerDay" :min="0" :max="3" controls-position="right" />
            </el-form-item>
            <el-form-item :label="bt('rcIntercityKm')">
              <el-input-number v-model="card.rules.intercityMinKm" :min="0" controls-position="right" />
            </el-form-item>
            <el-form-item :label="bt('rcVehicleKm')">
              <el-input-number v-model="card.rules.vehicleKmPerDay" :min="0" controls-position="right" :placeholder="bt('rcNoLimit')" />
            </el-form-item>
            <el-form-item :label="bt('rcGuideAccommodationRule')" class="rc-span-2">
              <div class="rc-block">
                <el-radio-group v-model="card.rules.guideAccommodationRule">
                  <el-radio value="AWAY_FROM_HOME">{{ bt('rcRuleAWAY_FROM_HOME') }}</el-radio>
                  <el-radio value="MULTI_CITY_LONG_LEGS">{{ bt('rcRuleMULTI_CITY_LONG_LEGS') }}</el-radio>
                </el-radio-group>
              </div>
            </el-form-item>
            <el-form-item v-if="card.rules.guideAccommodationRule === 'MULTI_CITY_LONG_LEGS'" :label="bt('rcGuideAccommodationKm')">
              <el-input-number v-model="card.rules.guideAccommodationMinKm" :min="0" controls-position="right" />
            </el-form-item>
            <el-form-item :label="bt('rcMealAllowanceMaxGuests')">
              <el-input-number v-model="card.rules.guideMealAllowanceMaxGuests" :min="1" :max="99" controls-position="right" :placeholder="bt('rcNoLimit')" />
            </el-form-item>
            <el-form-item :label="bt('rcPublicPaidByGuests')">
              <el-switch v-model="card.rules.publicTransportPaidByGuests" />
            </el-form-item>
            <el-form-item :label="bt('rcPublicCountsGuide')">
              <el-switch v-model="card.rules.publicTransportCountsGuide" :disabled="card.rules.publicTransportPaidByGuests" />
            </el-form-item>
            <el-form-item :label="bt('rcPublicMaxGuests')">
              <el-input-number v-model="card.rules.publicTransportMaxGuests" :min="1" :max="99" controls-position="right" placeholder="6" />
            </el-form-item>
            <el-form-item :label="bt('rcDriverTipDefault')">
              <el-switch v-model="card.rules.driverTipDefault" />
            </el-form-item>
            <el-form-item :label="bt('rcTransferEstimatePct')">
              <el-input-number v-model="card.rules.transferEstimatePct" :min="0" :max="100" controls-position="right" />
            </el-form-item>
            <el-form-item :label="bt('rcTransferEstimateStep')">
              <el-input-number v-model="card.rules.transferEstimateStep" :min="0" :max="100" controls-position="right" />
            </el-form-item>
            <el-form-item :label="bt('rcSellPriceStep')">
              <el-input-number v-model="card.rules.sellPriceStep" :min="1" :max="1000" controls-position="right" />
            </el-form-item>
            <el-form-item :label="bt('rcDefaultMargin')">
              <el-input-number v-model="card.defaultMarginPct" :min="0" :max="200" :precision="1" controls-position="right" />
            </el-form-item>
            <el-form-item :label="bt('rcDefaultFee')">
              <el-input-number v-model="card.defaultPaymentFeePct" :min="0" :max="20" :precision="2" controls-position="right" />
            </el-form-item>
            <el-form-item :label="bt('rlInternalNote')" class="rc-span-2">
              <el-input v-model="card.note" type="textarea" :autosize="{ minRows: 1, maxRows: 4 }" maxlength="500" />
            </el-form-item>
          </el-form>
        </el-tab-pane>

        <el-tab-pane :label="`${bt('rcCityGroups')} (${card.cityGroups.length})`" name="groups">
          <p class="bht-cell-sub">{{ bt('rcGroupsHint') }}</p>
          <el-form label-position="left" label-width="auto" :disabled="!editable" class="rc-default-group">
            <el-form-item :label="bt('rcDefaultGroup')">
              <el-select :model-value="defaultGroupCode" style="width: 280px" @update:model-value="setDefaultGroup">
                <el-option v-for="g in card.cityGroups" :key="g.code" :label="`${bt('rcGroup')} ${g.code}${g.name ? ` · ${g.name}` : ''}`" :value="g.code" />
              </el-select>
              <span class="bht-cell-sub rc-inline-hint">{{ bt('rcDefaultGroupHint') }}</span>
            </el-form-item>
          </el-form>
          <div v-for="(group, gi) in card.cityGroups" :key="gi" class="rc-group">
            <div class="rc-inline">
              <el-input v-model="group.code" size="small" maxlength="10" style="width: 70px" :disabled="!editable" />
              <el-input v-model="group.name" size="small" maxlength="60" :placeholder="bt('rcGroupName')" style="width: 220px" :disabled="!editable" />
              <el-tag v-if="group.isDefault" size="small" type="success" disable-transitions>{{ bt('rcPlusUnlisted') }}</el-tag>
              <el-button v-if="editable" link type="danger" icon="Delete" @click="card.cityGroups.splice(gi, 1)" />
            </div>
            <div class="rc-cities">
              <el-tag v-for="(id, ci) in group.cityIds" :key="id" :closable="editable" disable-transitions @close="removeCity(group, ci)">{{ group.cityNames?.[ci] || id }}</el-tag>
              <div v-if="editable" class="rc-add-city">
                <destination-select :model-value="undefined" :placeholder="bt('rcAddCity')" @update:model-value="(id: any) => addCity(group, id)" />
              </div>
            </div>
          </div>
          <el-button v-if="editable" link type="primary" icon="Plus" @click="addGroup">{{ bt('rcAddGroup') }}</el-button>
        </el-tab-pane>

        <el-tab-pane :label="bt('rcTabRates')" name="rates">
          <p class="bht-cell-sub">{{ bt('rcRatesHint') }}</p>
          <div v-if="editable" class="rc-estimate-bar">
            <el-button size="small" icon="MagicStick" @click="fillTransferEstimates">{{ bt('rcEstimateTransfers') }}</el-button>
            <span class="bht-cell-sub">{{ bt('rcEstimateTransfersHint', { pct: card.rules.transferEstimatePct ?? 50, step: card.rules.transferEstimateStep ?? 5 }) }}</span>
          </div>
          <el-table :data="rateRows" border size="small" class="data-table">
            <el-table-column :label="bt('rcRate')" min-width="230">
              <template #default="{ row }">
                <span class="bht-cell-main">{{ row.label }}</span>
                <span class="bht-cell-sub">{{ row.unit }}</span>
              </template>
            </el-table-column>
            <el-table-column v-for="group in card.cityGroups" :key="group.code" :label="`${bt('rcGroup')} ${group.code} (USD)`" width="140" align="right">
              <template #default="{ row }">
                <el-input-number
                  :model-value="card.rates[group.code]?.[row.key as RateKey]"
                  :min="0"
                  :precision="2"
                  :controls="false"
                  size="small"
                  :disabled="!editable"
                  style="width: 100%"
                  @update:model-value="(v: number | undefined) => setRate(group.code, row.key, v)"
                />
                <el-tooltip v-if="isEstimate(group.code, row.key)" :content="bt('rcEstimateTip')" placement="top">
                  <el-tag size="small" type="warning" effect="plain" class="rc-estimate-tag" disable-transitions>{{ bt('rcEstimate') }}</el-tag>
                </el-tooltip>
              </template>
            </el-table-column>
          </el-table>

          <h4 class="rc-subhead">{{ bt('rcVehicleClasses') }}</h4>
          <p class="bht-cell-sub">{{ bt('rcVehicleClassesHint') }}</p>
          <el-table :data="card.vehicleClasses" border size="small" class="data-table">
            <el-table-column :label="bt('rcClassCode')" width="120">
              <template #default="{ row }"><el-input v-model="row.code" size="small" maxlength="10" :disabled="!editable" /></template>
            </el-table-column>
            <el-table-column :label="bt('rcClassLabel')" min-width="160">
              <template #default="{ row }"><el-input v-model="row.label" size="small" maxlength="40" :disabled="!editable" /></template>
            </el-table-column>
            <el-table-column :label="bt('rcMaxGuests')" width="140">
              <template #default="{ row }"><el-input-number v-model="row.maxGuests" size="small" :min="1" :max="60" :disabled="!editable" controls-position="right" /></template>
            </el-table-column>
            <el-table-column v-if="editable" width="50" align="center">
              <template #default="{ $index }"><el-button link type="danger" icon="Delete" @click="card.vehicleClasses.splice($index, 1)" /></template>
            </el-table-column>
          </el-table>
          <el-button v-if="editable" link type="primary" icon="Plus" class="rc-add" @click="card.vehicleClasses.push({ code: '', label: '', maxGuests: 1 })">{{ bt('rcAddVehicleClass') }}</el-button>
        </el-tab-pane>

        <el-tab-pane :label="`${bt('rcHolidays')} (${card.holidays.length})`" name="holidays">
          <p class="bht-cell-sub">{{ bt('rcHolidaysHint') }}</p>
          <el-form label-position="top" :disabled="!editable" class="rc-grid">
            <el-form-item :label="bt('rcHolidayPct')">
              <el-input-number v-model="card.rules.holidaySurchargePct" :min="0" :max="200" :precision="1" controls-position="right" />
            </el-form-item>
            <el-form-item :label="bt('rcYear')">
              <el-select v-model="year" style="width: 120px">
                <el-option v-for="y in years" :key="y" :label="y" :value="y" />
              </el-select>
            </el-form-item>
            <el-form-item :label="bt('rcToConfirm')">
              <span class="bht-cell-sub">{{ bt('rcToConfirmCount', { n: card.holidays.filter(h => h.confirmed === false).length }) }}</span>
            </el-form-item>
          </el-form>
          <el-table :data="yearHolidays" border size="small" class="data-table">
            <el-table-column :label="bt('rcHolidayName')" min-width="180">
              <template #default="{ row }"><el-input v-model="row.name" size="small" maxlength="60" :disabled="!editable" /></template>
            </el-table-column>
            <el-table-column :label="bt('rlDates')" min-width="240">
              <template #default="{ row }">
                <el-date-picker
                  :model-value="row.dateFrom ? [row.dateFrom, row.dateTo] : undefined"
                  type="daterange"
                  value-format="YYYY-MM-DD"
                  size="small"
                  :disabled="!editable"
                  style="width: 100%"
                  @update:model-value="(v: [string, string] | null) => ((row.dateFrom = v?.[0] || ''), (row.dateTo = v?.[1] || ''))"
                />
              </template>
            </el-table-column>
            <el-table-column :label="bt('rcConfirmed')" width="110" align="center">
              <template #default="{ row }">
                <el-checkbox :model-value="row.confirmed !== false" :disabled="!editable" @update:model-value="(v: any) => (row.confirmed = !!v)" />
                <el-tag v-if="row.confirmed === false" size="small" type="warning" disable-transitions class="rc-confirm-tag">{{ bt('rcToConfirm') }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column :label="bt('rlNotes')" min-width="200">
              <template #default="{ row }"><el-input v-model="row.note" size="small" maxlength="200" :disabled="!editable" /></template>
            </el-table-column>
            <el-table-column v-if="editable" width="50" align="center">
              <template #default="{ row }"><el-button link type="danger" icon="Delete" @click="card.holidays.splice(card.holidays.indexOf(row as HolidayPeriod), 1)" /></template>
            </el-table-column>
          </el-table>
          <el-button v-if="editable" link type="primary" icon="Plus" class="rc-add" @click="card.holidays.push({ name: '', dateFrom: `${year}-01-01`, dateTo: `${year}-01-01`, confirmed: false })">{{ bt('rcAddHoliday') }}</el-button>
        </el-tab-pane>
      </el-tabs>
    </div>
    <template #footer>
      <el-button v-if="editable" type="primary" :loading="saving" @click="save">{{ bt('confirm') }}</el-button>
      <el-button @click="visible = false">{{ editable ? bt('cancel') : bt('close') }}</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { getRateCard, saveRateCard } from '@/api/boxhilltravel_manager/resource';
import { estimateTransfers } from '@/api/boxhilltravel_manager/resource/costing';
import type { CityGroup, HolidayPeriod, RateCardVO, RateKey, RoundingKey } from '@/api/boxhilltravel_manager/resource/types';
import modal from '@/plugins/modal';
import DestinationSelect from '../tour_editor/components/DestinationSelect.vue';
import { COST_CURRENCIES } from '../resource_library/config';
import { resolvePlace } from '../resource_library/usePlace';
import { useBoxhillI18n } from '../useBoxhillI18n';

const emit = defineEmits<{ saved: [] }>();
const { bt } = useBoxhillI18n();

const ROUNDING_KEYS: RoundingKey[] = ['ACCOMMODATION', 'MEAL', 'VEHICLE', 'GUIDE', 'TRANSPORT', 'PUBLIC_TRANSPORT', 'HOURLY', 'TICKET', 'OTHER'];
/** Rate rows in the owner's order; vehicle classes are added after the meal and hotel rows */
const STATIC_RATES: Array<{ key: RateKey; unit: string }> = [
  { key: 'MEAL_PP', unit: 'rcUnitPersonMeal' },
  { key: 'HOTEL_STANDARD_3', unit: 'rcUnitRoomNight' },
  { key: 'HOTEL_SUPERIOR_4', unit: 'rcUnitRoomNight' },
  { key: 'HOTEL_DELUXE_5', unit: 'rcUnitRoomNight' }
];
const AFTER_VEHICLE_RATES: Array<{ key: RateKey; unit: string }> = [
  { key: 'VEHICLE_OVERTIME_HOUR', unit: 'rcUnitHourFallback' },
  { key: 'VEHICLE_EXTRA_KM', unit: 'rcUnitKm' },
  { key: 'GUIDE_DAY', unit: 'rcUnitGroupDay' },
  { key: 'GUIDE_OTHER_LANGUAGE_DAY', unit: 'rcUnitDay' },
  { key: 'GUIDE_HOLIDAY_DAY', unit: 'rcUnitHolidayDay' },
  { key: 'GUIDE_OVERTIME_HOUR', unit: 'rcUnitHour' },
  { key: 'GUIDE_ACCOMMODATION_NIGHT', unit: 'rcUnitNight' },
  { key: 'GUIDE_MEAL_ALLOWANCE', unit: 'rcUnitMeal' },
  { key: 'PUBLIC_TRANSPORT_PP_DAY', unit: 'rcUnitPersonDay' },
  { key: 'GUIDE_NO_VEHICLE_DAY', unit: 'rcUnitDay' }
];

const blank = (): RateCardVO => ({
  countryId: '',
  currency: 'CNY',
  exchangeRates: {},
  rules: { steps: {}, childrenPayAdultTickets: true, guideMealsPerDay: 2, guideAccommodationRule: 'AWAY_FROM_HOME', holidaySurchargePct: 0, sellPriceStep: 10 },
  cityGroups: [
    { code: 'A', name: '', cityIds: [], cityNames: [] },
    { code: 'B', name: '', cityIds: [], cityNames: [], isDefault: true }
  ],
  vehicleClasses: [],
  rates: {},
  holidays: [],
  status: 1
});

const visible = ref(false);
const loading = ref(false);
const saving = ref(false);
const editable = ref(false);
const tab = ref('settings');
const card = ref<RateCardVO>(blank());
const newCurrency = ref<string>();
const year = ref(new Date().getFullYear() + 1);
const years = computed(() => {
  const found = new Set(card.value.holidays.map(h => Number(String(h.dateFrom).slice(0, 4))).filter(Boolean));
  found.add(year.value);
  return [...found].toSorted();
});
/** The periods of the chosen year (dates carry the year) */
const yearHolidays = computed(() => card.value.holidays.filter(h => String(h.dateFrom).startsWith(String(year.value))).toSorted((a, b) => a.dateFrom.localeCompare(b.dateFrom)));

const title = computed(() => (card.value.id ? bt('rcEditTitle', { country: card.value.countryName || card.value.countryId }) : bt('rcAdd')));
const rateRows = computed(() => [
  ...STATIC_RATES.map(r => ({ key: r.key, label: bt(`rcRate${r.key}`), unit: bt(r.unit) })),
  ...card.value.vehicleClasses.flatMap(c => [
    { key: `VEHICLE_${c.code}`, label: bt('rcRateVehicle', { cls: c.label || c.code }), unit: bt('rcUnitVehicleDay') },
    { key: `VEHICLE_OT_${c.code}`, label: bt('rcRateVehicleOt', { cls: c.label || c.code }), unit: bt('rcUnitHour') },
    { key: `TRANSFER_${c.code}`, label: bt('rcRateTransfer', { cls: c.label || c.code }), unit: bt('rcUnitTransfer') },
    { key: `DRIVER_TIP_${c.code}`, label: bt('rcRateDriverTip', { cls: c.label || c.code }), unit: bt('rcUnitVehicleDay') }
  ]),
  ...AFTER_VEHICLE_RATES.map(r => ({ key: r.key, label: bt(`rcRate${r.key}`), unit: bt(r.unit) }))
]);

const setRate = (group: string, key: string, value?: number) => {
  card.value.rates = { ...card.value.rates, [group]: { ...card.value.rates[group], [key]: value } };
  // A rate typed by staff is no longer an estimate
  card.value.estimatedRates = (card.value.estimatedRates || []).filter(k => k !== `${group}:${key}`);
};
const isEstimate = (group: string, key: string) => (card.value.estimatedRates || []).includes(`${group}:${key}`);
const fillTransferEstimates = () => {
  const result = estimateTransfers(card.value);
  card.value.rates = result.rates;
  card.value.estimatedRates = result.estimatedRates;
  modal.msgSuccess(bt('rcEstimatesFilled', { n: result.filled }));
};
const defaultGroupCode = computed(() => card.value.cityGroups.find(g => g.isDefault)?.code);
const setDefaultGroup = (code: string) => card.value.cityGroups.forEach(g => (g.isDefault = g.code === code));
const addCurrency = (code?: string) => {
  if (code) card.value.exchangeRates = { ...card.value.exchangeRates, [code]: 1 };
  newCurrency.value = undefined;
};
const removeCurrency = (code: string) => {
  const { [code]: _removed, ...rest } = card.value.exchangeRates;
  card.value.exchangeRates = rest;
};
const addGroup = () => {
  const next = String.fromCharCode(65 + card.value.cityGroups.length);
  card.value.cityGroups.push({ code: next, name: '', cityIds: [], cityNames: [] });
};
const addCity = async (group: CityGroup, id?: string | number) => {
  if (!id || group.cityIds.some(c => String(c) === String(id))) return;
  const place = await resolvePlace(id);
  group.cityIds.push(id);
  group.cityNames = [...(group.cityNames || []), place?.name || String(id)];
};
const removeCity = (group: CityGroup, index: number) => {
  group.cityIds.splice(index, 1);
  group.cityNames?.splice(index, 1);
};

const open = async (id?: string | number, canEdit = false) => {
  editable.value = canEdit;
  tab.value = 'settings';
  card.value = blank();
  visible.value = true;
  if (id === undefined) return;
  loading.value = true;
  try {
    const res = await getRateCard(id);
    card.value = { ...blank(), ...res.data };
  } finally {
    loading.value = false;
  }
};

const save = async () => {
  if (!card.value.countryId) {
    modal.msgWarning(bt('rcCountryRequired'));
    return;
  }
  if (card.value.cityGroups.filter(g => g.isDefault).length !== 1) {
    tab.value = 'groups';
    modal.msgWarning(bt('rcOneDefaultGroup'));
    return;
  }
  saving.value = true;
  try {
    await saveRateCard(card.value);
    modal.msgSuccess(bt('rlSaved'));
    visible.value = false;
    emit('saved');
  } finally {
    saving.value = false;
  }
};

defineExpose({ open });
</script>

<style scoped>
.rc-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 14px;
}

.rc-span-2 {
  grid-column: span 2;
}

.rc-span-3 {
  grid-column: span 3;
}

.rc-block {
  width: 100%;
}

.rc-inline {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.rc-steps {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}

.rc-step {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rc-group {
  padding: 10px;
  margin-bottom: 8px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.rc-cities {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.rc-add-city {
  width: 220px;
}

.rc-subhead {
  margin: 16px 0 4px;
}

.rc-default-group {
  margin-bottom: 8px;
}

.rc-inline-hint {
  margin-left: 10px;
}

.rc-estimate-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}

.rc-estimate-tag {
  margin-top: 2px;
}

.rc-confirm-tag {
  margin-left: 4px;
}

.rc-add {
  margin-top: 8px;
}
</style>
