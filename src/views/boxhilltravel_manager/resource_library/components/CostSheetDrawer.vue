<!--
  Cost sheet of one proposal version (staff with boxhilltravel_manager:resource:cost only; never on
  the customer page or the preview). Lines are built from the days with the country's costing rules
  (api/.../resource/costing.ts) and a rate snapshot frozen with the version, so later rate changes do
  not alter this quote.
  - Hotel levels side by side: everything that does not depend on the hotel is computed once and is
    the same in every level; only hotel and cruise/package lines differ.
  - Per-day inputs (transfers, overtime, extra km, city-change days), price by group size,
    generated Includes / Not included / Notes and a one-page overview for the customer.
-->
<template>
  <el-drawer v-model="visible" :title="bt('csTitle')" size="min(1220px, 97vw)" append-to-body destroy-on-close class="cs-drawer">
    <div v-loading="loading" class="cs">
      <el-alert type="info" :closable="false" show-icon :title="bt('csStaffOnly')" class="cs-alert" />
      <el-alert v-if="quoteBlocked" type="error" :closable="false" show-icon :title="bt('csCruiseBlocked')" />
      <el-alert v-if="mockOn" type="warning" :closable="false" show-icon :title="bt('csMockBanner')" class="cs-alert" />

      <div class="cs-snapshot">
        <el-icon><Lock /></el-icon>
        <span>{{ snapshot ? bt('csSnapshotTaken', { date: snapshot.takenAt.slice(0, 16) }) : bt('csNoSnapshot') }}</span>
        <span v-if="cardNames" class="bht-cell-sub">· {{ cardNames }}</span>
        <el-button v-if="editable" link type="primary" icon="Refresh" @click="refreshRates">{{ bt('csRefreshRates') }}</el-button>
      </div>

      <div v-for="plan in cruisePlans" :key="plan.key" style="margin:12px 0">
        <strong>{{ plan.title }} — 行程航向与夜数 / Itinerary direction and nights</strong>
        <el-select :model-value="inputs.cruisePlans?.[plan.key]?.direction" :disabled="!editable" @update:model-value="v => updateCruisePlan(plan.key, 'direction', v)"><el-option label="下水 / Downstream" value="DOWNSTREAM" /><el-option label="上水 / Upstream" value="UPSTREAM" /></el-select>
        <el-input-number :model-value="inputs.cruisePlans?.[plan.key]?.nights" :disabled="!editable" :min="1" :max="30" @update:model-value="v => updateCruisePlan(plan.key, 'nights', v)" />
      </div>
      <!-- Trip inputs -->
      <el-form label-position="top" :disabled="!editable" class="cs-inputs">
        <el-form-item :label="bt('csTravellers')">
          <el-input-number v-model="inputs.travellers" :min="1" :max="99" controls-position="right" />
        </el-form-item>
        <el-form-item :label="bt('csRooms')">
          <el-input-number v-model="inputs.rooms" :min="0" :max="60" controls-position="right" />
        </el-form-item>
        <el-form-item :label="bt('csSingleSupplement')">
          <el-input-number v-model="inputs.singleSupplement" :min="0" :precision="2" controls-position="right" :placeholder="bt('rlOptional')" />
        </el-form-item>
        <el-form-item :label="bt('csVehicle')" class="cs-span-2">
          <div class="cs-block">
            <div class="cs-inline">
              <el-switch v-model="inputs.withVehicle" />
              <template v-if="inputs.withVehicle">
                <el-select v-model="inputs.vehicleClass" clearable size="small" :placeholder="bt('csBySize')" style="width: 150px" @change="inputs.vehicleCount = undefined">
                  <el-option v-for="c in vehicleClasses" :key="c.code" :label="`${c.label} (≤ ${c.maxGuests})`" :value="c.code" />
                </el-select>
                <el-input-number v-if="inputs.vehicleClass" v-model="inputs.vehicleCount" :min="1" :max="20" size="small" controls-position="right" :placeholder="bt('csAsNeeded')" style="width: 110px" />
                <el-checkbox v-if="hasDriverTip" v-model="inputs.driverTip">{{ bt('csDriverTip') }}</el-checkbox>
              </template>
              <span v-else class="bht-cell-sub">{{ firstCard?.rules.publicTransportPaidByGuests ? bt('csPublicPaidByGuests') : bt('csPublicTransport') }}</span>
            </div>
            <div class="bht-cell-sub cs-plan">{{ bt('csVehicleDefaultHint') }}</div>
            <div v-if="carDayCount && autoPlan" class="bht-cell-sub cs-plan"><el-icon><Van /></el-icon>{{ autoPlan }}</div>
          </div>
        </el-form-item>
        <el-form-item :label="bt('csGuide')">
          <div class="cs-block">
            <div class="cs-inline">
              <el-switch v-model="inputs.withGuide" />
              <el-checkbox v-if="inputs.withGuide && hasLanguageSurcharge" v-model="inputs.otherLanguageGuide">{{ bt('csOtherLanguage') }}</el-checkbox>
            </div>
            <div v-if="inputs.withGuide" class="cs-inline cs-plan">
              <template v-if="accommodationRule === 'AWAY_FROM_HOME'">
                <span class="bht-cell-sub">{{ bt('csGuideHome') }}</span>
                <el-select v-model="inputs.guideHomeCityId" size="small" clearable style="width: 140px">
                  <el-option v-for="c in tripCities" :key="c.id" :label="c.name" :value="c.id" />
                </el-select>
              </template>
              <el-checkbox v-else v-model="inputs.guideTravels">{{ bt('csGuideLongLegs') }}</el-checkbox>
            </div>
          </div>
        </el-form-item>
        <el-form-item :label="bt('csLevels')" class="cs-span-3">
          <div class="cs-block">
            <el-checkbox-group :model-value="inputs.levels" @update:model-value="setLevels">
              <el-checkbox v-for="level in HOTEL_ONLY_LEVELS" :key="level" :value="level" :disabled="level === inputs.levels[0]">
                {{ hotelLevelLabel(level) }}<template v-if="level === inputs.levels[0]"> · {{ bt('csPlanLevel') }}</template>
              </el-checkbox>
            </el-checkbox-group>
            <div v-for="level in inputs.levels.slice(1)" :key="level" class="cs-level-hotels">
              <el-tag size="small" disable-transitions>{{ hotelLevelLabel(level) }}</el-tag>
              <span v-for="city in tripCities" :key="city.id" class="cs-inline">
                <span class="bht-cell-sub">{{ city.name }}</span>
                <el-select
                  :model-value="inputs.levelHotels?.[level]?.[String(city.id)]"
                  size="small"
                  clearable
                  :placeholder="bt('csRateCardHotel')"
                  style="width: 190px"
                  @update:model-value="(v: any) => setLevelHotel(level, String(city.id), v)"
                >
                  <el-option v-for="h in hotelsFor(level, String(city.id))" :key="h.id" :label="h.name" :value="h.id" />
                </el-select>
              </span>
            </div>
          </div>
        </el-form-item>
      </el-form>

      <!-- Per day -->
      <el-collapse v-model="openPanels" class="cs-days">
        <el-collapse-item name="days">
          <template #title>
            <span class="cs-days-title">{{ bt('csPerDay') }}</span>
            <span class="bht-cell-sub">{{ bt('csPerDaySummary', dayTotals) }}</span>
            <el-tag v-if="unconfirmedCityChanges" size="small" type="warning" class="cs-title-tag" disable-transitions>{{ bt('csCityChangePrompt', { n: unconfirmedCityChanges }) }}</el-tag>
          </template>
          <el-table :data="dayRows" border size="small" class="data-table">
            <el-table-column :label="bt('csDay')" min-width="170">
              <template #default="{ row }">
                <span class="bht-cell-main">{{ bt('teDayN', { n: row.day.dayNumber }) }} · {{ row.city }}</span>
                <span class="bht-cell-sub">{{ row.day.dayDate || '-' }}</span>
                <el-tag v-if="row.holiday" size="small" type="danger" effect="plain" disable-transitions>{{ row.holiday }}</el-tag>
                <el-tag v-if="row.covered" size="small" type="primary" effect="plain" disable-transitions>{{ bt('csCovered', { name: row.covered }) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column :label="bt('csCityChange')" min-width="180">
              <template #default="{ row }">
                <template v-if="row.change">
                  <el-checkbox :model-value="!!row.input.bothCities" :disabled="!editable" @update:model-value="(v: any) => setDay(row.day, 'bothCities', !!v)">{{ bt('csBothPaid', { from: row.from }) }}</el-checkbox>
                  <div v-if="row.input.bothCities === undefined" class="cs-warning"><el-icon><WarningFilled /></el-icon>{{ bt('csConfirmBoth') }}</div>
                </template>
              </template>
            </el-table-column>
            <el-table-column :label="bt('csInCity')" min-width="250">
              <template #default="{ row }">
                <template v-if="!row.input.transferOnly">
                  <el-select :model-value="row.mode" size="small" :disabled="!editable" style="width: 150px" @update:model-value="(v: any) => setDay(row.day, 'transport', v)">
                    <el-option v-for="m in TRANSPORT_MODES" :key="m" :label="bt(`csMode${m}`)" :value="m" />
                  </el-select>
                  <el-button v-if="editable && row.sameCityDays > 1" link type="primary" size="small" class="cs-apply-city" @click="applyToCity(row.day, row.mode)">{{ bt('csApplyCity', { city: row.city }) }}</el-button>
                  <div v-for="w in row.warnings" :key="w" class="cs-warning"><el-icon><WarningFilled /></el-icon>{{ w }}</div>
                  <div v-if="row.mode === 'PUBLIC' && row.paidByGuests" class="bht-cell-sub">{{ bt('csPaidLocally') }}</div>
                </template>
                <span v-else class="bht-cell-sub">{{ bt('csTransfersOnlyDay') }}</span>
              </template>
            </el-table-column>
            <el-table-column :label="bt('csTransferOnly')" width="96" align="center">
              <template #default="{ row }">
                <el-checkbox :model-value="!!row.input.transferOnly" :disabled="!editable" @update:model-value="(v: any) => setDay(row.day, 'transferOnly', !!v)" />
              </template>
            </el-table-column>
            <el-table-column :label="bt('csTransfers')" width="110">
              <template #default="{ row }">
                <el-input-number :model-value="row.input.transfers ?? (row.input.transferOnly ? 1 : 0)" :min="0" :max="6" size="small" :disabled="!editable" controls-position="right" style="width: 100%" @update:model-value="(v: any) => setDay(row.day, 'transfers', v)" />
              </template>
            </el-table-column>
            <el-table-column :label="bt('csVehicleOtHours')" width="110">
              <template #default="{ row }">
                <el-input-number :model-value="row.input.vehicleOvertimeHours ?? 0" :min="0" :max="24" size="small" :disabled="!editable || row.mode !== 'CAR' || row.input.transferOnly" controls-position="right" style="width: 100%" @update:model-value="(v: any) => setDay(row.day, 'vehicleOvertimeHours', v)" />
              </template>
            </el-table-column>
            <el-table-column :label="bt('csGuideOtHours')" width="110">
              <template #default="{ row }">
                <el-input-number :model-value="row.input.guideOvertimeHours ?? 0" :min="0" :max="24" size="small" :disabled="!editable || !inputs.withGuide" controls-position="right" style="width: 100%" @update:model-value="(v: any) => setDay(row.day, 'guideOvertimeHours', v)" />
              </template>
            </el-table-column>
            <el-table-column v-if="hasKmLimit" :label="bt('csExtraKm')" width="110">
              <template #default="{ row }">
                <el-input-number :model-value="row.input.extraKm ?? 0" :min="0" :max="2000" size="small" :disabled="!editable || row.mode !== 'CAR' || row.input.transferOnly" controls-position="right" style="width: 100%" @update:model-value="(v: any) => setDay(row.day, 'extraKm', v)" />
              </template>
            </el-table-column>
          </el-table>
        </el-collapse-item>
      </el-collapse>
      <el-alert v-if="publicSaving" type="success" :closable="false" show-icon class="cs-alert" :title="bt('csPublicSaving', { days: dayRangesText(publicSaving.days), pp: money(publicSaving.perPerson), total: money(publicSaving.total) })" />

      <!-- Lines -->
      <el-table :data="sortedLines" border size="small" class="data-table cs-lines" :row-class-name="rowClass">
        <el-table-column :label="bt('csCategory')" width="150">
          <template #default="{ row }">
            <el-tag size="small" :type="CATEGORY_TAG[row.category as CostCategory]" disable-transitions>{{ bt(`csCat${row.category}`) }}</el-tag>
            <el-tag v-if="row.level && inputs.levels.length > 1" size="small" effect="plain" class="cs-level-tag" disable-transitions>{{ hotelLevelLabel(row.level) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="bt('csItem')" min-width="250">
          <template #default="{ row }">
            <el-input v-if="row.manual && editable" v-model="row.label" size="small" />
            <span v-else class="bht-cell-main">{{ row.label }}</span>
            <span class="bht-cell-sub">{{ row.basis }}</span>
            <span v-if="row.warning" class="cs-warning"><el-icon><WarningFilled /></el-icon>{{ row.warning }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('csQuantity')" width="90" align="right">
          <template #default="{ row }">
            <el-input-number v-if="row.manual && editable" v-model="row.quantity" :min="0" :controls="false" size="small" style="width: 100%" />
            <span v-else>{{ row.quantity }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('csUnitRate')" width="100" align="right">
          <template #default="{ row }">
            <span :class="{ 'cs-struck': row.override != null }">{{ row.blocking ? '—' : money(row.unitRate) }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('csOverride')" width="110" align="right">
          <template #default="{ row }">
            <el-input-number
              :model-value="row.override ?? undefined"
              :min="0"
              :precision="2"
              :controls="false"
              size="small"
              :disabled="!editable || row.blocking"
              placeholder="-"
              style="width: 100%"
              @update:model-value="(v: number | undefined | null) => (row.override = v ?? undefined)"
            />
          </template>
        </el-table-column>
        <el-table-column :label="bt('csLineTotalUsd')" width="110" align="right">
          <template #default="{ row }">
            <strong>{{ row.blocking ? '—' : money(lineTotal(row as CostLine)) }}</strong>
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

      <!-- Price -->
      <div class="cs-price">
        <el-form label-position="top" :disabled="!editable" class="cs-price-inputs">
          <el-form-item :label="bt('csMargin')">
            <el-input-number v-model="inputs.marginPct" :min="0" :max="200" :precision="1" controls-position="right" />
          </el-form-item>
          <el-form-item :label="bt('csHolidaySurcharge')">
            <div class="cs-block">
              <div class="cs-inline">
                <el-switch v-model="inputs.holidaySurchargeOn" />
                <el-input-number v-model="inputs.holidaySurchargePct" :min="0" :max="200" :precision="1" :disabled="!inputs.holidaySurchargeOn" controls-position="right" style="width: 120px" />
              </div>
              <div class="bht-cell-sub cs-suggest">{{ bt('csHolidayShare', { holiday: holidayDayCount, days: props.days.length, pct: Math.round(holidayShare * 100) }) }}</div>
            </div>
          </el-form-item>
          <el-form-item :label="bt('csPaymentFee')">
            <el-input-number v-model="inputs.paymentFeePct" :min="0" :max="20" :precision="2" controls-position="right" />
          </el-form-item>
        </el-form>
        <el-table :data="priceRows" border size="small" class="data-table cs-price-table">
          <el-table-column :label="bt('csPriceRow')" min-width="150" prop="label" />
          <el-table-column v-for="(opt, i) in options" :key="opt.level" :label="hotelLevelLabel(opt.level)" align="right" min-width="130">
            <template #default="{ row }">
              <strong v-if="row.strong">{{ money(row.values[i]) }}</strong>
              <span v-else>{{ money(row.values[i]) }}</span>
            </template>
          </el-table-column>
        </el-table>
        <div v-if="editable" class="cs-use">
          <el-button v-for="opt in options" :key="opt.level" size="small" :disabled="!opt.total || quoteBlocked" @click="usePrice(opt.total)">
            {{ bt('csUsePriceOf', { level: hotelLevelLabel(opt.level) }) }}
          </el-button>
        </div>
      </div>

      <!-- Price by group size -->
      <div class="cs-section">
        <div class="cs-section-head">
          <strong>{{ bt('csGroupSizes') }}</strong>
          <el-select v-model="inputs.groupSizes" multiple filterable allow-create default-first-option size="small" style="width: 260px" :disabled="!editable" @change="normalizeSizes">
            <el-option v-for="n in [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20]" :key="n" :label="n" :value="n" />
          </el-select>
          <span class="bht-cell-sub">{{ bt('csGroupSizesHint') }}</span>
        </div>
        <el-table :data="sizeRows" border size="small" class="data-table">
          <el-table-column :label="bt('csGuests')" width="90" prop="size" />
          <el-table-column :label="bt('csVehicles')" min-width="160" prop="vehicles" />
          <el-table-column v-for="(level, i) in inputs.levels" :key="level" :label="bt('csPerGuestLevel', { level: hotelLevelLabel(level) })" align="right" min-width="140">
            <template #default="{ row }">{{ money(row.perPerson[i]) }}</template>
          </el-table-column>
        </el-table>
      </div>

      <!-- Includes / Not included / Notes -->
      <div class="cs-section">
        <div class="cs-section-head">
          <strong>{{ bt('csTexts') }}</strong>
          <el-button v-if="editable" link type="primary" icon="Refresh" @click="regenerateTexts">{{ bt('csGenerateTexts') }}</el-button>
          <el-button v-if="editable" link type="primary" icon="DocumentCopy" @click="copyTexts">{{ bt('csCopyTexts') }}</el-button>
          <el-button link type="primary" icon="Picture" @click="openOverview">{{ bt('csOverview') }}</el-button>
        </div>
        <div class="cs-texts">
          <el-form-item v-for="key in TEXT_KEYS" :key="key" :label="bt(`csText${key}`)" class="cs-text">
            <el-input
              :model-value="(texts[key] || []).join('\n')"
              type="textarea"
              :autosize="{ minRows: 4, maxRows: 12 }"
              :disabled="!editable"
              @update:model-value="(v: string) => (texts[key] = v.split('\n'))"
            />
          </el-form-item>
        </div>
      </div>
    </div>
    <template #footer>
      <span v-if="quotePrice != null" class="bht-cell-sub cs-current">{{ bt('csCurrentQuotePrice', { v: money(quotePrice) }) }}</span>
      <el-button v-if="editable" type="primary" :loading="saving" @click="save">{{ bt('csSave') }}</el-button>
      <el-button @click="visible = false">{{ bt('close') }}</el-button>
    </template>
    <resource-picker ref="pickerRef" />
    <overview-dialog ref="overviewRef" />
  </el-drawer>
</template>

<script setup lang="ts">
import { getCostSheet, getCostingSnapshot, getResourceCosts, saveCostSheet } from '@/api/boxhilltravel_manager/resource';
import {
  CATEGORY_ORDER,
  type CostingDay,
  buildCostLines,
  changesCity,
  costRowFor,
  dayPlace,
  defaultInputs,
  groupOf,
  dayRanges,
  dayTransport,
  holidayDays,
  lineTotal,
  publicTransportSaving,
  publicTransportWarnings,
  transportDays,
  linesForLevel,
  mergeLines,
  packageCoverage,
  priceOptions,
  pricesByGroupSize,
  snapshotRequestFor,
  suggestPrice,
  toUsd,
  vehiclePlan
} from '@/api/boxhilltravel_manager/resource/costing';
import { resourceMockOn } from '@/api/boxhilltravel_manager/resource/mock/resRequest';
import { generateTexts, overviewRows, routeText } from '@/api/boxhilltravel_manager/resource/quoteTexts';
import type { CostCategory, CostLine, CostSheetInputs, CostingSnapshot, QuoteTexts, ServiceVO } from '@/api/boxhilltravel_manager/resource/types';
import modal from '@/plugins/modal';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { useTailorMadeLabels } from '../../enquiry/useTailorMadeLabels';
import { HOTEL_ONLY_LEVELS } from '../config';
import OverviewDialog from './OverviewDialog.vue';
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
  /** Proposal title, for the one-page overview */
  title?: string;
}>();
const emit = defineEmits<{ 'use-price': [total: number]; 'use-texts': [texts: QuoteTexts] }>();

const { bt } = useBoxhillI18n();
const { hotelLevelLabel } = useTailorMadeLabels();
const t = (key: string, params?: Record<string, unknown>) => bt(key, params);
const mockOn = resourceMockOn();

const CATEGORY_TAG: Record<CostCategory, 'primary' | 'success' | 'warning' | 'info' | 'danger'> = {
  HOTEL: 'primary',
  PACKAGE: 'primary',
  TRANSFER: 'info',
  VEHICLE: 'info',
  GUIDE: 'warning',
  TRANSPORT: 'info',
  TICKET: 'danger',
  EXPERIENCE: 'success',
  MEAL: 'success',
  SERVICE: 'primary',
  OTHER: 'info'
};
const TEXT_KEYS = ['includes', 'excludes', 'notes'] as const;
const TRANSPORT_MODES = ['CAR', 'PUBLIC', 'NONE'] as const;

const visible = ref(false);
const loading = ref(false);
const saving = ref(false);
const snapshot = ref<CostingSnapshot>();
const lines = ref<CostLine[]>([]);
const inputs = ref<CostSheetInputs>(defaultInputs(2, []));
const texts = ref<QuoteTexts>({ includes: [], excludes: [], notes: [] });
const openPanels = ref<string[]>(['days']);
const pickerRef = ref<InstanceType<typeof ResourcePicker>>();
const overviewRef = ref<InstanceType<typeof OverviewDialog>>();
let manualSeq = 0;

const cards = computed(() => Object.values(snapshot.value?.rateCards || {}));
const cardNames = computed(() => cards.value.map(card => card.countryName || card.countryId).join(', '));
const placeName = (id?: string | number) => (id === undefined ? '-' : snapshot.value?.placeNames[String(id)] || String(id));
const cardOfPlace = (place?: string | number) => {
  const country = place === undefined ? undefined : snapshot.value?.cityCountry[String(place)] ?? place;
  return country === undefined ? undefined : snapshot.value?.rateCards[String(country)];
};
const firstCard = computed(() => cardOfPlace(props.days[0] ? dayPlace(props.days[0]) : undefined) || cards.value[0]);
const vehicleClasses = computed(() => firstCard.value?.vehicleClasses || []);
const accommodationRule = computed(() => firstCard.value?.rules.guideAccommodationRule || 'AWAY_FROM_HOME');
const anyRate = (pattern: RegExp) => cards.value.some(card => Object.values(card.rates).some(rates => Object.keys(rates).some(key => pattern.test(key))));
const hasDriverTip = computed(() => anyRate(/^DRIVER_TIP_/));
const hasLanguageSurcharge = computed(() => anyRate(/^GUIDE_OTHER_LANGUAGE_DAY$/));
const hasKmLimit = computed(() => cards.value.some(card => Number(card.rules.vehicleKmPerDay) > 0));
const tripCities = computed(() => {
  const seen = new Map<string, string | number>();
  props.days.forEach(day => {
    const id = dayPlace(day);
    if (id !== undefined && id !== null && !seen.has(String(id))) seen.set(String(id), id);
  });
  return [...seen.values()].map(id => ({ id, name: placeName(id) }));
});
const holidayList = computed(() => (snapshot.value ? holidayDays(props.days, snapshot.value) : []));
const holidayDayCount = computed(() => holidayList.value.length);
const coverage = computed(() => (snapshot.value ? packageCoverage(props.days, snapshot.value) : new Map()));
const money = (v?: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(Number(v || 0));
const rowClass = ({ row }: { row: CostLine }) => (row.warning ? 'cs-row-warning' : '');
const sortedLines = computed(() =>
  lines.value.toSorted((a, b) => CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || inputs.value.levels.indexOf(a.level || '') - inputs.value.levels.indexOf(b.level || ''))
);

/* ---------- per day ---------- */
const holidayName = (day: CostingDay) => {
  if (!holidayList.value.includes(day)) return '';
  const date = String(day.dayDate).slice(0, 10);
  return cardOfPlace(dayPlace(day))?.holidays.find(h => h.dateFrom <= date && date <= h.dateTo)?.name || bt('csHolidayCol');
};
const dayRows = computed(() =>
  props.days.map(day => ({
    mode: dayTransport(day, inputs.value),
    sameCityDays: props.days.filter(d => String(dayPlace(d)) === String(dayPlace(day))).length,
    warnings: dayTransport(day, inputs.value) === 'PUBLIC' ? publicTransportWarnings(day, cardOfPlace(dayPlace(day)), inputs.value.travellers).map(w => bt(w.key, w.params)) : [],
    paidByGuests: !!cardOfPlace(dayPlace(day))?.rules.publicTransportPaidByGuests,
    day,
    city: placeName(dayPlace(day)),
    from: placeName(day.fromDestinationId),
    change: changesCity(day),
    holiday: holidayName(day),
    covered: coverage.value.get(day.dayNumber)?.name,
    input: inputs.value.days?.[String(day.dayNumber)] || {}
  }))
);
const unconfirmedCityChanges = computed(() => dayRows.value.filter(row => row.change && row.input.bothCities === undefined).length);
const dayTotals = computed(() => {
  const all = Object.values(inputs.value.days || {});
  const sum = (key: 'vehicleOvertimeHours' | 'guideOvertimeHours' | 'extraKm' | 'transfers') => all.reduce((n, d) => n + (Number(d[key]) || 0), 0);
  return { transfer: all.filter(d => d.transferOnly).length, transfers: sum('transfers'), vehicle: sum('vehicleOvertimeHours'), guide: sum('guideOvertimeHours'), km: sum('extraKm'), holiday: holidayDayCount.value };
});
/** "Apply to all days in this city" */
const applyToCity = (day: CostingDay, mode: string) => {
  props.days.filter(d => String(dayPlace(d)) === String(dayPlace(day))).forEach(d => setDay(d, 'transport', mode));
};
const byMode = computed(() => transportDays(props.days, inputs.value));
const carDayCount = computed(() => byMode.value.CAR.length);
const dayRangesText = (numbers: number[]) => dayRanges(numbers);
/** Customer wording of the car category in the one-page overview */
const carDetail = () => {
  const parts: string[] = [];
  if (byMode.value.CAR.length) parts.push(bt('ovByCar', { days: dayRanges(byMode.value.CAR) }));
  if (byMode.value.PUBLIC.length) parts.push(bt('ovByPublic', { days: dayRanges(byMode.value.PUBLIC) }));
  if (byMode.value.NONE.length) parts.push(bt('ovOnFoot', { days: dayRanges(byMode.value.NONE) }));
  return byMode.value.PUBLIC.length || byMode.value.NONE.length ? parts.join(' · ') : bt('ovCar');
};
/** What the non-car days save per guest against a private car on the same days */
const publicSaving = computed(() => (snapshot.value ? publicTransportSaving(costingInput(), snapshot.value, inputs.value.levels[0], t) : undefined));
const setDay = (day: CostingDay, key: string, value: unknown) => {
  const id = String(day.dayNumber);
  inputs.value.days = { ...inputs.value.days, [id]: { ...inputs.value.days?.[id], [key]: value } };
};

/* ---------- levels ---------- */
const setLevels = (value: unknown) => {
  const chosen = (value as string[]).filter(level => level !== inputs.value.levels[0]);
  inputs.value.levels = [inputs.value.levels[0], ...HOTEL_ONLY_LEVELS.filter(level => chosen.includes(level))];
};
const hotelsFor = (level: string, cityId: string) =>
  (snapshot.value?.resources || []).filter(r => r.type === 'HOTEL' && r.record.hotelLevel === level && String(r.record.cityId) === cityId).map(r => r.record);
const setLevelHotel = (level: string, cityId: string, hotelId?: string | number) => {
  const current = { ...inputs.value.levelHotels };
  current[level] = { ...current[level] };
  if (hotelId) current[level][cityId] = hotelId;
  else delete current[level][cityId];
  inputs.value.levelHotels = current;
};

/** What the sheet chose (first day's group), shown under the vehicle switch */
const autoPlan = computed(() => {
  const place = props.days[0] ? dayPlace(props.days[0]) : undefined;
  const card = firstCard.value;
  if (!card) return '';
  const plan = vehiclePlan(card, groupOf(card, place), inputs.value.travellers, inputs.value.vehicleClass, inputs.value.vehicleCount);
  const text = plan.vehicles.map(v => `${v.count} × ${v.cls.label}`).join(' + ');
  const prefix = inputs.value.vehicleClass ? bt('csVehicleChosen', { text }) : bt('csVehicleAuto', { text, guests: inputs.value.travellers });
  if (!plan.note) return prefix;
  return plan.note.key === 'csSeveralVehicles' ? `${prefix} · ${bt('csAboveLargest')}` : `${prefix} · ${bt(plan.note.key, plan.note.params)}`;
});

/* ---------- price ---------- */
const priceOpts = computed(() => ({ holidayDays: holidayDayCount.value, serviceDays: props.days.length, sellPriceStep: firstCard.value?.rules.sellPriceStep }));
const cruisePlans = computed(() => props.days.flatMap(day => (day.activities || []).filter(a => a.resourceType === 'PACKAGE').map(a => ({ key: `${day.dayNumber}:${a.resourceId}`, title: a.title }))));
const updateCruisePlan = (key: string, field: 'direction' | 'nights', value: any) => {
  inputs.value.cruisePlans ||= {};
  inputs.value.cruisePlans[key] = { ...inputs.value.cruisePlans[key], [field]: value };
};
const quoteBlocked = computed(() => lines.value.some(line => line.blocking));
const options = computed(() => priceOptions(lines.value, inputs.value, priceOpts.value));
const holidayShare = computed(() => suggestPrice([], inputs.value, priceOpts.value).holidayShare);
const priceRows = computed(() => {
  const details = inputs.value.levels.map(level => suggestPrice(linesForLevel(lines.value, level, inputs.value.levels), inputs.value, priceOpts.value));
  const travellers = Math.max(1, inputs.value.travellers);
  return [
    { label: bt('csBase'), values: details.map(d => d.base) },
    { label: bt('csBasePerGuest'), values: details.map(d => d.base / travellers) },
    { label: bt('csMarginAmount'), values: details.map(d => d.margin) },
    { label: bt('csHolidayAmount'), values: details.map(d => d.holiday) },
    { label: bt('csFeeAmount'), values: details.map(d => d.paymentFee) },
    { label: bt('csPerGuest'), values: details.map(d => d.perPerson), strong: true },
    { label: bt('csForGroup', { n: travellers }), values: details.map(d => d.total), strong: true }
  ];
});
const costingInput = () => ({ days: props.days, tripHotelLevel: props.hotelLevel, inputs: inputs.value });
const sizeRows = computed(() => {
  if (!snapshot.value) return [];
  const place = props.days[0] ? dayPlace(props.days[0]) : undefined;
  return pricesByGroupSize(costingInput(), snapshot.value, lines.value, priceOpts.value, t).map(row => ({
    size: row.size,
    vehicles: carDayCount.value
      ? vehiclePlan(firstCard.value, groupOf(firstCard.value, place), row.size)
          .vehicles.map(v => `${v.count} × ${v.cls.label}`)
          .join(' + ')
      : '-',
    perPerson: row.options.map(o => o.perPerson)
  }));
});
const normalizeSizes = (value: Array<string | number>) => {
  inputs.value.groupSizes = [...new Set(value.map(Number).filter(n => Number.isFinite(n) && n > 0 && n < 100))].toSorted((a, b) => a - b);
};

/* ---------- build ---------- */
const rebuild = () => {
  if (!snapshot.value) return;
  const fresh = buildCostLines(costingInput(), snapshot.value, t);
  lines.value = mergeLines(fresh, lines.value);
};
watch(inputs, rebuild, { deep: true });

const takeSnapshot = async () => {
  snapshot.value = (await getCostingSnapshot(snapshotRequestFor(props.days))).data;
};

const regenerateTexts = () => {
  if (snapshot.value) texts.value = generateTexts(costingInput(), lines.value, snapshot.value, t);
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
      inputs.value = { ...defaultInputs(saved.inputs.travellers, cards.value), ...saved.inputs };
      rebuild();
      if (saved.texts) texts.value = saved.texts;
      else regenerateTexts();
    } else {
      await takeSnapshot();
      const travellers = Math.max(1, Number(props.adults || 0) + Number(props.children || 0));
      inputs.value = defaultInputs(travellers, firstCard.value ? [firstCard.value] : [], props.days, snapshot.value, props.hotelLevel);
      rebuild();
      regenerateTexts();
    }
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

const usePrice = (total: number) => {
  if (quoteBlocked.value) return;
  emit('use-price', total);
  modal.msgSuccess(bt('csPriceCopied', { v: money(total) }));
};

const cleanTexts = (): QuoteTexts => ({
  includes: texts.value.includes.map(s => s.trim()).filter(Boolean),
  excludes: texts.value.excludes.map(s => s.trim()).filter(Boolean),
  notes: texts.value.notes.map(s => s.trim()).filter(Boolean)
});
const copyTexts = () => {
  if (quoteBlocked.value) return;
  emit('use-texts', cleanTexts());
  modal.msgSuccess(bt('csTextsCopied'));
};

const openOverview = () => {
  if (!snapshot.value) return;
  const levels = inputs.value.levels;
  const input = costingInput();
  const generic = {
    TRANSFER: bt('ovTransfer'),
    CAR: carDetail(),
    GUIDE: inputs.value.otherLanguageGuide ? bt('ovGuideOther') : bt('ovGuide'),
    MEALS: bt('ovMeals'),
    OTHER: bt('ovOther')
  };
  const rows = overviewRows(lines.value, levels, options.value, input, snapshot.value, generic).map(row => ({ ...row, label: bt(`csGroup${row.group}`) }));
  const totals: Record<string, { perPerson: number; total: number }> = {};
  options.value.forEach(o => (totals[o.level] = { perPerson: o.perPerson, total: o.total }));
  const nights = Math.max(0, props.days.length - 1);
  overviewRef.value?.open({
    title: props.title || bt('csOverview'),
    route: routeText(input, snapshot.value),
    days: props.days.length,
    nights,
    guests: inputs.value.travellers,
    levels: levels.map(code => ({ code, label: hotelLevelLabel(code) })),
    rows,
    totals,
    texts: cleanTexts(),
    l: {
      daysNights: bt('ovDaysNights', { days: props.days.length, nights }),
      privateTour: bt('ovPrivateTour'),
      guests: bt('ovGuests', { n: inputs.value.travellers }),
      category: bt('ovCategory'),
      days: bt('ovDays'),
      details: bt('ovDetails'),
      perGuest: bt('ovPerGuest'),
      forGroup: bt('ovForGroup', { n: inputs.value.travellers }),
      includes: bt('csTextincludes'),
      excludes: bt('csTextexcludes'),
      notes: bt('csTextnotes')
    }
  });
};

const save = async () => {
  if (!props.versionId || !snapshot.value) return;
  saving.value = true;
  try {
    await saveCostSheet(props.versionId, { inputs: inputs.value, lines: lines.value, snapshot: snapshot.value, priceOptions: options.value, texts: cleanTexts() });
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

.cs-span-2 {
  grid-column: span 2;
}

.cs-span-3 {
  grid-column: span 3;
}

.cs-block {
  width: 100%;
}

.cs-inline {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.cs-plan {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 4px;
}

.cs-level-hotels {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin-top: 6px;
}

.cs-days {
  margin-bottom: 12px;
}

.cs-days-title {
  margin-right: 10px;
  font-weight: 500;
}

.cs-title-tag {
  margin-left: 10px;
}

.cs-apply-city {
  display: block;
  margin: 2px 0 0 !important;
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

.cs-level-tag {
  margin-left: 4px;
}

.cs-lines :deep(.cs-row-warning) {
  --el-table-tr-bg-color: var(--el-color-warning-light-9);
}

.cs-add {
  margin: 8px 0 16px;
}

.cs-price {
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

.cs-use {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}

.cs-suggest {
  margin-top: 4px;
}

.cs-section {
  margin-top: 16px;
}

.cs-section-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.cs-texts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 14px;
}

.cs-text {
  display: block;
}

.cs-current {
  margin-right: 12px;
}

@media (max-width: 900px) {
  .cs-inputs,
  .cs-price-inputs,
  .cs-texts {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
