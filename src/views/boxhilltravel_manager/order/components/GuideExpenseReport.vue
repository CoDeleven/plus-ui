<!-- Guide expense report: actual spend after the trip next to the cost sheet, line by line, and the actual margin (cost permission) -->
<template>
  <el-dialog :model-value="visible" :title="bt('sdExpenses')" width="980px" append-to-body @update:model-value="emit('update:visible', $event)">
    <div v-loading="loading">
      <p class="bht-cell-sub">{{ bt('geHint') }}</p>
      <div class="ge-summary">
        <div><span class="bht-cell-sub">{{ bt('geSelling') }}</span><strong>{{ usd(snapshot.sellingTotal) }}</strong></div>
        <div><span class="bht-cell-sub">{{ bt('gePlanned') }}</span><strong>{{ usd(sum.planned) }}</strong></div>
        <div><span class="bht-cell-sub">{{ bt('geActual') }}</span><strong :class="sum.difference > 0 ? 'ge-over' : 'ge-under'">{{ usd(sum.actual) }}</strong></div>
        <div><span class="bht-cell-sub">{{ bt('gePlannedMargin') }}</span><strong>{{ usd(sum.plannedMargin) }} ({{ sum.plannedMarginPct }}%)</strong></div>
        <div><span class="bht-cell-sub">{{ bt('geActualMargin') }}</span><strong :class="sum.actualMargin < sum.plannedMargin ? 'ge-over' : 'ge-under'">{{ usd(sum.actualMargin) }} ({{ sum.actualMarginPct }}%)</strong></div>
      </div>
      <el-form-item :label="bt('geGuide')" class="ge-guide"><el-input v-model="guideName" style="width: 260px" /></el-form-item>
      <el-table :data="lines" size="small" border max-height="380" class="data-table">
        <el-table-column :label="bt('geLine')" min-width="260">
          <template #default="{ row }">
            {{ row.label }} <span class="bht-cell-sub">· {{ bt(`csCat${row.category}`) }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('gePlanned')" width="110" align="right">
          <template #default="{ row }">{{ usd(row.planned) }}</template>
        </el-table-column>
        <el-table-column :label="bt('geActual')" width="140">
          <template #default="{ row }">
            <el-input-number v-model="row.actual" size="small" :min="0" :precision="2" :controls="false" :placeholder="String(row.planned)" style="width: 100%" />
          </template>
        </el-table-column>
        <el-table-column :label="bt('geDifference')" width="100" align="right">
          <template #default="{ row }">
            <span v-if="row.actual !== undefined && row.actual !== null" :class="row.actual > row.planned ? 'ge-over' : 'ge-under'">{{ usd(row.actual - row.planned) }}</span>
            <span v-else class="bht-cell-sub">-</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('geNote')" min-width="160">
          <template #default="{ row }"><el-input v-model="row.note" size="small" /></template>
        </el-table-column>
      </el-table>
      <div class="ge-extras">
        <strong>{{ bt('geExtras') }}</strong>
        <div v-for="(e, i) in extras" :key="i" class="ge-extra">
          <el-input v-model="e.label" size="small" :placeholder="bt('geExtraLabel')" />
          <el-input-number v-model="e.actual" size="small" :min="0" :precision="2" :controls="false" style="width: 120px" />
          <el-input v-model="e.note" size="small" :placeholder="bt('geNote')" />
          <el-button link type="danger" icon="Delete" @click="extras.splice(i, 1)" />
        </div>
        <el-button link type="primary" icon="Plus" @click="extras.push({ label: '', actual: 0 })">{{ bt('cfAdd') }}</el-button>
      </div>
      <div class="bht-cell-sub">{{ bt('geEntered', { n: sum.entered, total: lines.length }) }}<template v-if="savedAt"> · {{ bt('geSavedAt', { at: savedAt }) }}</template></div>
    </div>
    <template #footer>
      <el-button @click="emit('update:visible', false)">{{ bt('cancel') }}</el-button>
      <el-button type="primary" :loading="saving" @click="save">{{ bt('tdSave') }}</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import type { OrderCostSnapshotVO } from '@/api/boxhilltravel_manager/order_ops/types';
import { getGuideExpenses, saveGuideExpenses } from '@/api/boxhilltravel_manager/supplier_docs';
import { expenseLines, expenseSummary } from '@/api/boxhilltravel_manager/supplier_docs/expenses';
import type { ExpenseLineVO, GuideExpenseReportVO } from '@/api/boxhilltravel_manager/supplier_docs/types';
import modal from '@/plugins/modal';
import { useBoxhillI18n } from '../../useBoxhillI18n';

const props = defineProps<{ visible: boolean; orderId: string | number; snapshot: OrderCostSnapshotVO }>();
const emit = defineEmits<{ 'update:visible': [v: boolean] }>();
const { bt } = useBoxhillI18n();

const loading = ref(false);
const saving = ref(false);
const lines = ref<ExpenseLineVO[]>([]);
const extras = ref<GuideExpenseReportVO['extras']>([]);
const guideName = ref('');
const savedAt = ref('');
const usd = (v: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(v || 0));
const sum = computed(() => expenseSummary(lines.value, extras.value, Number(props.snapshot.sellingTotal || 0)));

watch(
  () => props.visible,
  async open => {
    if (!open) return;
    loading.value = true;
    try {
      const saved = (await getGuideExpenses(props.orderId)).data;
      lines.value = expenseLines(props.snapshot, saved);
      extras.value = saved?.extras ? JSON.parse(JSON.stringify(saved.extras)) : [];
      guideName.value = saved?.guideName || '';
      savedAt.value = saved?.updateTime || '';
    } finally {
      loading.value = false;
    }
  }
);

const save = async () => {
  saving.value = true;
  try {
    const res = await saveGuideExpenses(props.orderId, { orderId: props.orderId, lines: lines.value, extras: extras.value.filter(e => e.label), guideName: guideName.value });
    savedAt.value = res.data?.updateTime || '';
    modal.msgSuccess(bt('geSaved'));
  } finally {
    saving.value = false;
  }
};
</script>

<style scoped>
.ge-summary {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 10px;
}

.ge-summary div {
  display: flex;
  flex-direction: column;
  padding: 6px 10px;
  border-radius: 6px;
  background: var(--el-fill-color-lighter);
}

.ge-summary strong {
  font-size: 16px;
}

.ge-over {
  color: var(--el-color-danger);
}

.ge-under {
  color: var(--el-color-success);
}

.ge-guide {
  margin-bottom: 8px;
}

.ge-extras {
  margin: 10px 0 6px;
}

.ge-extra {
  display: grid;
  grid-template-columns: 1fr 120px 1fr 30px;
  gap: 6px;
  margin: 6px 0;
}
</style>
