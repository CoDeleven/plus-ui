<!--
  Order detail, staff with boxhilltravel_manager:resource:cost only: the cost sheet frozen with the
  accepted tailor-made version and hotel level (cost, selling price, expected margin), and the
  "to book" list built from it (status, supplier, reference, note per item; printable).
  Hidden when the order did not come from a costed quote.
-->
<template>
  <div v-if="snapshot" v-loading="loading" class="ocb">
    <el-tabs v-model="tab">
      <el-tab-pane :label="bt('ocCostTab')" name="cost">
        <div class="ocb-head">
          <span class="bht-cell-sub">{{ bt('ocFrom', { no: snapshot.proposalNo, v: snapshot.versionNo, level: hotelLevelLabel(snapshot.acceptedLevel), date: snapshot.takenAt.slice(0, 10) }) }}</span>
          <el-tag size="small" type="info" disable-transitions>{{ bt('ocStaffOnly') }}</el-tag>
        </div>
        <div class="ocb-kpis">
          <div class="ocb-kpi">
            <span class="bht-cell-sub">{{ bt('ocCost') }}</span>
            <strong>{{ money(summary.cost) }}</strong>
          </div>
          <div class="ocb-kpi">
            <span class="bht-cell-sub">{{ bt('ocSelling') }}</span>
            <strong>{{ money(summary.selling) }}</strong>
          </div>
          <div class="ocb-kpi">
            <span class="bht-cell-sub">{{ bt('ocFee', { pct: summary.feePct }) }}</span>
            <strong>{{ money(summary.fee) }}</strong>
          </div>
          <div class="ocb-kpi ocb-kpi--margin">
            <span class="bht-cell-sub">{{ bt('ocMargin') }}</span>
            <strong>{{ money(summary.margin) }}</strong>
            <span class="bht-cell-sub">{{ summary.marginPct }}%</span>
          </div>
        </div>
        <el-table :data="groupRows" border size="small" class="data-table">
          <el-table-column :label="bt('ocGroup')" min-width="200">
            <template #default="{ row }">
              <span class="bht-cell-main">{{ row.label }}</span>
              <span class="bht-cell-sub">{{ row.items }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="bt('ocGroupCost')" width="140" align="right">
            <template #default="{ row }">{{ money(row.cost) }}</template>
          </el-table-column>
          <el-table-column :label="bt('ocGroupSelling')" width="160" align="right">
            <template #default="{ row }">{{ money(row.selling) }}</template>
          </el-table-column>
        </el-table>
      </el-tab-pane>

      <el-tab-pane name="book">
        <template #label>
          {{ bt('ocBookTab') }}
          <el-tag size="small" :type="progress.toBook ? 'warning' : 'success'" class="ocb-tab-tag" disable-transitions>{{ progress.confirmed }}/{{ progress.total }}</el-tag>
        </template>
        <div class="ocb-head">
          <span class="bht-cell-sub">{{ bt('ocBookProgress', progress) }}</span>
          <span>
            <el-button size="small" icon="Printer" @click="printList">{{ bt('ocPrint') }}</el-button>
            <el-button v-if="canEdit" size="small" type="primary" :loading="saving" @click="saveList">{{ bt('ocSaveList') }}</el-button>
          </span>
        </div>
        <el-table :data="items" border size="small" class="data-table" :row-class-name="rowClass">
          <el-table-column :label="bt('ocDay')" width="120">
            <template #default="{ row }">
              <span class="bht-cell-main">{{ row.dayNumber ? dayText(row as BookingItemVO) : bt('ocAnyDay') }}</span>
              <span class="bht-cell-sub">{{ row.dayDate || '' }} {{ row.cityName || '' }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="bt('ocWhat')" min-width="220">
            <template #default="{ row }">
              <el-tag size="small" effect="plain" disable-transitions>{{ bt(`ocType${row.type}`) }}</el-tag>
              <span class="bht-cell-main">{{ row.title }}</span>
              <span class="bht-cell-sub">{{ row.detail }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="bt('status')" width="150">
            <template #default="{ row }">
              <el-select v-if="canEdit" v-model="row.status" size="small">
                <el-option v-for="s in STATUSES" :key="s" :label="bt(`ocStatus${s}`)" :value="s" />
              </el-select>
              <el-tag v-else size="small" :type="STATUS_TAG[row.status as BookingStatus]" disable-transitions>{{ bt(`ocStatus${row.status}`) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="bt('ocSupplierRef')" min-width="170">
            <template #default="{ row }">
              <el-input v-model="row.supplier" size="small" :disabled="!canEdit" :placeholder="bt('rlSupplier')" />
              <el-input v-model="row.reference" size="small" :disabled="!canEdit" :placeholder="bt('ocReference')" class="ocb-ref" />
            </template>
          </el-table-column>
          <el-table-column :label="bt('ocNote')" min-width="180">
            <template #default="{ row }">
              <el-input v-model="row.note" type="textarea" :autosize="{ minRows: 1, maxRows: 3 }" size="small" :disabled="!canEdit" />
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { getOrderCostSnapshot, listBookingItems, saveBookingItems } from '@/api/boxhilltravel_manager/order_ops';
import { bookingProgress, buildBookingItems, mergeBookingItems } from '@/api/boxhilltravel_manager/order_ops/bookingItems';
import type { BookingItemVO, BookingStatus, OrderCostSnapshotVO } from '@/api/boxhilltravel_manager/order_ops/types';
import { GROUP_ORDER, GROUP_OF, lineTotal, linesForLevel } from '@/api/boxhilltravel_manager/resource/costing';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import { useTailorMadeLabels } from '../../enquiry/useTailorMadeLabels';
import { useBoxhillI18n } from '../../useBoxhillI18n';

const props = defineProps<{ orderId: string | number; orderNo?: string }>();
const emit = defineEmits<{ saved: [] }>();
const { bt } = useBoxhillI18n();
const { hotelLevelLabel } = useTailorMadeLabels();
const t = (key: string, params?: Record<string, unknown>) => bt(key, params);

const STATUSES: BookingStatus[] = ['TO_BOOK', 'REQUESTED', 'CONFIRMED'];
const STATUS_TAG: Record<BookingStatus, 'warning' | 'primary' | 'success'> = { TO_BOOK: 'warning', REQUESTED: 'primary', CONFIRMED: 'success' };
const canEdit = checkPermi(['boxhilltravel_manager:order:edit']);

const tab = ref('cost');
const loading = ref(false);
const saving = ref(false);
const snapshot = ref<OrderCostSnapshotVO | null>(null);
const items = ref<BookingItemVO[]>([]);

const money = (v?: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(Number(v || 0));
const progress = computed(() => bookingProgress(items.value));
const rowClass = ({ row }: { row: BookingItemVO }) => `ocb-row--${row.status.toLowerCase()}`;
const dayText = (item: BookingItemVO) => (item.toDayNumber && item.toDayNumber !== item.dayNumber ? bt('ocDays', { from: item.dayNumber, to: item.toDayNumber }) : bt('teDayN', { n: item.dayNumber }));

/** Lines of the accepted level, and the price figures */
const levelLines = computed(() => (snapshot.value ? linesForLevel(snapshot.value.sheet.lines, snapshot.value.acceptedLevel, snapshot.value.sheet.inputs.levels || []) : []));
const summary = computed(() => {
  const cost = levelLines.value.reduce((n, line) => n + lineTotal(line), 0);
  const selling = Number(snapshot.value?.sellingTotal || 0);
  const feePct = Number(snapshot.value?.sheet.inputs.paymentFeePct || 0);
  const fee = Math.round(selling * feePct) / 100;
  const margin = Math.round((selling - cost - fee) * 100) / 100;
  return { cost, selling, feePct, fee, margin, marginPct: selling ? Math.round((margin / selling) * 1000) / 10 : 0 };
});
const groupRows = computed(() => {
  const option = snapshot.value?.sheet.priceOptions?.find(o => o.level === snapshot.value?.acceptedLevel);
  return GROUP_ORDER.map(group => {
    const lines = levelLines.value.filter(line => GROUP_OF[line.category] === group);
    return {
      label: bt(`csGroup${group}`),
      items: [...new Set(lines.map(line => line.label))].slice(0, 4).join(' · '),
      cost: lines.reduce((n, line) => n + lineTotal(line), 0),
      selling: option?.groups.find(g => g.group === group)?.total || 0
    };
  }).filter(row => row.cost > 0 || row.selling > 0);
});

const load = async () => {
  if (!checkPermi(['boxhilltravel_manager:resource:cost'])) return;
  loading.value = true;
  try {
    snapshot.value = (await getOrderCostSnapshot(props.orderId)).data;
    if (!snapshot.value) return;
    const saved = (await listBookingItems(props.orderId)).data || [];
    items.value = mergeBookingItems(buildBookingItems(snapshot.value.days, snapshot.value.sheet, snapshot.value.acceptedLevel, t), saved);
  } finally {
    loading.value = false;
  }
};
watch(() => props.orderId, load, { immediate: true });

const saveList = async () => {
  saving.value = true;
  try {
    await saveBookingItems(props.orderId, items.value);
    modal.msgSuccess(bt('ocSaved'));
    emit('saved');
  } finally {
    saving.value = false;
  }
};

const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** Printable list (no prices) */
const printList = () => {
  const rows = items.value
    .map(
      item =>
        `<tr><td>${esc(item.dayNumber ? dayText(item) : bt('ocAnyDay'))}<br/><small>${esc(item.dayDate || '')} ${esc(item.cityName || '')}</small></td><td><b>${esc(bt(`ocType${item.type}`))}</b> ${esc(item.title)}<br/><small>${esc(item.detail)}</small></td><td>${esc(bt(`ocStatus${item.status}`))}</td><td>${esc(item.supplier || '')}<br/><small>${esc(item.reference || '')}</small></td><td>${esc(item.note || '')}</td></tr>`
    )
    .join('');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${esc(bt('ocBookTab'))} ${esc(props.orderNo || '')}</title><style>body{font-family:-apple-system,'PingFang SC','Microsoft YaHei',Arial,sans-serif;font-size:12px;margin:16px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:6px;text-align:left;vertical-align:top}th{background:#eef4fb}small{color:#666}</style></head><body><h3>${esc(bt('ocBookTab'))} · ${esc(props.orderNo || '')}</h3><p>${esc(bt('ocBookProgress', progress.value))}</p><table><thead><tr><th>${esc(bt('ocDay'))}</th><th>${esc(bt('ocWhat'))}</th><th>${esc(bt('status'))}</th><th>${esc(bt('ocSupplierRef'))}</th><th>${esc(bt('ocNote'))}</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
};

defineExpose({ reload: load });
</script>

<style scoped>
.ocb {
  margin-top: 12px;
}

.ocb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.ocb-kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 10px;
}

.ocb-kpi {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.ocb-kpi strong {
  font-size: 18px;
}

.ocb-kpi--margin strong {
  color: var(--el-color-success);
}

.ocb-tab-tag {
  margin-left: 4px;
}

.ocb-ref {
  margin-top: 4px;
}

.data-table :deep(.ocb-row--confirmed) {
  --el-table-tr-bg-color: var(--el-color-success-light-9);
}
</style>
