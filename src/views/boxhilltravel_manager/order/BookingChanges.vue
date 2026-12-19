<template>
  <div v-if="isAmendable(order) && anyAction" class="booking-changes" :class="`is-${variant}`" data-testid="booking-changes">
    <div v-if="variant === 'mobile'" class="wb-actions">
      <button
        v-for="action in visibleActions"
        :key="action.key"
        type="button"
        class="wb-action"
        :class="{ danger: action.key === 'remove' }"
        :data-testid="`booking-change-${action.key}`"
        @click="open(action.key)"
      >
        <el-icon><component :is="action.icon" /></el-icon>
        {{ bt(action.label) }}
      </button>
    </div>
    <div v-else class="booking-change-buttons">
      <el-button
        v-for="action in visibleActions"
        :key="action.key"
        plain
        :type="action.key === 'remove' ? 'danger' : 'primary'"
        :icon="action.icon"
        :data-testid="`booking-change-${action.key}`"
        @click="open(action.key)"
      >
        {{ bt(action.label) }}
      </el-button>
    </div>
    <p class="booking-change-note">{{ bt('bcFreeChangeNotice') }}</p>

    <!-- One dialog, six kinds of change -->
    <el-dialog
      v-model="visible"
      :title="dialogTitle"
      :width="variant === 'mobile' ? '94%' : mode === 'replace' || mode === 'add' ? '680px' : '600px'"
      append-to-body
      destroy-on-close
      :close-on-click-modal="!submitting"
      :close-on-press-escape="!submitting"
      :show-close="!submitting"
      class="booking-change-dialog"
    >
      <el-descriptions :column="variant === 'mobile' ? 1 : 2" border size="small" class="mb-3">
        <el-descriptions-item :label="bt('orderNo')">{{ order.orderNo }}</el-descriptions-item>
        <el-descriptions-item :label="bt('totalAmount')">{{ money(order.totalAmount) }}</el-descriptions-item>
        <el-descriptions-item :label="bt('departure')">{{ day(order.departureDate) }} → {{ day(order.returnDate) }}</el-descriptions-item>
        <el-descriptions-item :label="bt('bcRooms')">{{ roomsSummary(travellerCount(order), singleRoomCount(order)) }}</el-descriptions-item>
      </el-descriptions>

      <!-- Replace / remove: which traveller -->
      <el-form v-if="mode === 'replace' || mode === 'remove'" label-position="top" :disabled="submitting">
        <el-form-item :label="bt('bcWhichTraveller')">
          <el-select v-model="travelerId" class="w-full" data-testid="bc-traveller-select">
            <el-option
              v-for="traveller in order.travelers || []"
              :key="traveller.id"
              :value="traveller.id"
              :label="`${bt('travellerLabel', { no: traveller.travelerNo })} - ${travellerFullName(traveller)}`"
            />
          </el-select>
        </el-form-item>
      </el-form>

      <!-- Replace / add: the new person's details -->
      <template v-if="mode === 'replace' || mode === 'add'">
        <p class="muted">{{ mode === 'replace' ? bt('bcReplaceHint') : bt('bcAddHint') }}</p>
        <el-form ref="personFormRef" :model="personForm" :rules="personRules" :disabled="submitting" label-position="top">
          <el-row :gutter="12">
            <el-col :xs="24" :sm="6">
              <el-form-item :label="bt('title')" prop="title">
                <el-input v-model="personForm.title" maxlength="20" />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="9">
              <el-form-item :label="bt('firstName')" prop="firstName">
                <el-input v-model="personForm.firstName" maxlength="100" data-testid="bc-first-name" />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="9">
              <el-form-item :label="bt('lastName')" prop="lastName">
                <el-input v-model="personForm.lastName" maxlength="100" data-testid="bc-last-name" />
              </el-form-item>
            </el-col>
          </el-row>
          <el-row :gutter="12">
            <el-col :xs="24" :sm="mode === 'add' ? 8 : 12">
              <el-form-item :label="bt('birthDate')" prop="dateOfBirth">
                <el-date-picker v-model="personForm.dateOfBirth" value-format="YYYY-MM-DD" type="date" class="w-full" />
              </el-form-item>
            </el-col>
            <el-col v-if="mode === 'add'" :xs="24" :sm="8">
              <el-form-item :label="bt('gender')" prop="gender">
                <el-select v-model="personForm.gender" clearable class="w-full">
                  <el-option value="MALE" :label="bt('genderMale')" />
                  <el-option value="FEMALE" :label="bt('genderFemale')" />
                  <el-option value="OTHER" :label="bt('genderOther')" />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="mode === 'add' ? 8 : 12">
              <el-form-item :label="bt('nationality')" prop="nationality">
                <el-input v-model="personForm.nationality" maxlength="100" />
              </el-form-item>
            </el-col>
          </el-row>
          <el-row :gutter="12">
            <el-col :xs="24" :sm="12">
              <el-form-item :label="bt('passportNo')" prop="passportNumber">
                <el-input v-model="personForm.passportNumber" maxlength="30" />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="12">
              <el-form-item :label="bt('expiry')" prop="passportExpiryDate">
                <el-date-picker v-model="personForm.passportExpiryDate" value-format="YYYY-MM-DD" type="date" class="w-full" />
              </el-form-item>
            </el-col>
          </el-row>
          <el-row :gutter="12">
            <el-col :xs="24" :sm="12">
              <el-form-item :label="bt('email')" prop="email">
                <el-input v-model="personForm.email" maxlength="100" />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="12">
              <el-form-item :label="bt('phoneNumber')" prop="phone">
                <el-input v-model="personForm.phone" maxlength="30" />
              </el-form-item>
            </el-col>
          </el-row>
        </el-form>
        <el-alert v-if="mode === 'replace'" type="info" show-icon :closable="false" :title="bt('bcReplaceFree')" />
      </template>

      <!-- Change departure: another departure of the same tour -->
      <template v-if="mode === 'departure'">
        <p class="muted">{{ bt('bcDepartureHint', { count: travellerCount(order) }) }}</p>
        <el-table
          v-loading="departuresLoading"
          :data="departures"
          highlight-current-row
          max-height="300"
          size="small"
          :empty-text="bt('bcNoOtherDepartures')"
          data-testid="bc-departure-table"
          @current-change="(row: DepartureVO) => pickDeparture(row)"
        >
          <el-table-column width="44">
            <template #default="{ row }">
              <el-radio :model-value="newDepartureId" :value="row.id" :disabled="!departureSelectable(row as DepartureVO)" @click.prevent="pickDeparture(row as DepartureVO)">
                <span />
              </el-radio>
            </template>
          </el-table-column>
          <el-table-column :label="bt('departure')" min-width="110">
            <template #default="{ row }">{{ day(row.departureDate) }}</template>
          </el-table-column>
          <el-table-column :label="bt('return')" min-width="110">
            <template #default="{ row }">{{ day(row.returnDate) }}</template>
          </el-table-column>
          <el-table-column :label="bt('bcSeatsLeft')" align="center" width="90">
            <template #default="{ row }">
              <el-tag size="small" :type="enoughSeats(row.availableCount, travellerCount(order)) ? 'success' : 'danger'">
                {{ row.availableCount ?? '-' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="bt('bcPerPerson')" align="right" min-width="100">
            <template #default="{ row }">{{ money(departureUnitPrice(row)) }}</template>
          </el-table-column>
        </el-table>
        <p v-if="departureError" class="booking-change-error">{{ departureError }}</p>
      </template>

      <!-- Remove a traveller: follows the cancellation policy -->
      <template v-if="mode === 'remove'">
        <el-alert v-if="travellerCount(order) <= 1" type="error" show-icon :closable="false" :title="bt('bcCannotRemoveOnly')" class="mb-3" />
        <template v-else>
          <el-form label-position="top" :disabled="submitting">
            <el-form-item :label="bt('cancellationRequestDate')">
              <el-date-picker
                v-model="removeRequestDate"
                value-format="YYYY-MM-DD"
                type="date"
                :clearable="false"
                @change="loadRemovalQuote"
              />
            </el-form-item>
          </el-form>
          <div v-loading="removalQuoteLoading">
            <el-descriptions v-if="removalQuote" :column="variant === 'mobile' ? 1 : 2" border size="small" class="mb-3" data-testid="bc-removal-quote">
              <el-descriptions-item :label="bt('daysBeforeDeparture')">{{ removalQuote.daysBeforeDeparture }}</el-descriptions-item>
              <el-descriptions-item :label="bt('cancellationBandPercent')">{{ removalQuote.bandPercent }}%</el-descriptions-item>
              <el-descriptions-item :label="bt('cancellationCharge')">
                <strong>{{ money(removalQuote.totalCharge) }}</strong>
              </el-descriptions-item>
              <el-descriptions-item :label="bt('bcRefundToCustomer')">
                <strong>{{ money(removalQuote.suggestedRefund) }}</strong>
              </el-descriptions-item>
            </el-descriptions>
            <p v-else-if="removalQuoteError" class="booking-change-error">{{ removalQuoteError }}</p>
          </div>
          <el-alert type="warning" show-icon :closable="false" :title="bt('bcRemovePolicy')" class="mb-2" />
          <el-alert
            v-if="removalRooms.roomsReduced"
            type="warning"
            show-icon
            :closable="false"
            :title="bt('bcRoomsReduced', { rooms: removalRooms.singleRooms })"
            class="mb-2"
          />
          <el-alert
            v-if="removalRooms.oddRooms"
            type="warning"
            show-icon
            :closable="false"
            :title="bt('bcOddRoomsWarning', { count: removalRooms.remaining })"
            data-testid="bc-odd-rooms"
          />
        </template>
      </template>

      <!-- Room arrangement -->
      <template v-if="mode === 'rooms'">
        <el-form label-position="top" :disabled="submitting">
          <el-form-item :label="bt('bcSingleRooms')">
            <el-input-number v-model="singleRooms" :min="0" :max="travellerCount(order)" data-testid="bc-single-rooms" />
          </el-form-item>
        </el-form>
        <p class="muted">{{ roomsSummary(travellerCount(order), singleRooms) }}</p>
        <p class="muted">{{ bt('bcSupplementPerRoom', { amount: order.singleSupplement == null ? '-' : money(order.singleSupplement) }) }}</p>
        <el-alert v-if="singleRoomsUnavailable(order, singleRooms)" type="error" show-icon :closable="false" :title="bt('bcNoSingleRooms')" />
        <el-alert
          v-else-if="isOddRoomShare(travellerCount(order), singleRooms)"
          type="info"
          show-icon
          :closable="false"
          :title="bt('bcRoomShareNote')"
        />
      </template>

      <!-- Earlier arrival / later departure -->
      <template v-if="mode === 'dates'">
        <p class="muted">{{ bt('bcDatesHint') }}</p>
        <el-form label-position="top" :disabled="submitting">
          <el-row :gutter="12">
            <el-col :xs="24" :sm="12">
              <el-form-item :label="bt('bcArrivalDate')">
                <el-date-picker v-model="datesForm.departureDate" value-format="YYYY-MM-DD" type="date" class="w-full" data-testid="bc-arrival-date" />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="12">
              <el-form-item :label="bt('bcLeavingDate')">
                <el-date-picker v-model="datesForm.returnDate" value-format="YYYY-MM-DD" type="date" class="w-full" data-testid="bc-leaving-date" />
              </el-form-item>
            </el-col>
          </el-row>
        </el-form>
        <p v-if="datesError" class="booking-change-error">{{ datesError }}</p>
        <el-alert type="info" show-icon :closable="false" :title="bt('bcDatesNoPrice')" />
      </template>

      <!-- Price difference preview -->
      <div v-if="preview" class="booking-change-preview" :class="`outcome-${preview.outcome}`" data-testid="bc-price-preview">
        <div class="preview-row">
          <span>{{ bt('bcCurrentTotal') }}</span>
          <span>{{ money(preview.oldTotal) }}</span>
        </div>
        <div class="preview-row">
          <span>{{ bt('bcNewTotal') }}</span>
          <span>{{ money(preview.newTotal) }}</span>
        </div>
        <div class="preview-row strong">
          <span>{{ bt('bcDifference') }}</span>
          <span>{{ signedMoney(preview.difference) }}</span>
        </div>
        <p class="preview-outcome">{{ outcomeText(preview) }}</p>
        <p v-if="mode === 'departure'" class="muted">{{ bt('bcDepartureEstimate') }}</p>
      </div>

      <template #footer>
        <el-button :disabled="submitting" @click="close">{{ bt('cancel') }}</el-button>
        <el-button
          :type="mode === 'remove' ? 'danger' : 'primary'"
          :loading="submitting"
          :disabled="!canSubmit"
          data-testid="bc-submit"
          @click="submit"
        >
          {{ bt('bcReviewAndConfirm') }}
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="BookingChanges" lang="ts">
import { Calendar, CirclePlus, House, Promotion, Remove, Switch } from '@element-plus/icons-vue';
import { ElMessageBox } from 'element-plus';
import type { FormRules } from 'element-plus';
import { computed, markRaw, ref } from 'vue';
import type { DepartureVO } from '@/api/boxhilltravel_manager/departure/types';
import { listDeparture } from '@/api/boxhilltravel_manager/departure';
import type {
  AddTravelerForm,
  CancellationQuoteVO,
  OrderAmount,
  OrderTravelerVO,
  OrderVO
} from '@/api/boxhilltravel_manager/order/types';
import {
  addOrderTraveler,
  adjustOrderDates,
  changeOrderDeparture,
  changeOrderRoomArrangement,
  quoteCancellation,
  removeOrderTraveler,
  replaceOrderTraveler
} from '@/api/boxhilltravel_manager/order';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import { parseTime } from '@/utils/ruoyi';
import { useBoxhillI18n } from '../useBoxhillI18n';
import {
  departureUnitPrice,
  enoughSeats,
  isAmendable,
  isOddRoomShare,
  previewAddTraveller,
  previewChangeDeparture,
  previewRoomArrangement,
  type PricePreview,
  removalRoomCheck,
  singleRoomCount,
  singleRoomsUnavailable,
  travellerCount
} from './bookingChanges';

type Mode = 'replace' | 'departure' | 'add' | 'remove' | 'rooms' | 'dates';

const props = withDefaults(
  defineProps<{
    order: OrderVO;
    /** Traveller pre-selected for replace / remove (the one open in the detail view). */
    selectedTraveler?: OrderTravelerVO;
    variant?: 'desktop' | 'mobile';
    /** Formats an amount in the order's currency; the parent knows the currency dictionary. */
    formatMoney: (amount?: OrderAmount, currency?: string) => string;
  }>(),
  { variant: 'desktop', selectedTraveler: undefined }
);
const emit = defineEmits<{ changed: [] }>();

const { bt } = useBoxhillI18n();

const EDIT = 'boxhilltravel_manager:order:edit';
const REFUND = 'boxhilltravel_manager:order:refund';
const DEPARTURE_LIST = 'boxhilltravel_manager:departure:list';

/**
 * Each action needs the backend endpoint's own permission string. Removing a traveller issues a
 * refund, so the backend guards it (and its charge preview) with :refund, not :edit; changing
 * departure also needs to read the tour's other departures.
 */
const ACTIONS: { key: Mode; label: string; icon: any; perms: string[] }[] = [
  { key: 'replace', label: 'bcReplaceTraveller', icon: markRaw(Switch), perms: [EDIT] },
  { key: 'departure', label: 'bcChangeDeparture', icon: markRaw(Promotion), perms: [EDIT, DEPARTURE_LIST] },
  { key: 'add', label: 'bcAddTraveller', icon: markRaw(CirclePlus), perms: [EDIT] },
  { key: 'remove', label: 'bcRemoveTraveller', icon: markRaw(Remove), perms: [REFUND] },
  { key: 'rooms', label: 'bcChangeRooms', icon: markRaw(House), perms: [EDIT] },
  { key: 'dates', label: 'bcChangeDates', icon: markRaw(Calendar), perms: [EDIT] }
];

const visibleActions = computed(() => ACTIONS.filter(action => action.perms.every(perm => checkPermi([perm]))));
const anyAction = computed(() => visibleActions.value.length > 0);

const money = (amount?: OrderAmount) => props.formatMoney(amount, props.order.currency);
const signedMoney = (amount: number) => (amount > 0 ? '+' : amount < 0 ? '−' : '') + money(Math.abs(amount));
const day = (value?: string) => parseTime(value, '{y}-{m}-{d}') || '-';
const travellerFullName = (traveller: OrderTravelerVO) =>
  [traveller.firstName, traveller.middleName, traveller.lastName].filter(Boolean).join(' ');

const roomsSummary = (travellers: number, singles: number) => {
  const twin = Math.floor((travellers - singles) / 2);
  const share = isOddRoomShare(travellers, singles) ? 1 : 0;
  return bt('bcRoomsSummary', { single: singles, twin, share });
};

const outcomeText = (preview: PricePreview) => {
  if (preview.outcome === 'payLink') return bt('bcOutcomePayLink', { amount: money(preview.difference) });
  if (preview.outcome === 'refund') return bt('bcOutcomeRefund', { amount: money(Math.abs(preview.difference)) });
  return bt('bcOutcomeNone');
};

// ---- dialog state ----
const visible = ref(false);
const mode = ref<Mode>('replace');
const submitting = ref(false);

const dialogTitle = computed(() => bt(ACTIONS.find(action => action.key === mode.value)?.label || ''));

const travelerId = ref<string | number>();
const selectedForAction = computed(() => props.order.travelers?.find(traveller => traveller.id === travelerId.value));

const personFormRef = ref<ElFormInstance>();
const emptyPerson = (): AddTravelerForm => ({
  title: '',
  firstName: '',
  middleName: '',
  lastName: '',
  dateOfBirth: '',
  gender: '',
  email: '',
  phone: '',
  nationality: '',
  passportNumber: '',
  passportExpiryDate: ''
});
const personForm = ref<AddTravelerForm>(emptyPerson());
const required = (key: string) => [{ required: true, message: bt('bcRequired', { field: bt(key) }), trigger: 'blur' }];
const personRules = computed<FormRules<AddTravelerForm>>(() => ({
  firstName: required('firstName'),
  lastName: required('lastName'),
  dateOfBirth: required('birthDate'),
  nationality: required('nationality'),
  passportNumber: required('passportNo'),
  passportExpiryDate: required('expiry'),
  email: [{ type: 'email', message: bt('bcInvalidEmail'), trigger: 'blur' }]
}));

const departures = ref<DepartureVO[]>([]);
const departuresLoading = ref(false);
const newDepartureId = ref<string | number>();
const departureError = ref('');
const pickedDeparture = computed(() => departures.value.find(item => item.id === newDepartureId.value));

const removeRequestDate = ref('');
const removalQuote = ref<CancellationQuoteVO>();
const removalQuoteLoading = ref(false);
const removalQuoteError = ref('');
const removalRooms = computed(() => removalRoomCheck(props.order));

const singleRooms = ref(0);
const datesForm = ref<{ departureDate?: string; returnDate?: string }>({});
const datesError = computed(() => {
  const { departureDate, returnDate } = datesForm.value;
  if (departureDate && returnDate && returnDate < departureDate) return bt('bcReturnBeforeDeparture');
  return '';
});
const datesChanged = computed(
  () =>
    (datesForm.value.departureDate || '-') !== day(props.order.departureDate) ||
    (datesForm.value.returnDate || '-') !== day(props.order.returnDate)
);

const departureSelectable = (row: DepartureVO) =>
  String(row.id) !== String(props.order.departureId) && enoughSeats(row.availableCount, travellerCount(props.order));

const pickDeparture = (row?: DepartureVO) => {
  if (!row) return;
  if (!departureSelectable(row)) {
    departureError.value = bt('bcNotEnoughSeats', { count: travellerCount(props.order) });
    return;
  }
  departureError.value = '';
  newDepartureId.value = row.id;
};

const loadDepartures = async () => {
  departuresLoading.value = true;
  try {
    const res = await listDeparture({
      tourId: props.order.tourId,
      status: 1,
      fromDate: parseTime(new Date(), '{y}-{m}-{d}') || undefined,
      pageNum: 1,
      pageSize: 200
    });
    const rows: DepartureVO[] = res.data?.rows ?? [];
    // Another departure of the same tour, open for booking.
    departures.value = rows.filter(row => String(row.id) !== String(props.order.departureId) && Number(row.status) === 1);
  } finally {
    departuresLoading.value = false;
  }
};

const loadRemovalQuote = async () => {
  if (travellerCount(props.order) <= 1) return;
  removalQuoteLoading.value = true;
  removalQuoteError.value = '';
  try {
    const res = await quoteCancellation(props.order.id, {
      cancellingTravelerCount: 1,
      requestReceivedDate: removeRequestDate.value || undefined
    });
    removalQuote.value = res.data;
  } catch {
    removalQuote.value = undefined;
    removalQuoteError.value = bt('bcQuoteFailed');
  } finally {
    removalQuoteLoading.value = false;
  }
};

const preview = computed<PricePreview | undefined>(() => {
  if (mode.value === 'add') return previewAddTraveller(props.order);
  if (mode.value === 'rooms') {
    if (singleRoomsUnavailable(props.order, singleRooms.value)) return undefined;
    return previewRoomArrangement(props.order, singleRooms.value);
  }
  if (mode.value === 'departure' && pickedDeparture.value) return previewChangeDeparture(props.order, pickedDeparture.value);
  return undefined;
});

const canSubmit = computed(() => {
  switch (mode.value) {
    case 'replace':
      return travelerId.value != null;
    case 'add':
      return true;
    case 'departure':
      return pickedDeparture.value != null;
    case 'remove':
      return travelerId.value != null && travellerCount(props.order) > 1 && !removalQuoteLoading.value;
    case 'rooms':
      return singleRooms.value !== singleRoomCount(props.order) && !singleRoomsUnavailable(props.order, singleRooms.value);
    case 'dates':
      return datesChanged.value && !datesError.value;
    default:
      return false;
  }
});

const open = (key: Mode) => {
  mode.value = key;
  travelerId.value = props.selectedTraveler?.id ?? props.order.travelers?.[0]?.id;
  personForm.value = emptyPerson();
  newDepartureId.value = undefined;
  departureError.value = '';
  departures.value = [];
  removalQuote.value = undefined;
  removalQuoteError.value = '';
  removeRequestDate.value = parseTime(new Date(), '{y}-{m}-{d}') || '';
  singleRooms.value = singleRoomCount(props.order);
  datesForm.value = { departureDate: day(props.order.departureDate), returnDate: day(props.order.returnDate) };
  if (datesForm.value.departureDate === '-') datesForm.value.departureDate = undefined;
  if (datesForm.value.returnDate === '-') datesForm.value.returnDate = undefined;
  visible.value = true;
  if (key === 'departure') loadDepartures();
  if (key === 'remove') loadRemovalQuote();
};

const close = () => {
  visible.value = false;
};

/** What the confirm box says, per change. */
const confirmMessage = (): string => {
  const lines: string[] = [];
  const order = props.order;
  switch (mode.value) {
    case 'replace': {
      const old = selectedForAction.value;
      lines.push(
        bt('bcConfirmReplace', {
          old: old ? travellerFullName(old) : '-',
          new: `${personForm.value.firstName} ${personForm.value.lastName}`.trim()
        })
      );
      lines.push(bt('bcOutcomeNone'));
      break;
    }
    case 'add':
      lines.push(bt('bcConfirmAdd', { name: `${personForm.value.firstName} ${personForm.value.lastName}`.trim() }));
      break;
    case 'departure':
      lines.push(
        bt('bcConfirmDeparture', { from: day(order.departureDate), to: day(pickedDeparture.value?.departureDate) })
      );
      break;
    case 'remove': {
      const traveller = selectedForAction.value;
      lines.push(bt('bcConfirmRemove', { name: traveller ? travellerFullName(traveller) : '-' }));
      if (removalQuote.value) {
        lines.push(
          bt('bcConfirmRemoveCharge', {
            charge: money(removalQuote.value.totalCharge),
            refund: money(removalQuote.value.suggestedRefund)
          })
        );
      }
      if (removalRooms.value.oddRooms) lines.push(bt('bcOddRoomsWarning', { count: removalRooms.value.remaining }));
      break;
    }
    case 'rooms':
      lines.push(
        bt('bcConfirmRooms', {
          from: roomsSummary(travellerCount(order), singleRoomCount(order)),
          to: roomsSummary(travellerCount(order), singleRooms.value)
        })
      );
      break;
    case 'dates':
      lines.push(
        bt('bcConfirmDates', {
          from: `${day(order.departureDate)} → ${day(order.returnDate)}`,
          to: `${datesForm.value.departureDate || day(order.departureDate)} → ${datesForm.value.returnDate || day(order.returnDate)}`
        })
      );
      lines.push(bt('bcOutcomeNone'));
      break;
  }
  if (preview.value) {
    lines.push(`${bt('bcDifference')}: ${signedMoney(preview.value.difference)}`);
    lines.push(outcomeText(preview.value));
  }
  lines.push(bt('bcCustomerEmailed'));
  return lines.join('\n');
};

const send = async () => {
  const id = props.order.id;
  switch (mode.value) {
    case 'replace': {
      const old = selectedForAction.value!;
      const { gender: _gender, ...person } = personForm.value;
      await replaceOrderTraveler(id, old.id, { ...person, primaryTraveler: old.primaryTraveler });
      return 'bcReplaceSuccess';
    }
    case 'add':
      await addOrderTraveler(id, { ...personForm.value, gender: personForm.value.gender || undefined });
      return 'bcAddSuccess';
    case 'departure':
      await changeOrderDeparture(id, { newDepartureId: newDepartureId.value! });
      return 'bcDepartureSuccess';
    case 'remove':
      await removeOrderTraveler(id, travelerId.value!, { requestReceivedDate: removeRequestDate.value || undefined });
      return 'bcRemoveSuccess';
    case 'rooms':
      await changeOrderRoomArrangement(id, { singleRooms: singleRooms.value });
      return 'bcRoomsSuccess';
    case 'dates': {
      const body: { departureDate?: string; returnDate?: string } = {};
      if (datesForm.value.departureDate && datesForm.value.departureDate !== day(props.order.departureDate)) {
        body.departureDate = datesForm.value.departureDate;
      }
      if (datesForm.value.returnDate && datesForm.value.returnDate !== day(props.order.returnDate)) {
        body.returnDate = datesForm.value.returnDate;
      }
      await adjustOrderDates(id, body);
      return 'bcDatesSuccess';
    }
  }
};

const submit = async () => {
  if ((mode.value === 'replace' || mode.value === 'add') && personFormRef.value) {
    const valid = await personFormRef.value.validate().catch(() => false);
    if (!valid) return;
  }
  try {
    await ElMessageBox.confirm(confirmMessage(), dialogTitle.value, {
      type: mode.value === 'remove' ? 'warning' : 'info',
      confirmButtonText: bt('bcConfirmChange'),
      cancelButtonText: bt('cancel'),
      confirmButtonClass: mode.value === 'remove' ? 'el-button--danger' : undefined,
      customClass: 'booking-change-confirm'
    });
  } catch {
    return; // went back to the form
  }
  submitting.value = true;
  try {
    const successKey = await send();
    modal.msgSuccess(bt(successKey || 'bcSaved'));
    visible.value = false;
    emit('changed');
  } catch {
    // The request helper already shows the backend's message (e.g. not enough seats).
  } finally {
    submitting.value = false;
  }
};

defineExpose({ open });
</script>

<style lang="scss" scoped>
@use '@/views/mobile/workbench.scss';

.booking-change-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  .el-button + .el-button {
    margin-left: 0;
  }
}

.booking-change-note {
  margin: 8px 0 0;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.is-mobile .booking-change-note {
  margin-top: 10px;
}

.wb-action.danger {
  color: var(--el-color-danger);
}

.booking-change-error {
  margin: 8px 0 0;
  color: var(--el-color-danger);
  font-size: 13px;
}

.booking-change-preview {
  margin-top: 14px;
  padding: 12px 14px;
  border: 1px solid var(--el-border-color);
  border-radius: 6px;
  background: var(--el-fill-color-lighter);

  &.outcome-payLink {
    border-color: var(--el-color-warning-light-5);
    background: var(--el-color-warning-light-9);
  }

  &.outcome-refund {
    border-color: var(--el-color-success-light-5);
    background: var(--el-color-success-light-9);
  }

  .preview-row {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    line-height: 1.8;

    &.strong {
      font-weight: 600;
    }
  }

  .preview-outcome {
    margin: 6px 0 0;
    font-weight: 600;
  }

  .muted {
    margin: 4px 0 0;
    font-size: 12px;
  }
}

.muted {
  color: var(--el-text-color-secondary);
}
</style>

<style lang="scss">
.booking-change-confirm .el-message-box__message {
  white-space: pre-line;
}
</style>
