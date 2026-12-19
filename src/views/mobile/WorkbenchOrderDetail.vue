<template>
  <div class="wb-page">
    <el-skeleton v-if="loading" animated :rows="8" />
    <div v-else-if="!order" class="wb-error">
      <span>{{ bt(forbidden ? 'mwNoAccess' : 'mwOrderNotFound') }}</span>
      <el-button v-if="!forbidden" @click="load">{{ bt('mwRetry') }}</el-button>
    </div>
    <template v-else>
      <!-- Summary -->
      <section class="wb-card">
        <div class="wb-card-top">
          <p class="wb-card-title">{{ order.tourName || '-' }}</p>
          <el-tag :type="orderStatusType(order.status)" class="wb-tag">{{ orderStatusLabel(order.status) }}</el-tag>
        </div>
        <p class="wb-card-sub">{{ order.orderNo }}</p>
        <dl class="wb-rows wb-section">
          <div>
            <dt>{{ bt('departure') }}</dt>
            <dd>{{ longDate(order.departureDate) }}</dd>
          </div>
          <div>
            <dt>{{ bt('return') }}</dt>
            <dd>{{ longDate(order.returnDate) }}</dd>
          </div>
          <div>
            <dt>{{ bt('travellers') }}</dt>
            <dd>{{ order.travelerCount ?? '-' }}</dd>
          </div>
        </dl>
        <div v-if="markState !== 'hidden' && canMark" class="wb-actions">
          <button
            type="button"
            class="wb-action primary"
            :disabled="marking"
            data-testid="wb-mark-traveled"
            @click="markTraveled"
          >
            <el-icon><CircleCheck /></el-icon>
            {{ bt('markTraveled') }}
          </button>
        </div>
      </section>

      <!-- Customer -->
      <h2 class="wb-h2">{{ bt('mwCustomer') }}</h2>
      <section class="wb-card">
        <p class="wb-card-title">{{ orderCustomer(order) }}</p>
        <dl class="wb-rows wb-section">
          <div v-if="email">
            <dt>{{ bt('email') }}</dt>
            <dd>{{ email }}</dd>
          </div>
          <div v-if="order.contactPhone">
            <dt>{{ bt('phone') }}</dt>
            <dd>{{ order.contactPhone }}</dd>
          </div>
          <div v-if="messaging">
            <dt>{{ messaging.label }}</dt>
            <dd data-testid="wb-messaging-id">{{ messaging.id }}</dd>
          </div>
          <div v-if="preferredContact">
            <dt>{{ bt('preferredContact') }}</dt>
            <dd data-testid="wb-preferred-contact">{{ preferredContact }}</dd>
          </div>
          <div v-if="address">
            <dt>{{ bt('address') }}</dt>
            <dd>{{ address }}</dd>
          </div>
        </dl>
        <div class="wb-actions">
          <a v-if="callHref" class="wb-action" :href="callHref" data-testid="wb-call">
            <el-icon><Phone /></el-icon>
            {{ bt('mwCall') }}
          </a>
          <a
            v-if="whatsHref"
            class="wb-action success"
            :href="whatsHref"
            target="_blank"
            rel="noopener noreferrer"
            data-testid="wb-whatsapp"
          >
            <el-icon><ChatDotRound /></el-icon>
            {{ bt('mwWhatsApp') }}
          </a>
          <a v-if="mailHref" class="wb-action" :href="mailHref" data-testid="wb-email">
            <el-icon><Message /></el-icon>
            {{ bt('mwEmail') }}
          </a>
        </div>
        <p v-if="order.contactPhone && !whatsHref" class="wb-note">{{ bt('whatsappNeedsCountryCode') }}</p>
      </section>

      <!-- Travellers -->
      <h2 class="wb-h2">{{ bt('travellers') }}</h2>
      <section class="wb-card">
        <p v-if="!order.travelers?.length" class="wb-muted">-</p>
        <ul v-else class="wb-people">
          <li v-for="traveller in order.travelers" :key="traveller.id">
            <div class="wb-person-name">
              {{ travellerName(traveller) }}
              <el-tag v-if="traveller.primaryTraveler" size="small" effect="plain">{{ bt('mwLeadTraveller') }}</el-tag>
            </div>
            <div class="wb-card-sub">
              <template v-if="traveller.passportNumber">
                {{ bt('passport') }} {{ maskPassport(traveller.passportNumber) }}
                <template v-if="traveller.passportExpiryDate">
                  · {{ bt('mwPassportExpires', { date: shortYearDate(traveller.passportExpiryDate) }) }}
                </template>
              </template>
              <template v-else>{{ bt('mwPassportNone') }}</template>
              <template v-if="traveller.nationality">· {{ traveller.nationality }}</template>
              <template v-if="traveller.gender">· {{ genderLabel(traveller.gender) }}</template>
            </div>
            <el-tag v-if="passportState(traveller) === 'missing'" size="small" type="danger" class="wb-person-flag">
              {{ bt('passportMissing') }}
            </el-tag>
            <el-tag
              v-else-if="passportState(traveller) === 'expiresSoon'"
              size="small"
              type="warning"
              class="wb-person-flag"
            >
              {{ bt('passportExpiresSoon') }}
            </el-tag>
          </li>
        </ul>
      </section>

      <!-- Booking changes (#137): same dialogs and permissions as the desktop order detail -->
      <template v-if="showBookingChanges">
        <h2 class="wb-h2">{{ bt('bookingChanges') }}</h2>
        <section class="wb-card" data-testid="wb-booking-changes">
          <BookingChanges :order="order" variant="mobile" :format-money="formatMoney" @changed="load" />
        </section>
      </template>

      <!-- Special requests -->
      <h2 class="wb-h2">{{ bt('mwSpecialRequests') }}</h2>
      <section class="wb-card">
        <p v-if="!order.remark && !order.extras?.length" class="wb-muted">{{ bt('mwNoSpecialRequests') }}</p>
        <p v-if="order.remark" class="wb-pre">{{ order.remark }}</p>
        <dl v-if="order.extras?.length" class="wb-rows" :class="{ 'wb-section': order.remark }">
          <div v-for="extra in order.extras" :key="extra.id">
            <dt>{{ extraLabel(extra) }}</dt>
            <dd>
              <template v-if="parseExtraDates(extra).requestedDate">
                {{ parseExtraDates(extra).requestedDate }} ·
              </template>
              {{ formatMoney(extra.amount, order.currency) }}
            </dd>
          </div>
        </dl>
      </section>

      <!-- Payment and refunds (read only: refunds are made on the desktop version) -->
      <h2 class="wb-h2">{{ bt('refundRecords') }}</h2>
      <section class="wb-card">
        <dl class="wb-rows">
          <div>
            <dt>{{ bt('mwPayment') }}</dt>
            <dd>{{ paymentStatusLabel(order.payment?.status) }}</dd>
          </div>
          <div>
            <dt>{{ bt('totalAmount') }}</dt>
            <dd>{{ formatMoney(order.totalAmount, order.currency) }}</dd>
          </div>
          <div>
            <dt>{{ bt('paidAmount') }}</dt>
            <dd>{{ formatMoney(order.paidAmount, order.currency) }}</dd>
          </div>
          <div v-if="Number(order.refundedAmount) > 0">
            <dt>{{ bt('refundedAmount') }}</dt>
            <dd>{{ formatMoney(order.refundedAmount, order.currency) }}</dd>
          </div>
          <div v-if="order.payment?.paidTime">
            <dt>{{ bt('paidTime') }}</dt>
            <dd>{{ order.payment.paidTime }}</dd>
          </div>
        </dl>
        <div class="wb-section">
          <p class="wb-section-title">{{ bt('mwRefunds') }}</p>
          <p v-if="!refunds.length" class="wb-muted">{{ bt('mwNoRefunds') }}</p>
          <ul v-else class="wb-people">
            <li v-for="refund in refunds" :key="refund.id">
              <div class="wb-person-name">
                {{ formatMoney(refund.amount, refund.currency || order.currency) }}
                <el-tag size="small" :type="refundStatusType(refund.status)">
                  {{ refundStatusLabel(refund.status) }}
                </el-tag>
              </div>
              <div class="wb-card-sub">
                {{ refund.createTime || '' }}
                <template v-if="refund.reason">· {{ refundReason(refund.reason) }}</template>
              </div>
            </li>
          </ul>
          <p class="wb-note">{{ bt('mwRefundsOnDesktop') }}</p>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup name="WorkbenchOrderDetail" lang="ts">
import { ChatDotRound, CircleCheck, Message, Phone } from '@element-plus/icons-vue';
import { ElMessageBox } from 'element-plus';
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import type { OrderExtraVO, OrderRefundVO, OrderTravelerVO, OrderVO } from '@/api/boxhilltravel_manager/order/types';
import { getOrder, listOrderRefunds, markOrderCompleted } from '@/api/boxhilltravel_manager/order';
import modal from '@/plugins/modal';
import { replyMailto } from '@/views/boxhilltravel_manager/contact_us/contactView';
import {
  extraTypeKey,
  genderLabel as genderText,
  markTraveledState,
  maskPassport,
  messagingContact,
  parseExtraDates,
  passportExpiryState,
  preferredContactLabel,
  refundReasonKey,
  whatsappLink
} from '@/views/boxhilltravel_manager/order/orderView';
import BookingChanges from '@/views/boxhilltravel_manager/order/BookingChanges.vue';
import { isAmendable } from '@/views/boxhilltravel_manager/order/bookingChanges';
import { checkPermi } from '@/utils/permission';
import { isForbidden } from '@/views/dashboard/homeData';
import { canDo, useWorkbench } from './useWorkbench';
import { orderCustomer, orderEmail, telLink, travellerName } from './workbenchData';

const {
  bt,
  orderStatusLabel,
  orderStatusType,
  paymentStatusLabel,
  refundStatusLabel,
  refundStatusType,
  formatMoney,
  longDate
} = useWorkbench();
const route = useRoute();

const order = ref<OrderVO>();
const refunds = ref<OrderRefundVO[]>([]);
const loading = ref(true);
const forbidden = ref(false);
const marking = ref(false);
const today = new Date();

const canMark = canDo('orderEdit');
const showBookingChanges = computed(
  () =>
    isAmendable(order.value) &&
    checkPermi(['boxhilltravel_manager:order:edit', 'boxhilltravel_manager:order:refund'])
);
const markState = computed(() => (order.value ? markTraveledState(order.value, today) : 'hidden'));

const email = computed(() => (order.value ? orderEmail(order.value) : ''));
const address = computed(() =>
  [
    order.value?.contactAddress,
    order.value?.contactCity,
    order.value?.contactRegion,
    order.value?.contactPostalCode,
    order.value?.contactCountry
  ]
    .filter(Boolean)
    .join(', ')
);
const callHref = computed(() => telLink(order.value?.contactPhone));
const genderLabel = (value?: string) => genderText(value, bt);
const messaging = computed(() => (order.value ? messagingContact(order.value, bt) : undefined));
const preferredContact = computed(() => (order.value ? preferredContactLabel(order.value, bt) : ''));
// The customer's WhatsApp ID wins over the phone number when they gave one (holidays#78).
const whatsHref = computed(() => messaging.value?.link || whatsappLink(order.value?.contactPhone));
const mailHref = computed(() =>
  replyMailto(email.value, order.value ? `${order.value.orderNo} – ${order.value.tourName} – BoxHillTravel` : undefined)
);

const passportState = (traveller: OrderTravelerVO) =>
  passportExpiryState(traveller.passportExpiryDate, order.value?.returnDate, order.value?.departureDate);

const shortYearDate = (value?: string) => String(value ?? '').slice(0, 10);

const extraLabel = (extra: OrderExtraVO) => {
  const key = extraTypeKey(extra.extraType);
  return key ? bt(key) : extra.title || extra.extraType || '-';
};

const refundReason = (reason?: string) => {
  const key = refundReasonKey(reason);
  return key ? bt(key) : reason;
};

const load = async () => {
  if (!canDo('orderDetail')) {
    forbidden.value = true;
    loading.value = false;
    return;
  }
  loading.value = true;
  const id = String(route.params.id);
  try {
    const [orderRes, refundRes] = await Promise.allSettled([getOrder(id), listOrderRefunds(id)]);
    if (orderRes.status === 'rejected') {
      forbidden.value = isForbidden(orderRes.reason);
      order.value = undefined;
      return;
    }
    order.value = orderRes.value.data;
    refunds.value = refundRes.status === 'fulfilled' ? refundRes.value.data || [] : order.value?.refunds || [];
  } finally {
    loading.value = false;
  }
};

/** Same guard and wording as the desktop order list. */
const markTraveled = async () => {
  const current = order.value;
  if (!current) return;
  const state = markTraveledState(current, today);
  if (state === 'hidden') return;
  try {
    if (state === 'noDate') {
      await ElMessageBox.confirm(bt('confirmMarkTraveledNoDate', { orderNo: current.orderNo }), bt('markTraveled'), {
        type: 'warning',
        confirmButtonText: bt('markTraveledAnyway'),
        cancelButtonText: bt('cancel'),
        confirmButtonClass: 'el-button--danger'
      });
    } else {
      await modal.confirm(
        bt('confirmMarkTraveledDated', { orderNo: current.orderNo, date: shortYearDate(current.returnDate) })
      );
    }
  } catch {
    return; // cancelled
  }
  marking.value = true;
  try {
    await markOrderCompleted(current.id);
    modal.msgSuccess(bt('markedAsTraveled'));
    await load();
  } finally {
    marking.value = false;
  }
};

onMounted(load);
</script>

<style lang="scss" scoped>
@use './workbench.scss';

.wb-h2 {
  margin-top: 18px;
}

.wb-tag {
  flex: none;
}

.wb-people {
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    padding: 10px 0;
    border-top: 1px solid var(--wb-line);

    &:first-child {
      border-top: 0;
      padding-top: 0;
    }

    &:last-child {
      padding-bottom: 0;
    }
  }
}

.wb-person-name {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-weight: 600;
}

.wb-person-flag {
  margin-top: 6px;
}
</style>
