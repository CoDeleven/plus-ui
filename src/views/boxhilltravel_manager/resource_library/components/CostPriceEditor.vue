<!--
  Cost price rows of one library record. Only shown to staff with boxhilltravel_manager:resource:cost.
  Each row has a kind (room, ticket, day, overtime, ...: COST_KINDS in config.ts), a unit, a season,
  the price and its currency (USD by default; other currencies are converted with the country's rate
  card), and where the price comes from and when it was checked. The cost sheet of a quote uses them.
-->
<template>
  <div class="rl-costs">
    <p class="bht-cell-sub rl-costs-hint">{{ bt('rlCostHint') }}</p>
    <el-table :data="rows" border size="small" class="data-table">
      <template #empty>
        <span class="bht-cell-sub">{{ bt('rlNoCosts') }}</span>
      </template>
      <el-table-column v-if="kinds.length > 1" :label="bt('rlCostKind')" width="130">
        <template #default="{ row }">
          <el-select v-model="row.kind" :disabled="disabled" size="small" @change="(k: CostKind) => (row.unit = unitsOf(k)[0])">
            <el-option v-for="k in kinds" :key="k.kind" :label="bt(`rlKind${k.kind}`)" :value="k.kind" />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column v-if="type === 'HOTEL'" :label="bt('rlRoomType')" min-width="140">
        <template #default="{ row }">
          <el-select v-model="row.roomTypeId" :disabled="disabled" :placeholder="bt('rlChooseRoomType')" size="small">
            <el-option v-for="room in savedRooms" :key="room.id" :label="room.name" :value="room.id as string | number" />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column :label="bt('rlSeason')" min-width="120">
        <template #default="{ row }">
          <el-input v-model="row.label" :disabled="disabled" size="small" :placeholder="bt('rlSeasonPlaceholder')" />
        </template>
      </el-table-column>
      <el-table-column :label="bt('rlDates')" min-width="210">
        <template #default="{ row }">
          <el-date-picker
            :model-value="row.dateFrom && row.dateTo ? [row.dateFrom, row.dateTo] : undefined"
            type="daterange"
            value-format="YYYY-MM-DD"
            size="small"
            :disabled="disabled"
            :start-placeholder="bt('rlAllYear')"
            :end-placeholder="bt('rlAllYear')"
            style="width: 100%"
            @update:model-value="(v: [string, string] | null) => setDates(row as ResourceCostVO, v)"
          />
        </template>
      </el-table-column>
      <el-table-column :label="bt('rlUnit')" width="130">
        <template #default="{ row }">
          <el-select v-model="row.unit" :disabled="disabled || unitsOf(row.kind).length < 2" size="small">
            <el-option v-for="unit in unitsOf(row.kind)" :key="unit" :label="unitLabel(unit)" :value="unit" />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column :label="adultLabel" width="100">
        <template #default="{ row }">
          <el-input-number v-model="row.costAdult" :disabled="disabled" :min="0" :precision="2" :controls="false" size="small" style="width: 100%" />
        </template>
      </el-table-column>
      <el-table-column v-if="type === 'PACKAGE'" label="单人总价 / Single total" width="150"><template #default="{ row }"><el-input-number v-model="row.singleCost" :disabled="disabled" :min="0" :controls="false" style="width:100%" /></template></el-table-column>
      <el-table-column v-if="hasChildPrice" :label="bt('rlCostChild')" width="90">
        <template #default="{ row }">
          <el-input-number v-model="row.costChild" :disabled="disabled" :min="0" :precision="2" :controls="false" size="small" style="width: 100%" />
        </template>
      </el-table-column>
      <el-table-column :label="bt('currency')" width="84">
        <template #default="{ row }">
          <el-select v-model="row.currency" :disabled="disabled" size="small">
            <el-option v-for="code in COST_CURRENCIES" :key="code" :label="code" :value="code" />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column :label="bt('rlSourceChecked')" min-width="190">
        <template #default="{ row }">
          <div class="rl-source">
            <el-input v-model="row.source" :disabled="disabled" size="small" :placeholder="bt('rlSourcePlaceholder')" />
            <el-date-picker v-model="row.checkedOn" type="date" value-format="YYYY-MM-DD" size="small" :disabled="disabled" :placeholder="bt('rlCheckedOn')" style="width: 100%" />
          </div>
        </template>
      </el-table-column>
      <el-table-column :label="bt('rlSupplier')" min-width="110">
        <template #default="{ row }">
          <el-input v-model="row.supplier" :disabled="disabled" size="small" />
        </template>
      </el-table-column>
      <el-table-column v-if="!disabled" width="44" align="center">
        <template #default="{ $index }">
          <el-button link type="danger" icon="Delete" :aria-label="bt('delete')" @click="rows.splice($index, 1)" />
        </template>
      </el-table-column>
    </el-table>
    <el-button v-if="!disabled" class="rl-costs-add" link type="primary" icon="Plus" :disabled="type === 'HOTEL' && !savedRooms.length" @click="addRow">
      {{ bt('rlAddCostRow') }}
    </el-button>
    <span v-if="!disabled && type === 'HOTEL' && !savedRooms.length" class="bht-cell-sub">{{ bt('rlSaveRoomsFirst') }}</span>
    <p v-if="type === 'SIGHT'" class="bht-cell-sub rl-costs-rule">{{ bt('rlTicketRule') }}</p>
    <p v-if="type === 'TRANSPORT'" class="bht-cell-sub rl-costs-rule">{{ bt('rlFareRule') }}</p>
  </div>
</template>

<script setup lang="ts">
import type { CostKind, CostUnit, HotelRoomType, ResourceCostVO, ResourceType } from '@/api/boxhilltravel_manager/resource/types';
import { COST_CURRENCIES, COST_KINDS, DEFAULT_COST_CURRENCY } from '../config';
import { useResourceLabels } from '../useResourceLabels';

const props = defineProps<{ type: ResourceType; rooms?: HotelRoomType[]; disabled?: boolean }>();
const rows = defineModel<ResourceCostVO[]>({ default: () => [] });
const { bt, unitLabel } = useResourceLabels();

const kinds = computed(() => COST_KINDS[props.type]);
const unitsOf = (kind?: CostKind): CostUnit[] => kinds.value.find(k => k.kind === kind)?.units || kinds.value[0].units;
/** Cost rows point at saved room types (they need an id) */
const savedRooms = computed(() => (props.rooms || []).filter(room => room.id !== undefined && room.id !== null));
const hasChildPrice = computed(() => ['SIGHT', 'EXPERIENCE', 'RESTAURANT', 'TRANSPORT', 'SERVICE'].includes(props.type));
const adultLabel = computed(() => {
  if (props.type === 'HOTEL') return bt('rlCostRoom');
  if (props.type === 'SIGHT') return bt('rlCostTicketAdult');
  return hasChildPrice.value ? bt('rlCostAdult') : bt('rlCost');
});

const setDates = (row: ResourceCostVO, value: [string, string] | null) => {
  row.dateFrom = value?.[0] || undefined;
  row.dateTo = value?.[1] || undefined;
};

const addRow = () => {
  const first = kinds.value[0];
  rows.value.push({
    kind: first.kind,
    roomTypeId: props.type === 'HOTEL' ? savedRooms.value[0]?.id : undefined,
    label: '',
    unit: first.units[0],
    currency: DEFAULT_COST_CURRENCY
  });
};
</script>

<style scoped>
.rl-costs-hint {
  margin: 0 0 8px;
}

.rl-costs-add {
  margin-top: 8px;
  margin-right: 8px;
}

.rl-costs-rule {
  margin: 8px 0 0;
}

.rl-source {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
</style>
