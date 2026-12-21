<!--
  Arrivals and departures (under Orders): who arrives or leaves when, flight / train, airport,
  number of guests, hotel, guide. Printable, and copyable as text for the local operator and guide.
-->
<template>
  <div class="p-2 page-shell arrivals-page">
    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ bt('arTitle') }}</h3>
            <span class="bht-cell-sub">{{ bt('arHint') }}</span>
          </div>
          <div class="toolbar-actions">
            <el-button icon="CopyDocument" type="success" plain :disabled="!rows.length" data-testid="arrivals-copy" @click="copyText">{{ bt('arCopy') }}</el-button>
            <el-button icon="Printer" :disabled="!rows.length" @click="print">{{ bt('arPrint') }}</el-button>
          </div>
        </div>
      </template>

      <div class="ar-filters">
        <span class="bht-cell-sub">{{ bt('arRange') }}</span>
        <el-date-picker
          v-model="range"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="-"
          :clearable="false"
          :start-placeholder="bt('start')"
          :end-placeholder="bt('end')"
          @change="load"
        />
        <el-button-group>
          <el-button @click="quick(7)">{{ bt('arNext7') }}</el-button>
          <el-button @click="quick(30)">{{ bt('arNext30') }}</el-button>
        </el-button-group>
        <el-radio-group v-model="type" @change="load">
          <el-radio-button value="">{{ bt('arAll') }}</el-radio-button>
          <el-radio-button value="ARRIVAL">{{ bt('arARRIVAL') }}</el-radio-button>
          <el-radio-button value="DEPARTURE">{{ bt('arDEPARTURE') }}</el-radio-button>
        </el-radio-group>
        <span class="bht-cell-sub ar-total">{{ bt('arTotal', { rows: rows.length, guests: guestTotal }) }}</span>
      </div>

      <el-table v-loading="loading" :data="rows" border class="data-table" :row-class-name="rowClass" :empty-text="bt('arNone')">
        <el-table-column :label="bt('arDate')" width="118" class-name="ar-nowrap">
          <template #default="{ row, $index }">
            <strong v-if="$index === 0 || rows[$index - 1].date !== row.date">{{ row.date }}</strong>
            <div v-if="$index === 0 || rows[$index - 1].date !== row.date" class="bht-cell-sub">{{ weekday(row.date) }}</div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('arTime')" width="70" align="center">
          <template #default="{ row }">{{ row.time || '-' }}</template>
        </el-table-column>
        <el-table-column :label="bt('arType')" width="80" align="center">
          <template #default="{ row }">
            <el-tag size="small" :type="row.type === 'ARRIVAL' ? 'success' : 'primary'">{{ bt(`ar${row.type}`) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="bt('arFlight')" width="110">
          <template #default="{ row }">
            <span v-if="row.own" class="bht-cell-sub">{{ bt('arOwn') }}</span>
            <strong v-else>{{ row.number || '-' }}</strong>
          </template>
        </el-table-column>
        <el-table-column :label="bt('arAirport')" min-width="100">
          <template #default="{ row }">
            {{ [row.place, row.terminal].filter(Boolean).join(' ') || '-' }}
            <div v-if="row.otherEnd" class="bht-cell-sub">{{ row.type === 'ARRIVAL' ? '←' : '→' }} {{ row.otherEnd }}</div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('arGuestsCol')" width="70" align="center">
          <template #default="{ row }">
            <el-tooltip placement="top" :content="row.names.join(', ')">
              <strong>{{ row.guests }}</strong>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column :label="bt('arOrder')" min-width="160">
          <template #default="{ row }">
            <el-link type="primary" underline="never" @click="openOrder(row.orderNo)">{{ row.leadName }}</el-link>
            <div class="bht-cell-sub">{{ row.orderNo }} · {{ row.names.join(', ') }}</div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('arCity')" width="110">
          <template #default="{ row }">{{ row.city || '-' }}</template>
        </el-table-column>
        <el-table-column :label="bt('arHotel')" min-width="150">
          <template #default="{ row }">{{ row.hotel || '-' }}</template>
        </el-table-column>
        <el-table-column :label="`${bt('arGuide')} / ${bt('arDriver')}`" min-width="150">
          <template #default="{ row }">
            <div v-if="row.guide">{{ row.guide }} <span class="bht-cell-sub">{{ row.guidePhone }}</span></div>
            <div v-if="row.driver" class="bht-cell-sub">{{ bt('arDriver') }}: {{ row.driver }} {{ row.driverPhone }}</div>
            <span v-if="!row.guide && !row.driver">-</span>
          </template>
        </el-table-column>
        <el-table-column width="96" align="center">
          <template #default="{ row }">
            <el-tooltip v-if="row.changed" :content="bt('tpChanged')" placement="top">
              <el-tag type="danger" size="small" effect="dark">{{ bt('arChanged') }}</el-tag>
            </el-tooltip>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
  </div>
</template>

<script setup lang="ts" name="OrderArrivals">
import { listArrivals } from '@/api/boxhilltravel_manager/order_trip';
import { arrivalsText } from '@/api/boxhilltravel_manager/order_trip/arrivals';
import { addDays } from '@/api/boxhilltravel_manager/order_trip/tripProgress';
import type { ArrivalRowVO } from '@/api/boxhilltravel_manager/order_trip/types';
import { todayEastern } from '@/api/boxhilltravel_manager/order_ops/refundRule';
import { useI18n } from 'vue-i18n';
import modal from '@/plugins/modal';
import { useBoxhillI18n } from '../useBoxhillI18n';
import { useMenuNav } from '../useMenuNav';

const { bt } = useBoxhillI18n();
const { openPage } = useMenuNav();
const today = todayEastern();
const range = ref<[string, string]>([today, addDays(today, 30)]);
const type = ref<'' | 'ARRIVAL' | 'DEPARTURE'>('');
const rows = ref<ArrivalRowVO[]>([]);
const loading = ref(false);
const guestTotal = computed(() => rows.value.reduce((sum, r) => sum + r.guests, 0));
const t = (key: string, params?: Record<string, unknown>) => bt(key, params as Record<string, string | number>);

const load = async () => {
  loading.value = true;
  try {
    rows.value = (await listArrivals({ from: range.value[0], to: range.value[1], type: type.value || undefined })).data || [];
  } finally {
    loading.value = false;
  }
};
onMounted(load);

const quick = (days: number) => {
  range.value = [today, addDays(today, days - 1)];
  load();
};

const { locale } = useI18n();
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString(String(locale.value).startsWith('zh') ? 'zh-CN' : 'en-GB', { weekday: 'short', timeZone: 'UTC' });
const rowClass = ({ row }: { row: ArrivalRowVO }) => (row.changed ? 'ar-row-changed' : '');
const openOrder = (orderNo: string) => openPage('boxhilltravel_manager/order', { orderNo });

const text = () => arrivalsText(rows.value, range.value[0], range.value[1], t);
const copyText = async () => {
  try {
    await navigator.clipboard.writeText(text());
    modal.msgSuccess(bt('arCopied'));
  } catch {
    modal.alert(text());
  }
};

const esc = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const print = () => {
  const body = rows.value
    .map(
      r =>
        `<tr${r.changed ? ' class="chg"' : ''}><td>${esc(r.date)}</td><td>${esc(r.time || '')}</td><td>${esc(bt(`ar${r.type}`))}</td><td><b>${esc(r.own ? bt('arOwn') : r.number || '')}</b></td><td>${esc([r.place, r.terminal].filter(Boolean).join(' '))}</td><td>${r.guests}</td><td>${esc(r.leadName)}<br/><small>${esc(r.orderNo)} · ${esc(r.names.join(', '))}</small></td><td>${esc(r.hotel || '')}</td><td>${esc(r.guide || '')} ${esc(r.guidePhone || '')}<br/><small>${esc(r.driver || '')} ${esc(r.driverPhone || '')}</small></td><td>${r.changed ? esc(bt('arChanged')) : ''}</td></tr>`
    )
    .join('');
  const head = ['arDate', 'arTime', 'arType', 'arFlight', 'arAirport', 'arGuestsCol', 'arOrder', 'arHotel', 'arGuide', 'arChanged'].map(k => `<th>${esc(bt(k))}</th>`).join('');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${esc(bt('arTitle'))}</title><style>body{font-family:-apple-system,'PingFang SC','Microsoft YaHei',Arial,sans-serif;font-size:12px;margin:16px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #ccc;padding:5px;text-align:left;vertical-align:top}th{background:#eef4fb}small{color:#666}.chg td{background:#fdecec}</style></head><body><h3>${esc(bt('arTextTitle', { from: range.value[0], to: range.value[1] }))}</h3><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`;
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
};
</script>

<style scoped>
.ar-filters {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.ar-total {
  margin-left: auto;
}

.table-heading {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}

:deep(.ar-nowrap .cell) {
  white-space: nowrap;
}

:deep(.ar-row-changed td) {
  background: var(--el-color-danger-light-9) !important;
}
</style>
