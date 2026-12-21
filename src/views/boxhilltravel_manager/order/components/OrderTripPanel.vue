<!--
  Trip operations on the order detail: progress strip, "changed since booked" flag, the trip
  details the customer entered (staff can enter or correct them), the final trip confirmation
  with release to My trips, documents sent, and ready-to-copy WhatsApp messages.
-->
<template>
  <div v-loading="loading" class="otp">
    <div class="otp-head">
      <strong>{{ bt('tpTitle') }}</strong>
      <span v-if="deadlines.passport" class="bht-cell-sub">{{ bt('tdDeadlines', { passport: deadlines.passport, flights: deadlines.flights, release: deadlines.release }) }}</span>
    </div>
    <trip-progress-strip :steps="steps" />

    <el-alert v-if="changes.length" type="error" :closable="false" show-icon class="otp-changed">
      <template #title>
        <strong>{{ bt('tpChanged') }}</strong>
      </template>
      <div class="bht-cell-sub">{{ bt('tpChangedHint') }}</div>
      <ul class="otp-change-list">
        <li v-for="c in changes" :key="c.id || c.field + c.changedAt">
          {{ bt('tpChangeLine', { label: changeLabel(c), old: c.oldValue || bt('tpEmpty'), new: c.newValue || bt('tpEmpty') }) }}
          <span class="bht-cell-sub">· {{ bt('tpChangeBy', { who: c.changedByName || bt(`tpBy${c.changedBy}`), at: c.changedAt }) }}</span>
        </li>
      </ul>
      <el-button v-if="canEdit" size="small" type="danger" plain icon="Check" @click="acknowledge">{{ bt('tpAcknowledge') }}</el-button>
    </el-alert>

    <el-tabs v-model="tab" class="otp-tabs">
      <!-- Trip details -->
      <el-tab-pane :label="bt('tripTabDetails')" name="details">
        <div class="otp-row">
          <span class="bht-cell-sub">{{ bt('tdHint') }}</span>
          <span v-if="trip?.details?.updateTime" class="bht-cell-sub">
            · {{ bt('tdSavedBy', { who: trip.details.updatedByName || bt(`tpBy${trip.details.updatedBy || 'CUSTOMER'}`), at: trip.details.updateTime }) }}
          </span>
          <el-button v-if="canEdit" size="small" type="primary" plain icon="Edit" class="otp-right" @click="editorOpen = true">{{ bt('tdEdit') }}</el-button>
        </div>
        <el-table :data="travellers" size="small" border class="otp-table">
          <el-table-column :label="bt('tdTraveller')" min-width="120">
            <template #default="{ row }">
              <strong>{{ row.name }}</strong>
            </template>
          </el-table-column>
          <el-table-column :label="bt('tdPassport')" width="110">
            <template #default="{ row }">
              <el-tag size="small" :type="row.passportStatus === 'MISSING' ? (late.passport ? 'danger' : 'warning') : 'success'">{{ bt(`tdPassport${row.passportStatus}`) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column v-for="dir in (['arrival', 'departure'] as const)" :key="dir" :label="bt(dir === 'arrival' ? 'tdArrival' : 'tdDeparture')" min-width="190">
            <template #default="{ row }">
              <span v-if="dir === 'arrival' ? row.ownArrival : row.ownDeparture" class="bht-cell-sub">{{ bt('tdOwn') }}</span>
              <span v-else-if="row[dir]?.date">
                <strong>{{ row[dir].number }}</strong> {{ row[dir].date }} {{ row[dir].time }}
                <span class="bht-cell-sub">{{ [row[dir].place, row[dir].terminal].filter(Boolean).join(' ') }}{{ row[dir].otherEnd ? ` · ${row[dir].otherEnd}` : '' }}</span>
              </span>
              <el-tag v-else size="small" :type="late.flights ? 'danger' : 'warning'">{{ bt('tdNotEntered') }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="bt('tdDiet')" min-width="140">
            <template #default="{ row }">
              <span v-if="row.diet">{{ bt(`tdDiet${row.diet}`) }}</span>
              <el-tag v-else size="small" type="warning">{{ bt('tdNotEntered') }}</el-tag>
              <div v-if="row.allergies" class="otp-warn">{{ row.allergies }}</div>
            </template>
          </el-table-column>
          <el-table-column :label="`${bt('tdHealth')} / ${bt('tdMobility')}`" min-width="140">
            <template #default="{ row }">{{ [row.health, row.mobility].filter(Boolean).join(' · ') || '-' }}</template>
          </el-table-column>
        </el-table>
        <div class="otp-order-details">
          <div>
            <span class="bht-cell-sub">{{ bt('tdRoom') }}</span>
            <strong v-if="trip?.details?.roomType">{{ bt(`tdRoom${trip.details.roomType}`) }}</strong>
            <el-tag v-else size="small" type="warning">{{ bt('tdNotEntered') }}</el-tag>
            <span v-if="trip?.details?.roomNote" class="bht-cell-sub"> · {{ trip.details.roomNote }}</span>
          </div>
          <div>
            <span class="bht-cell-sub">{{ bt('tdContact') }}</span>
            <strong v-if="trip?.details?.contactWhileTravelling?.phone">{{ trip.details.contactWhileTravelling.phone }}</strong>
            <el-tag v-else size="small" type="warning">{{ bt('tdNotEntered') }}</el-tag>
            <span v-if="trip?.details?.contactWhileTravelling?.app" class="bht-cell-sub"> · {{ trip.details.contactWhileTravelling.app }}</span>
          </div>
          <div>
            <span class="bht-cell-sub">{{ bt('tdEmergency') }}</span>
            <strong v-if="trip?.details?.emergencyContact?.name">
              {{ trip.details.emergencyContact.name }}<template v-if="trip.details.emergencyContact.relation"> ({{ trip.details.emergencyContact.relation }})</template>
              {{ trip.details.emergencyContact.phone }}
            </strong>
            <el-tag v-else size="small" type="warning">{{ bt('tdNotEntered') }}</el-tag>
          </div>
        </div>
        <div class="otp-edit-until">
          <span><strong>{{ bt('tdEditUntil') }}</strong></span>
          <el-date-picker v-if="canEdit" v-model="editUntil" type="date" value-format="YYYY-MM-DD" size="small" :clearable="false" style="width: 150px" />
          <strong v-else>{{ editUntil }}</strong>
          <span class="bht-cell-sub">{{ bt(trip?.details?.editUntil ? 'tdEditUntilSet' : 'tdEditUntilDefault', { days: EDIT_UNTIL_DAYS_BEFORE }) }}</span>
          <el-tag v-if="editUntil && today > editUntil" size="small" type="info">{{ bt('tdEditClosed') }}</el-tag>
          <template v-if="canEdit && editUntilChanged">
            <el-button size="small" type="primary" @click="saveEditUntilDate(editUntil)">{{ bt('tdSave') }}</el-button>
          </template>
          <el-button v-if="canEdit && trip?.details?.editUntil" link size="small" @click="saveEditUntilDate(null)">{{ bt('tdEditUntilReset') }}</el-button>
        </div>
        <div class="otp-docs">
          <span><strong>{{ bt('docTitle') }}</strong></span>
          <template v-if="trip?.documentsSentAt">
            <el-tag type="success" size="small">{{ bt('docSent', { at: trip.documentsSentAt, who: trip.documentsSentByName || '-' }) }}</el-tag>
            <el-button v-if="canEdit" link size="small" @click="markDocuments(false)">{{ bt('docUndo') }}</el-button>
          </template>
          <el-button v-else-if="canEdit" size="small" icon="Message" @click="markDocuments(true)">{{ bt('docMarkSent') }}</el-button>
        </div>
      </el-tab-pane>

      <!-- Final confirmation -->
      <el-tab-pane :label="bt('tripTabConfirmation')" name="confirmation">
        <final-confirmation-editor
          v-if="confirmation"
          ref="confirmationRef"
          :confirmation="confirmation"
          :can-edit="canEdit"
          :can-release="canConfirm"
          :saving="saving"
          @save="saveConfirmation"
          @release="release"
          @prefill="prefill"
        />
      </el-tab-pane>

      <!-- WhatsApp -->
      <el-tab-pane :label="bt('tripTabMessages')" name="messages">
        <div class="otp-row">
          <span class="bht-cell-sub">{{ bt('waHint') }}</span>
          <a v-if="chatLink" :href="chatLink" target="_blank" rel="noopener" class="otp-right">
            <el-button size="small" icon="ChatDotRound">{{ bt('waOpenChat') }}</el-button>
          </a>
        </div>
        <div class="otp-messages">
          <div v-for="m in messages" :key="m.key" class="otp-message" :class="{ 'is-blocked': m.blockedBy }">
            <div class="otp-message-head">
              <strong>{{ bt(`wa${m.key}`) }}</strong>
              <span v-if="m.sendOn" class="bht-cell-sub">{{ bt('waSendOn', { date: m.sendOn }) }}</span>
              <el-button size="small" type="success" plain icon="CopyDocument" class="otp-right" @click="copy(m.text)">{{ bt('waCopy') }}</el-button>
            </div>
            <el-alert v-if="m.blockedBy" type="warning" :closable="false" :title="bt(m.blockedBy)" class="otp-blocked" />
            <pre class="otp-text">{{ m.text }}</pre>
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>

    <trip-details-editor
      :visible="editorOpen"
      :order-id="order.id"
      :order-no="order.orderNo"
      :travellers="travellers"
      :details="trip?.details || null"
      :saving="saving"
      @close="editorOpen = false"
      @save="saveDetails"
    />
  </div>
</template>

<script setup lang="ts">
import type { OrderVO } from '@/api/boxhilltravel_manager/order/types';
import { listBookingItems } from '@/api/boxhilltravel_manager/order_ops';
import { todayEastern } from '@/api/boxhilltravel_manager/order_ops/refundRule';
import { acknowledgeTripChanges, getOrderTrip, saveEditUntil, releaseFinalConfirmation, saveFinalConfirmation, saveTripDetails, setDocumentsSent } from '@/api/boxhilltravel_manager/order_trip';
import { prefillConfirmation } from '@/api/boxhilltravel_manager/order_trip/confirmation';
import { buildMessages } from '@/api/boxhilltravel_manager/order_trip/messages';
import { EDIT_UNTIL_DAYS_BEFORE, computeProgress, editUntilOf, openChanges, travellerNames, travellersWithDetails, tripDeadlines } from '@/api/boxhilltravel_manager/order_trip/tripProgress';
import type { FinalConfirmationVO, OrderTripDetailsVO, OrderTripVO, TripChangeVO } from '@/api/boxhilltravel_manager/order_trip/types';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import { whatsappLink } from '../orderView';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import FinalConfirmationEditor from './FinalConfirmationEditor.vue';
import TripDetailsEditor from './TripDetailsEditor.vue';
import TripProgressStrip from './TripProgressStrip.vue';

const props = defineProps<{ order: OrderVO }>();
const emit = defineEmits<{ changed: [] }>();
const { bt } = useBoxhillI18n();
const canEdit = checkPermi(['boxhilltravel_manager:order:edit']);
/** Release to My trips (holidays#255: its own permission) */
const canConfirm = checkPermi(['boxhilltravel_manager:order:final_release']);

const loading = ref(false);
const saving = ref(false);
const trip = ref<OrderTripVO>();
const tab = ref('details');
const editorOpen = ref(false);
const confirmationRef = ref<{ dirty: boolean }>();
const today = todayEastern();
const t = (key: string, params?: Record<string, unknown>) => bt(key, params as Record<string, string | number>);

const load = async () => {
  loading.value = true;
  try {
    trip.value = (await getOrderTrip(props.order.id)).data;
  } finally {
    loading.value = false;
  }
};
watch(() => props.order.id, load, { immediate: true });
defineExpose({ reload: load });

const names = computed(() => travellerNames(props.order));
const travellers = computed(() => travellersWithDetails(names.value, trip.value?.details));
const steps = computed(() => computeProgress(props.order, trip.value, today, t));
const changes = computed(() => openChanges(trip.value?.details));
const deadlines = computed(() => tripDeadlines(props.order.departureDate));
const late = computed(() => ({ passport: !!deadlines.value.passport && today > deadlines.value.passport, flights: !!deadlines.value.flights && today > deadlines.value.flights }));
const confirmation = computed<FinalConfirmationVO | null>(() =>
  trip.value ? trip.value.confirmation || prefillConfirmation(props.order.id, props.order.departureDate, props.order.returnDate, trip.value.details) : null
);
const messages = computed(() => buildMessages(props.order, trip.value?.details, trip.value?.confirmation, today));
const chatLink = computed(() => whatsappLink(props.order.contactPhone));

/** Last day the customer can change the details online */
const editUntil = ref<string>();
watch(
  () => [trip.value?.details?.editUntil, props.order.departureDate],
  () => (editUntil.value = editUntilOf(props.order.departureDate, trip.value?.details?.editUntil)),
  { immediate: true }
);
const editUntilChanged = computed(() => editUntil.value !== editUntilOf(props.order.departureDate, trip.value?.details?.editUntil));
const saveEditUntilDate = async (date: string | null | undefined) => {
  await saveEditUntil(props.order.id, date || null);
  await afterChange(bt('tdEditUntilSaved'));
};

const afterChange = async (message: string) => {
  modal.msgSuccess(message);
  await load();
  emit('changed');
};

const saveDetails = async (details: OrderTripDetailsVO) => {
  saving.value = true;
  try {
    await saveTripDetails(props.order.id, { ...details, orderId: props.order.id });
    editorOpen.value = false;
    await afterChange(bt('tdSaved'));
  } finally {
    saving.value = false;
  }
};

const acknowledge = async () => {
  await acknowledgeTripChanges(props.order.id);
  await afterChange(bt('tpAcknowledged'));
};

const markDocuments = async (sent: boolean) => {
  await setDocumentsSent(props.order.id, sent);
  await afterChange(bt(sent ? 'docMarkSent' : 'docUndo'));
};

const saveConfirmation = async (c: FinalConfirmationVO) => {
  saving.value = true;
  try {
    await saveFinalConfirmation(props.order.id, c);
    await afterChange(bt('cfSaved'));
  } finally {
    saving.value = false;
  }
};

const release = async (c: FinalConfirmationVO) => {
  await modal.confirm(bt('cfReleaseConfirm'));
  saving.value = true;
  try {
    await saveFinalConfirmation(props.order.id, c);
    await releaseFinalConfirmation(props.order.id);
    await afterChange(bt('cfReleasedMsg'));
  } finally {
    saving.value = false;
  }
};

/** Replaces hotels, flights and meeting days from the to-book list and the trip details (contacts kept) */
const prefill = async () => {
  const items = (await listBookingItems(props.order.id)).data || [];
  const fresh = prefillConfirmation(props.order.id, props.order.departureDate, props.order.returnDate, trip.value?.details, items);
  const old = confirmation.value;
  const byDay = new Map((old?.meetings || []).map(m => [m.dayNumber, m]));
  if (!trip.value) return;
  trip.value = {
    ...trip.value,
    confirmation: {
      ...(old || fresh),
      hotels: fresh.hotels.length ? fresh.hotels.map(h => ({ ...old?.hotels.find(o => o.name === h.name && o.fromDay === h.fromDay), ...h })) : old?.hotels || [],
      legs: fresh.legs.length ? fresh.legs : old?.legs || [],
      meetings: fresh.meetings.map(m => ({ ...m, ...byDay.get(m.dayNumber), date: m.date })),
      checked: []
    }
  };
};

/** "traveller.2.arrival" -> "Arrival: Liam Walsh" in the admin language (the stored label is English) */
const changeLabel = (c: TripChangeVO) => {
  const m = c.field.match(/^traveller\.(\d+)\.(arrival|departure|diet|mobility)$/);
  const fieldKey: Record<string, string> = { arrival: 'tdArrival', departure: 'tdDeparture', diet: 'tdDiet', mobility: 'tdMobility', roomType: 'tdRoom', contactWhileTravelling: 'tdContact' };
  if (m) return `${bt(fieldKey[m[2]])}: ${names.value.find(n => n.travelerNo === Number(m[1]))?.name || `#${m[1]}`}`;
  return fieldKey[c.field] ? bt(fieldKey[c.field]) : c.label;
};

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    modal.msgSuccess(bt('waCopied'));
  } catch {
    modal.alert(text);
  }
};
</script>

<style scoped>
.otp-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 8px;
}

.otp-changed {
  margin-top: 10px;
}

.otp-change-list {
  margin: 4px 0 8px;
  padding-left: 18px;
  line-height: 1.6;
}

.otp-tabs {
  margin-top: 6px;
}

.otp-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.otp-right {
  margin-left: auto;
}

.otp-warn {
  font-size: 12px;
  color: var(--el-color-danger);
}

.otp-order-details {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px 16px;
  margin-top: 10px;
}

.otp-order-details > div {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.otp-edit-until {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 12px;
}

.otp-docs {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed var(--el-border-color-lighter);
}

.otp-messages {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.otp-message {
  padding: 8px 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: var(--el-color-success-light-9);
}

.otp-message.is-blocked {
  background: var(--el-fill-color-lighter);
}

.otp-message-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}

.otp-blocked {
  margin-bottom: 6px;
  padding: 4px 8px;
}

.otp-text {
  margin: 0;
  white-space: pre-wrap;
  font-family: inherit;
  font-size: 12px;
  line-height: 1.55;
  max-height: 260px;
  overflow: auto;
}
</style>
