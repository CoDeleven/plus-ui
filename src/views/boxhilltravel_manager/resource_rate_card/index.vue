<!--
  Rate cards: one per country. City groups (A/B ...) and the cities in them, default unit rates per
  group (USD), exchange rates and rounding steps, vehicle classes and holiday periods. The cost sheet
  of a quote prices every night and day with the card of the country it is in.
  Visible with boxhilltravel_manager:resource:cost; changes need boxhilltravel_manager:rate_card:edit.
-->
<template>
  <div class="p-2 page-shell resource-library-page">
    <el-alert v-if="mockOn" type="warning" :closable="false" show-icon class="rl-mock-banner" :title="bt('rcMockBanner')" />
    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ bt('rcTitle') }}</h3>
            <span class="bht-cell-sub">{{ bt('rcHint') }}</span>
          </div>
          <div class="toolbar-actions">
            <el-button v-if="canEdit" type="primary" plain icon="Plus" @click="open()">{{ bt('rcAdd') }}</el-button>
            <right-toolbar :search="false" @query-table="getList" />
          </div>
        </div>
      </template>
      <el-alert v-if="!canSee" type="info" :closable="false" show-icon :title="bt('rcNoPermission')" />
      <el-table v-else v-loading="loading" border class="data-table" :data="cards">
        <template #empty>
          <bht-empty :text="bt('rcEmpty')" />
        </template>
        <el-table-column :label="bt('rcCountry')" min-width="140">
          <template #default="{ row }">
            <a class="bht-cell-main" @click.prevent="open(row as RateCardVO)">{{ row.countryName || row.countryId }}</a>
            <span class="bht-cell-sub">{{ row.currency }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('rcExchange')" min-width="150">
          <template #default="{ row }">
            <span v-for="(rate, code) in row.exchangeRates" :key="code" class="bht-cell-main">1 USD = {{ rate }} {{ code }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('rcCityGroups')" min-width="260">
          <template #default="{ row }">
            <div v-for="group in row.cityGroups" :key="group.code" class="rc-group-line">
              <el-tag size="small" disable-transitions>{{ group.code }}</el-tag>
              <span class="bht-cell-sub">{{ [(group.cityNames || group.cityIds).join(bt('rlListSeparator')), group.isDefault ? bt('rcPlusUnlisted') : ''].filter(Boolean).join(' + ') }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('rcHolidays')" min-width="160">
          <template #default="{ row }">
            <span class="bht-cell-sub">{{ (row.holidays || []).map((h: HolidayPeriod) => h.name).join(bt('rlListSeparator')) || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('status')" align="center" width="90">
          <template #default="{ row }">
            <el-tag size="small" :type="row.status === 1 ? 'success' : 'info'" disable-transitions>{{ row.status === 1 ? bt('rlActive') : bt('rlInactive') }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="bt('rlUpdated')" width="150">
          <template #default="{ row }">
            <span class="bht-cell-main">{{ row.updateTime ? row.updateTime.slice(0, 10) : '-' }}</span>
            <span v-if="row.updateByName" class="bht-cell-sub">{{ row.updateByName }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('actions')" align="center" fixed="right" width="100">
          <template #default="{ row }">
            <el-button link type="primary" @click="open(row as RateCardVO)">{{ canEdit ? bt('edit') : bt('details') }}</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
    <rate-card-dialog ref="dialogRef" @saved="getList" />
  </div>
</template>

<script setup name="ResourceRateCard" lang="ts">
import { listRateCards } from '@/api/boxhilltravel_manager/resource';
import { resourceMockOn } from '@/api/boxhilltravel_manager/resource/mock/resRequest';
import type { HolidayPeriod, RateCardVO } from '@/api/boxhilltravel_manager/resource/types';
import { useLoading } from '@/hooks/async/useLoading';
import { checkPermi } from '@/utils/permission';
import { COST_PERMISSION, RATE_CARD_EDIT_PERMISSION } from '../resource_library/config';
import { useBoxhillI18n } from '../useBoxhillI18n';
import RateCardDialog from './RateCardDialog.vue';

const { bt } = useBoxhillI18n();
const mockOn = resourceMockOn();
const canSee = checkPermi([COST_PERMISSION]);
const canEdit = canSee && checkPermi([RATE_CARD_EDIT_PERMISSION]);
const { loading, withLoading } = useLoading(false);
const cards = ref<RateCardVO[]>([]);
const dialogRef = ref<InstanceType<typeof RateCardDialog>>();

const getList = async () => {
  if (!canSee) return;
  await withLoading(async () => {
    cards.value = (await listRateCards()).data || [];
  });
};
const open = (row?: RateCardVO) => dialogRef.value?.open(row?.id, canEdit);

onMounted(getList);
</script>

<style scoped>
.rl-mock-banner {
  margin-bottom: 10px;
}

.table-heading {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}

.rc-group-line {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 2px 0;
}
</style>
