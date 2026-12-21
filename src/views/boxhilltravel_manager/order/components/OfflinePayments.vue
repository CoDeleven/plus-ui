<!--
  Order source (where the booking came from) and payments received outside the website (bank
  transfer and similar). Recording needs its own permission; every entry shows who and when, and
  counts like an online payment for the deposit / balance status.
-->
<template>
  <div v-loading="loading" class="opay">
    <div class="opay-source">
      <strong>{{ bt('osSource') }}</strong>
      <el-select v-model="source" size="small" :disabled="!canEdit" style="width: 150px">
        <el-option v-for="s in ORDER_SOURCES" :key="s" :label="bt(`osSource_${s}`)" :value="s" />
      </el-select>
      <el-input v-model="sourceNote" size="small" :disabled="!canEdit" :placeholder="bt('osNotePlaceholder')" style="width: 260px" />
      <el-button v-if="canEdit && sourceChanged" size="small" type="primary" @click="saveSource">{{ bt('tdSave') }}</el-button>
      <span v-if="order.createdByStaffName" class="bht-cell-sub">{{ bt('osCreatedBy', { who: order.createdByStaffName }) }}</span>
    </div>

    <div class="opay-head">
      <h3>{{ bt('opTitle') }}</h3>
      <span class="bht-cell-sub">{{ bt('opPaidOf', { paid: money(paid), total: money(total), state: bt(`opState_${state}`) }) }}</span>
      <el-button v-if="canRecord" type="primary" plain size="small" icon="Plus" class="opay-right" @click="openForm">{{ bt('opRecord') }}</el-button>
    </div>
    <el-table :data="rows" size="small" border :empty-text="bt('opNone')">
      <el-table-column :label="bt('opPaidOn')" width="110" prop="paidOn" />
      <el-table-column :label="bt('opAmount')" width="170">
        <template #default="{ row }">
          <strong>{{ money(row.amount, row.currency) }}</strong>
          <div v-if="row.currency !== currency" class="bht-cell-sub">= {{ money(row.creditedAmount) }}</div>
        </template>
      </el-table-column>
      <el-table-column :label="bt('opMethod')" width="130">
        <template #default="{ row }">{{ bt(`opMethod_${row.method}`) }}</template>
      </el-table-column>
      <el-table-column :label="bt('opReference')" min-width="150" prop="reference" />
      <el-table-column :label="bt('opNote')" min-width="160" prop="note" />
      <el-table-column :label="bt('opLoggedBy')" width="170">
        <template #default="{ row }">{{ row.createByName }} <div class="bht-cell-sub">{{ row.createTime }}</div></template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="formOpen" :title="bt('opRecord')" width="560px" append-to-body>
      <el-form label-position="top" class="opay-form">
        <el-form-item :label="bt('opAmount')" required>
          <div class="opay-amount">
            <el-input-number v-model="form.amount" :min="0" :precision="2" :controls="false" style="width: 160px" />
            <el-select v-model="form.currency" filterable allow-create style="width: 100px">
              <el-option v-for="c in CURRENCIES" :key="c" :label="c" :value="c" />
            </el-select>
          </div>
        </el-form-item>
        <el-form-item v-if="form.currency !== currency" :label="bt('opCredited', { currency })" required>
          <el-input-number v-model="form.creditedAmount" :min="0" :precision="2" :controls="false" style="width: 160px" />
        </el-form-item>
        <el-form-item :label="bt('opPaidOn')" required>
          <el-date-picker v-model="form.paidOn" type="date" value-format="YYYY-MM-DD" :disabled-date="(d: Date) => d.toISOString().slice(0, 10) > today" />
        </el-form-item>
        <el-form-item :label="bt('opMethod')" required>
          <el-select v-model="form.method" style="width: 200px">
            <el-option v-for="m in OFFLINE_METHODS" :key="m" :label="bt(`opMethod_${m}`)" :value="m" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('opReference')" required><el-input v-model="form.reference" :placeholder="bt('opReferencePlaceholder')" /></el-form-item>
        <el-form-item :label="bt('opNote')"><el-input v-model="form.note" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <el-alert v-if="credited > 0" type="info" :closable="false" show-icon :title="bt('opAfter', { paid: money(paid + credited), balance: money(Math.max(0, total - paid - credited)), state: bt(`opState_${stateAfter}`) })" />
      <el-alert v-if="tried && errors.length" type="warning" :closable="false" :title="errors.map(e => bt(e)).join(' · ')" class="opay-errors" />
      <template #footer>
        <el-button @click="formOpen = false">{{ bt('cancel') }}</el-button>
        <el-button type="primary" :loading="saving" @click="save">{{ bt('opSave') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import type { OrderVO } from '@/api/boxhilltravel_manager/order/types';
import { todayEastern } from '@/api/boxhilltravel_manager/order_ops/refundRule';
import { listOfflinePayments, recordOfflinePayment, setOrderSource } from '@/api/boxhilltravel_manager/order_staff';
import { creditedOf, offlinePaymentErrors, paidState, sourceOf } from '@/api/boxhilltravel_manager/order_staff/rules';
import { OFFLINE_METHODS, ORDER_SOURCES, type OfflinePaymentForm, type OfflinePaymentVO, type OrderSource } from '@/api/boxhilltravel_manager/order_staff/types';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import { useBoxhillI18n } from '../../useBoxhillI18n';

const props = defineProps<{ order: OrderVO }>();
const emit = defineEmits<{ changed: [] }>();
const { bt } = useBoxhillI18n();
const canEdit = checkPermi(['boxhilltravel_manager:order:edit']);
const canRecord = checkPermi(['boxhilltravel_manager:order:offline_payment']);
const today = todayEastern();
const CURRENCIES = ['USD', 'EUR', 'GBP', 'AUD', 'CAD', 'CNY', 'VND'];

const loading = ref(false);
const saving = ref(false);
const rows = ref<OfflinePaymentVO[]>([]);
/** Recorded here in this session (the order row from the backend already includes earlier ones) */
const addedNow = ref(0);
const formOpen = ref(false);
const tried = ref(false);
const currency = computed(() => props.order.currency || 'USD');
const total = computed(() => Number(props.order.totalAmount || 0));
const paid = computed(() => Number(props.order.paidAmount || 0) + addedNow.value);
const travellers = computed(() => Number(props.order.travelerCount || props.order.travelers?.length || 1));
const state = computed(() => paidState(total.value, paid.value, travellers.value));
const source = ref<OrderSource>('WEBSITE');
const sourceNote = ref('');
const sourceChanged = computed(() => source.value !== sourceOf(props.order) || (sourceNote.value || '') !== (props.order.sourceNote || ''));

const empty = (): OfflinePaymentForm => ({ currency: currency.value, paidOn: today, method: 'BANK_TRANSFER', reference: '' });
const form = ref<OfflinePaymentForm>(empty());
const credited = computed(() => creditedOf(form.value, currency.value));
const stateAfter = computed(() => paidState(total.value, paid.value + credited.value, travellers.value));
const errors = computed(() => offlinePaymentErrors(form.value, currency.value, today));

const money = (v?: number, cur = currency.value) => {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur }).format(Number(v || 0));
  } catch {
    return `${cur} ${Number(v || 0).toFixed(2)}`;
  }
};

const load = async () => {
  loading.value = true;
  try {
    rows.value = ((await listOfflinePayments(props.order.id)).data || []).toSorted((a, b) => a.paidOn.localeCompare(b.paidOn));
  } finally {
    loading.value = false;
  }
};
watch(
  () => props.order.id,
  () => {
    addedNow.value = 0;
    source.value = sourceOf(props.order);
    sourceNote.value = props.order.sourceNote || '';
    load();
  },
  { immediate: true }
);

const openForm = () => {
  form.value = empty();
  tried.value = false;
  formOpen.value = true;
};
const save = async () => {
  tried.value = true;
  if (errors.value.length) return;
  saving.value = true;
  try {
    const amount = credited.value;
    await recordOfflinePayment(props.order.id, { ...form.value, creditedAmount: amount, reference: form.value.reference.trim() });
    addedNow.value += amount;
    formOpen.value = false;
    modal.msgSuccess(bt('opSaved'));
    await load();
    emit('changed');
  } finally {
    saving.value = false;
  }
};
const saveSource = async () => {
  await setOrderSource(props.order.id, source.value, sourceNote.value || undefined);
  modal.msgSuccess(bt('osSaved'));
  emit('changed');
};
</script>

<style scoped>
.opay-source {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding-bottom: 10px;
  margin-bottom: 10px;
  border-bottom: 1px dashed var(--el-border-color-lighter);
}

.opay-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 8px;
}

.opay-head h3 {
  margin: 0;
}

.opay-right {
  margin-left: auto;
}

.opay-amount {
  display: flex;
  gap: 8px;
}

.opay-errors {
  margin-top: 8px;
}
</style>
