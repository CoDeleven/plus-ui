<template>
  <el-dialog v-model="visible" :title="bt('crmReportTitle')" width="900px" append-to-body align-center data-testid="crm-report-dialog">
    <div class="crm-report-bar">
      <span>{{ bt('crmMonth') }}</span>
      <el-date-picker v-model="month" type="month" value-format="YYYY-MM" :clearable="false" style="width: 160px" data-testid="crm-report-month" @change="load" />
      <span class="bht-cell-sub">{{ bt('crmReportHint') }}</span>
    </div>

    <div v-loading="loading">
      <template v-if="report && report.totals.leads">
        <div class="crm-kpis">
          <div v-for="kpi in kpis" :key="kpi.label" class="crm-kpi">
            <span class="crm-kpi-label">{{ kpi.label }}</span>
            <span class="crm-kpi-value">{{ kpi.value }}</span>
          </div>
        </div>

        <h4>{{ bt('crmBySource') }}</h4>
        <el-table :data="report.bySource" border size="small" class="mb-4" data-testid="crm-report-source">
          <el-table-column :label="bt('crmSource')" min-width="220">
            <template #default="{ row }">{{ sourceLine(row.key) }}</template>
          </el-table-column>
          <el-table-column v-for="col in numberCols" :key="col.prop" :label="col.label" :prop="col.prop" align="right" width="88">
            <template #default="{ row }">{{ col.format(row as EnquiryReportLineVO) }}</template>
          </el-table-column>
        </el-table>

        <h4>{{ bt('crmByRep') }}</h4>
        <el-table :data="report.byRep" border size="small" data-testid="crm-report-rep">
          <el-table-column :label="bt('assignedTo')" min-width="140">
            <template #default="{ row }">{{ row.key || bt('crmNoRep') }}</template>
          </el-table-column>
          <el-table-column :label="bt('crmAvgFirstReply')" align="right" width="110">
            <template #default="{ row }">
              <span :class="{ 'is-slow': (row as EnquiryReportLineVO).avgFirstReplyHours! > 24 }">{{ durationText((row as EnquiryReportLineVO).avgFirstReplyHours) }}</span>
            </template>
          </el-table-column>
          <el-table-column v-for="col in numberCols" :key="col.prop" :label="col.label" :prop="col.prop" align="right" width="88">
            <template #default="{ row }">{{ col.format(row as EnquiryReportLineVO) }}</template>
          </el-table-column>
        </el-table>
      </template>
      <el-empty v-else-if="!loading" :description="bt('crmReportEmpty')" :image-size="80" />
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { getEnquiryReport } from '@/api/boxhilltravel_manager/enquiry';
import type { EnquiryReportLineVO, EnquiryReportVO } from '@/api/boxhilltravel_manager/enquiry/types';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { todayText } from '../tailorMade';
import { useTailorMadeLabels } from '../useTailorMadeLabels';
import { durationText, usd } from './crm';

const visible = defineModel<boolean>({ default: false });
const { bt } = useBoxhillI18n();
const { sourceLabel } = useTailorMadeLabels();

const month = ref(todayText().slice(0, 7));
const report = ref<EnquiryReportVO>();
const loading = ref(false);

const load = async () => {
  loading.value = true;
  try {
    report.value = (await getEnquiryReport(month.value)).data;
  } finally {
    loading.value = false;
  }
};
watch(visible, open => open && load());

const pct = (value: number) => `${Math.round(value * 100)}%`;
const numberCols = computed(() => [
  { prop: 'leads', label: bt('crmLeads'), format: (row: EnquiryReportLineVO) => String(row.leads) },
  { prop: 'quotes', label: bt('crmQuotes'), format: (row: EnquiryReportLineVO) => String(row.quotes) },
  { prop: 'won', label: bt('crmWon'), format: (row: EnquiryReportLineVO) => String(row.won) },
  { prop: 'lost', label: bt('crmLost'), format: (row: EnquiryReportLineVO) => String(row.lost) },
  { prop: 'conversion', label: bt('crmConversion'), format: (row: EnquiryReportLineVO) => pct(row.conversion) },
  { prop: 'revenueUsd', label: bt('crmRevenue'), format: (row: EnquiryReportLineVO) => (row.revenueUsd ? usd(row.revenueUsd).replace('USD ', '') : '-') }
]);

const kpis = computed(() => {
  const t = report.value?.totals;
  if (!t) return [];
  return [
    { label: bt('crmLeads'), value: t.leads },
    { label: bt('crmQuotes'), value: t.quotes },
    { label: bt('crmWon'), value: `${t.won} (${pct(t.conversion)})` },
    { label: bt('crmLost'), value: t.lost },
    { label: bt('crmRevenue'), value: usd(t.revenueUsd) }
  ];
});

/** "META_AD|Beijing & Shanghai" -> "Meta ad · Beijing & Shanghai" */
const sourceLine = (key: string) => {
  const [code, campaign] = key.split('|');
  return campaign ? `${sourceLabel(code)} · ${campaign}` : sourceLabel(code);
};
</script>

<style scoped>
.crm-report-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.is-slow {
  color: var(--el-color-danger);
}

.crm-kpis {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}

.crm-kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.crm-kpi-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.crm-kpi-value {
  font-size: 20px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

h4 {
  margin: 0 0 8px;
}
</style>
