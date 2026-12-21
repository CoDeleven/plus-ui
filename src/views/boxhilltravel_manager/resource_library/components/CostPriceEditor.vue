<!--
  Cost price rows of one library record. Only shown to staff with boxhilltravel_manager:resource:cost.
  Hotel: one row per room type and season. Sight: ticket price. Experience: per person or per group.
  Version 1 stores them only; quotes are not calculated from them.
-->
<template>
  <div class="rl-costs">
    <p class="bht-cell-sub rl-costs-hint">{{ bt('rlCostHint') }}</p>
    <el-table :data="rows" border size="small" class="data-table">
      <template #empty>
        <span class="bht-cell-sub">{{ bt('rlNoCosts') }}</span>
      </template>
      <el-table-column v-if="type === 'HOTEL'" :label="bt('rlRoomType')" min-width="150">
        <template #default="{ row }">
          <el-select v-model="row.roomTypeId" :disabled="disabled" :placeholder="bt('rlChooseRoomType')" size="small">
            <el-option v-for="room in savedRooms" :key="room.id" :label="room.name" :value="room.id as string | number" />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column :label="bt('rlSeason')" min-width="130">
        <template #default="{ row }">
          <el-input v-model="row.label" :disabled="disabled" size="small" :placeholder="bt('rlSeasonPlaceholder')" />
        </template>
      </el-table-column>
      <el-table-column :label="bt('rlDates')" min-width="230">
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
      <el-table-column :label="bt('rlUnit')" width="140">
        <template #default="{ row }">
          <el-select v-model="row.unit" :disabled="disabled" size="small">
            <el-option v-for="unit in units" :key="unit" :label="unitLabel(unit)" :value="unit" />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column :label="type === 'HOTEL' ? bt('rlCostRoom') : bt('rlCostAdult')" width="110">
        <template #default="{ row }">
          <el-input-number v-model="row.costAdult" :disabled="disabled" :min="0" :precision="2" :controls="false" size="small" style="width: 100%" />
        </template>
      </el-table-column>
      <el-table-column v-if="type !== 'HOTEL'" :label="bt('rlCostChild')" width="100">
        <template #default="{ row }">
          <el-input-number v-model="row.costChild" :disabled="disabled" :min="0" :precision="2" :controls="false" size="small" style="width: 100%" />
        </template>
      </el-table-column>
      <el-table-column :label="bt('currency')" width="90">
        <template #default="{ row }">
          <el-select v-model="row.currency" :disabled="disabled" size="small">
            <el-option v-for="code in COST_CURRENCIES" :key="code" :label="code" :value="code" />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column :label="bt('rlSupplier')" min-width="130">
        <template #default="{ row }">
          <el-input v-model="row.supplier" :disabled="disabled" size="small" />
        </template>
      </el-table-column>
      <el-table-column v-if="!disabled" width="50" align="center">
        <template #default="{ $index }">
          <el-button link type="danger" icon="Delete" :aria-label="bt('delete')" @click="rows.splice($index, 1)" />
        </template>
      </el-table-column>
    </el-table>
    <el-button v-if="!disabled" class="rl-costs-add" link type="primary" icon="Plus" :disabled="type === 'HOTEL' && !savedRooms.length" @click="addRow">
      {{ bt('rlAddCostRow') }}
    </el-button>
    <span v-if="!disabled && type === 'HOTEL' && !savedRooms.length" class="bht-cell-sub">{{ bt('rlSaveRoomsFirst') }}</span>
  </div>
</template>

<script setup lang="ts">
import type { CostUnit, HotelRoomType, ResourceCostVO, ResourceType } from '@/api/boxhilltravel_manager/resource/types';
import { COST_CURRENCIES } from '../config';
import { useResourceLabels } from '../useResourceLabels';

const props = defineProps<{ type: ResourceType; rooms?: HotelRoomType[]; disabled?: boolean }>();
const rows = defineModel<ResourceCostVO[]>({ default: () => [] });
const { bt, unitLabel } = useResourceLabels();

const units = computed<CostUnit[]>(() => (props.type === 'HOTEL' ? ['PER_ROOM_NIGHT'] : ['PER_PERSON', 'PER_GROUP']));
/** Cost rows point at saved room types (they need an id) */
const savedRooms = computed(() => (props.rooms || []).filter(room => room.id !== undefined && room.id !== null));

const setDates = (row: ResourceCostVO, value: [string, string] | null) => {
  row.dateFrom = value?.[0] || undefined;
  row.dateTo = value?.[1] || undefined;
};

const addRow = () => {
  rows.value.push({
    roomTypeId: props.type === 'HOTEL' ? savedRooms.value[0]?.id : undefined,
    label: '',
    unit: units.value[0],
    currency: 'CNY'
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
</style>
