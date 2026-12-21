<!--
  Refund calculator in the cancel dialog: applies the cancellation rule of 2026-12-21 from the days
  before departure (US Eastern Time) and shows the calculation in plain words. Advisory: "Use this
  refund" only fills the refund amount; staff still confirm, and the backend validates and refunds.
-->
<template>
  <div class="rfc">
    <div class="rfc-title">
      <strong>{{ bt('rfTitle') }}</strong>
      <span class="bht-cell-sub">{{ bt('rfHint') }}</span>
    </div>
    <el-form label-position="top" class="rfc-grid">
      <el-form-item :label="bt('rfRequestDate')">
        <el-date-picker v-model="form.requestDate" type="date" value-format="YYYY-MM-DD" :clearable="false" style="width: 100%" />
      </el-form-item>
      <el-form-item :label="bt('rfDeparture')">
        <el-date-picker v-model="form.departureDate" type="date" value-format="YYYY-MM-DD" :clearable="false" style="width: 100%" />
      </el-form-item>
      <el-form-item :label="bt('rfNoShow')">
        <el-switch v-model="form.noShow" />
      </el-form-item>
      <el-form-item :label="bt('rfOriginalDeparture')">
        <el-date-picker v-model="form.originalDepartureDate" type="date" value-format="YYYY-MM-DD" :placeholder="bt('rfIfChanged')" style="width: 100%" />
      </el-form-item>
      <el-form-item :label="bt('rfChangedOn')">
        <el-date-picker v-model="form.dateChangedOn" type="date" value-format="YYYY-MM-DD" :disabled="!form.originalDepartureDate" style="width: 100%" />
      </el-form-item>
      <el-form-item :label="bt('rfBookingPolicy')">
        <el-select v-model="form.bookingPolicyCode" clearable :placeholder="bt('rfNewRuleOnly')" style="width: 100%">
          <el-option v-for="code in Object.keys(LEGACY_POLICIES)" :key="code" :label="code" :value="code" />
        </el-select>
      </el-form-item>
      <el-form-item :label="bt('rfBookingDate')">
        <el-date-picker v-model="form.bookingDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
      </el-form-item>
      <el-form-item :label="bt('rfGoLive')">
        <el-date-picker v-model="form.goLiveDate" type="date" value-format="YYYY-MM-DD" :placeholder="bt('rfGoLiveUnknown')" style="width: 100%" />
      </el-form-item>
      <el-form-item :label="bt('rfDonation')">
        <el-input-number v-model="form.donationAmount" :min="0" :precision="2" controls-position="right" style="width: 100%" />
      </el-form-item>
      <el-form-item :label="bt('rfSeparate')">
        <el-input-number v-model="form.separateAmount" :min="0" :precision="2" controls-position="right" style="width: 100%" />
      </el-form-item>
      <el-form-item :label="bt('rfSeparateRefund')">
        <el-input-number v-model="form.separateRefund" :min="0" :max="form.separateAmount" :precision="2" :disabled="!form.separateAmount" controls-position="right" style="width: 100%" />
      </el-form-item>
    </el-form>

    <div class="rfc-result">
      <div class="rfc-figures">
        <div>
          <span class="bht-cell-sub">{{ bt('rfDaysBefore') }}</span><strong>{{ result.daysBefore }}</strong>
        </div>
        <div>
          <span class="bht-cell-sub">{{ bt('rfCharge') }}</span><strong>{{ money(result.totalCharge) }}</strong>
        </div>
        <div>
          <span class="bht-cell-sub">{{ bt('rfRefund') }}</span><strong class="rfc-refund">{{ money(result.refund) }}</strong>
        </div>
      </div>
      <ol class="rfc-steps">
        <li v-for="(step, i) in result.steps" :key="i">{{ bt(step.key, formatParams(step.params)) }}</li>
      </ol>
      <el-alert v-if="result.stillOwed > 0" type="warning" :closable="false" show-icon :title="bt('rfOwedAlert', { owed: money(result.stillOwed) })" />
      <div class="rfc-actions">
        <el-button type="primary" plain size="small" icon="Check" @click="emit('use', result)">{{ bt('rfUse', { amount: money(result.refund) }) }}</el-button>
        <span class="bht-cell-sub">{{ bt('rfStaffConfirm') }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { OrderVO } from '@/api/boxhilltravel_manager/order/types';
import { LEGACY_POLICIES, type RefundInput, type RefundResult, calculateRefund, todayEastern } from '@/api/boxhilltravel_manager/order_ops/refundRule';
import { useBoxhillI18n } from '../../useBoxhillI18n';

const props = defineProps<{ order: OrderVO; policyCode?: string }>();
const emit = defineEmits<{ use: [result: RefundResult] }>();
const { bt } = useBoxhillI18n();

const money = (v?: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: props.order.currency || 'USD', maximumFractionDigits: 2 }).format(Number(v || 0));
const formatParams = (params?: Record<string, string | number>) =>
  Object.fromEntries(Object.entries(params || {}).map(([k, v]) => [k, typeof v === 'number' && !['days', 'pct', 'old'].includes(k) ? money(v) : v]));

const initial = (): RefundInput => ({
  departureDate: String(props.order.departureDate || '').slice(0, 10),
  requestDate: todayEastern(),
  noShow: false,
  bookingDate: String(props.order.createTime || '').slice(0, 10) || undefined,
  bookingPolicyCode: props.policyCode,
  goLiveDate: undefined,
  totalAmount: Number(props.order.totalAmount || 0),
  paidAmount: Number(props.order.paidAmount || 0) - Number(props.order.refundedAmount || 0),
  separateAmount: 0,
  separateRefund: 0,
  donationAmount: 0
});
const form = ref<RefundInput>(initial());
watch(() => props.order.id, () => (form.value = initial()));
const result = computed(() => calculateRefund(form.value));
</script>

<style scoped>
.rfc {
  padding: 12px;
  margin-bottom: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: var(--el-fill-color-lighter);
}

.rfc-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.rfc-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 12px;
}

.rfc-figures {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 6px;
}

.rfc-figures div {
  display: flex;
  flex-direction: column;
}

.rfc-figures strong {
  font-size: 18px;
}

.rfc-refund {
  color: var(--el-color-success);
}

.rfc-steps {
  margin: 4px 0 8px;
  padding-left: 18px;
  line-height: 1.6;
}

.rfc-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
}
</style>
