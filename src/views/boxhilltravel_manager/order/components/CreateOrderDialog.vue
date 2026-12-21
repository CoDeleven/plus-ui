<!--
  "Create order for a customer" (booking agreed by WhatsApp or email): tour and departure, travellers,
  customer email. The backend finds or creates the account, emails a "set your password" invitation
  and a pay link (USD 500 deposit per person, or the full amount within 30 days of departure).
  Trips already under way get no pay link; their payments are recorded offline on the order.
-->
<template>
  <el-dialog :model-value="visible" :title="bt('coTitle')" width="820px" append-to-body destroy-on-close @update:model-value="emit('update:visible', $event)">
    <template v-if="!result">
      <el-radio-group v-model="from" class="co-from">
        <el-radio-button value="TOUR">{{ bt('coFromTour') }}</el-radio-button>
        <el-radio-button value="QUOTE">{{ bt('coFromQuote') }}</el-radio-button>
      </el-radio-group>
      <el-alert v-if="from === 'QUOTE'" type="info" :closable="false" show-icon :title="bt('coQuoteHint')">
        <el-button link type="primary" @click="openProposals">{{ bt('coOpenProposals') }}</el-button>
      </el-alert>
      <el-form v-else ref="formRef" :model="form" label-position="top" class="co-form">
        <div class="co-grid">
          <el-form-item :label="bt('coTour')" required class="co-span-2">
            <el-select v-model="form.tourId" filterable remote :remote-method="searchTours" :loading="toursLoading" :placeholder="bt('coTourSearch')" style="width: 100%" @change="loadDepartures">
              <el-option v-for="tour in tours" :key="tour.id" :label="`${tour.code} · ${tour.name}`" :value="tour.id" />
            </el-select>
          </el-form-item>
          <el-form-item :label="bt('coDeparture')" required>
            <el-select v-model="form.departureId" :disabled="!form.tourId" :placeholder="bt('coDepartureChoose')" style="width: 100%">
              <el-option v-for="d in departures" :key="d.id" :label="`${d.departureDate} · ${money(d.salePrice || d.basePrice)} ${bt('coPerPerson')}`" :value="d.id" />
            </el-select>
          </el-form-item>
          <el-form-item :label="bt('coEmail')" required><el-input v-model="form.customerEmail" placeholder="name@example.com" /></el-form-item>
          <el-form-item :label="bt('coName')"><el-input v-model="form.customerName" /></el-form-item>
          <el-form-item :label="bt('coPhone')"><el-input v-model="form.customerPhone" placeholder="+44 …" /></el-form-item>
        </div>
        <div class="co-travellers">
          <strong>{{ bt('coTravellers') }}</strong>
          <span class="bht-cell-sub">{{ bt('coTravellersHint') }}</span>
          <div v-for="(tr, i) in form.travellers" :key="i" class="co-traveller">
            <span>{{ i + 1 }}</span>
            <el-input v-model="tr.firstName" :placeholder="bt('coFirstName')" />
            <el-input v-model="tr.lastName" :placeholder="bt('coLastName')" />
            <el-button link type="danger" icon="Delete" :disabled="form.travellers.length === 1" @click="form.travellers.splice(i, 1)" />
          </div>
          <el-button link type="primary" icon="Plus" @click="form.travellers.push({ firstName: '', lastName: '' })">{{ bt('coAddTraveller') }}</el-button>
        </div>
        <div class="co-grid">
          <el-form-item :label="bt('osSource')" required>
            <el-select v-model="form.orderSource" style="width: 100%">
              <el-option v-for="s in ORDER_SOURCES" :key="s" :label="bt(`osSource_${s}`)" :value="s" />
            </el-select>
          </el-form-item>
          <el-form-item :label="bt('osNote')" class="co-span-2"><el-input v-model="form.sourceNote" :placeholder="bt('osNotePlaceholder')" /></el-form-item>
        </div>
        <div class="co-pay">
          <el-checkbox v-model="form.alreadyUnderWay">{{ bt('coUnderWay') }}</el-checkbox>
          <el-checkbox v-model="form.sendPayLink" :disabled="form.alreadyUnderWay">{{ bt('coSendPayLink') }}</el-checkbox>
          <div v-if="departure" class="co-due">
            <div>{{ bt('coTotal', { total: money(due.total), n: form.travellers.length, price: money(price) }) }}</div>
            <strong v-if="due.kind === 'DEPOSIT'">{{ bt('coDueDeposit', { amount: money(due.dueNow), balance: money(due.balanceLater) }) }}</strong>
            <strong v-else-if="due.kind === 'FULL'">{{ bt('coDueFull', { amount: money(due.dueNow), days: due.daysToDeparture ?? '-' }) }}</strong>
            <strong v-else>{{ bt('coDueNone') }}</strong>
          </div>
          <div class="bht-cell-sub">{{ bt('coAccountHint') }}</div>
        </div>
        <el-form-item :label="bt('coRemark')"><el-input v-model="form.staffRemark" type="textarea" :rows="2" /></el-form-item>
        <el-alert v-if="errors.length && tried" type="warning" :closable="false" :title="errors.map(e => bt(e)).join(' · ')" />
      </el-form>
    </template>
    <div v-else class="co-result">
      <el-result icon="success" :title="bt('coCreated', { orderNo: result.orderNo })">
        <template #sub-title>
          <div>{{ bt(result.customerCreated ? 'coAccountCreated' : 'coAccountFound', { email: form.customerEmail }) }}</div>
          <div v-if="result.invitationSent">{{ bt('coInvitationSent') }}</div>
          <div v-if="result.payLinkSent">{{ bt(result.paymentKind === 'DEPOSIT' ? 'coPayLinkDeposit' : 'coPayLinkFull', { amount: money(result.amountDue) }) }}</div>
          <div v-else>{{ bt('coNoPayLink') }}</div>
        </template>
        <template #extra>
          <el-input v-if="result.payLinkUrl" :model-value="result.payLinkUrl" readonly class="co-link">
            <template #append><el-button icon="CopyDocument" @click="copy(result.payLinkUrl)">{{ bt('waCopy') }}</el-button></template>
          </el-input>
        </template>
      </el-result>
    </div>
    <template #footer>
      <template v-if="!result">
        <el-button @click="emit('update:visible', false)">{{ bt('cancel') }}</el-button>
        <el-button v-if="from === 'TOUR'" type="primary" :loading="saving" @click="submit">{{ bt('coCreate') }}</el-button>
      </template>
      <template v-else>
        <el-button @click="emit('update:visible', false)">{{ bt('close') }}</el-button>
        <el-button type="primary" @click="openOrder">{{ bt('coOpenOrder') }}</el-button>
      </template>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { listDeparture } from '@/api/boxhilltravel_manager/departure';
import type { DepartureVO } from '@/api/boxhilltravel_manager/departure/types';
import { todayEastern } from '@/api/boxhilltravel_manager/order_ops/refundRule';
import { createStaffOrder } from '@/api/boxhilltravel_manager/order_staff';
import { isEmail, paymentDue } from '@/api/boxhilltravel_manager/order_staff/rules';
import { ORDER_SOURCES, type StaffOrderForm, type StaffOrderResultVO } from '@/api/boxhilltravel_manager/order_staff/types';
import { listTour } from '@/api/boxhilltravel_manager/tour';
import type { TourVO } from '@/api/boxhilltravel_manager/tour/types';
import modal from '@/plugins/modal';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { useMenuNav } from '../../useMenuNav';

const props = defineProps<{ visible: boolean }>();
const emit = defineEmits<{ 'update:visible': [v: boolean]; created: [result: StaffOrderResultVO] }>();
const { bt } = useBoxhillI18n();
const { openPage } = useMenuNav();
const today = todayEastern();

const empty = (): StaffOrderForm => ({ customerEmail: '', travellers: [{ firstName: '', lastName: '' }], orderSource: 'WHATSAPP', alreadyUnderWay: false, sendPayLink: true });
const from = ref<'TOUR' | 'QUOTE'>('TOUR');
const form = ref<StaffOrderForm>(empty());
const tours = ref<TourVO[]>([]);
const toursLoading = ref(false);
const departures = ref<DepartureVO[]>([]);
const saving = ref(false);
const tried = ref(false);
const result = ref<StaffOrderResultVO>();

watch(
  () => props.visible,
  open => {
    if (!open) return;
    form.value = empty();
    result.value = undefined;
    tried.value = false;
    from.value = 'TOUR';
    searchTours('');
  }
);
watch(
  () => form.value.alreadyUnderWay,
  v => v && (form.value.sendPayLink = false)
);

const money = (v?: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(Number(v || 0));
const searchTours = async (name: string) => {
  toursLoading.value = true;
  try {
    tours.value = (await listTour({ pageNum: 1, pageSize: 30, name } as any)).data?.rows || [];
  } finally {
    toursLoading.value = false;
  }
};
const loadDepartures = async () => {
  form.value.departureId = undefined;
  departures.value = form.value.tourId ? (await listDeparture({ pageNum: 1, pageSize: 100, tourId: form.value.tourId } as any)).data?.rows || [] : [];
};
const departure = computed(() => departures.value.find(d => d.id === form.value.departureId));
const price = computed(() => Number(departure.value?.salePrice || departure.value?.basePrice || 0));
const due = computed(() => paymentDue(price.value, form.value.travellers.length, departure.value?.departureDate, today, form.value.alreadyUnderWay));

const errors = computed(() => {
  const e: string[] = [];
  if (!form.value.tourId || !form.value.departureId) e.push('coErrDeparture');
  if (!isEmail(form.value.customerEmail)) e.push('coErrEmail');
  if (form.value.travellers.some(t => !t.firstName.trim() || !t.lastName.trim())) e.push('coErrTravellers');
  if (!form.value.alreadyUnderWay && departure.value && departure.value.departureDate < today) e.push('coErrPast');
  return e;
});

const submit = async () => {
  tried.value = true;
  if (errors.value.length) return;
  saving.value = true;
  try {
    const res = await createStaffOrder({ ...form.value, customerEmail: form.value.customerEmail.trim(), expectedTotal: due.value.total, expectedAmountDue: due.value.dueNow });
    result.value = res.data;
    emit('created', res.data);
  } finally {
    saving.value = false;
  }
};

const copy = async (text?: string) => {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    modal.msgSuccess(bt('coLinkCopied'));
  } catch {
    modal.alert(text);
  }
};
const openOrder = () => {
  emit('update:visible', false);
  if (result.value) openPage('boxhilltravel_manager/order', { orderNo: result.value.orderNo });
};
const openProposals = () => {
  emit('update:visible', false);
  openPage('boxhilltravel_manager/tm_proposal');
};
</script>

<style scoped>
.co-from {
  margin-bottom: 12px;
}

.co-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 12px;
}

.co-span-2 {
  grid-column: span 2;
}

.co-travellers {
  padding: 8px 10px;
  margin-bottom: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.co-travellers > .bht-cell-sub {
  margin-left: 8px;
}

.co-traveller {
  display: grid;
  grid-template-columns: 20px 1fr 1fr 30px;
  gap: 8px;
  align-items: center;
  margin: 6px 0;
}

.co-pay {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  margin-bottom: 12px;
  border-radius: 6px;
  background: var(--el-fill-color-lighter);
}

.co-due {
  margin: 4px 0;
}

.co-link {
  width: 520px;
}
</style>
