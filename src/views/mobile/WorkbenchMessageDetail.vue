<template>
  <div class="wb-page">
    <el-skeleton v-if="loading" animated :rows="6" />
    <div v-else-if="!item" class="wb-error">
      <span>{{ bt(forbidden ? 'mwNoAccess' : 'mwMessageNotFound') }}</span>
      <el-button v-if="!forbidden" @click="load">{{ bt('mwRetry') }}</el-button>
    </div>
    <template v-else>
      <section class="wb-card">
        <div class="wb-card-top">
          <p class="wb-card-title">{{ enquirySender(item) }}</p>
          <el-tag :type="isUnread ? 'warning' : 'info'" class="wb-tag">
            {{ isUnread ? bt('unread') : bt('read') }}
          </el-tag>
        </div>
        <p v-if="item.enquiryType" class="wb-card-sub">{{ enquiryTypeLabel(item.enquiryType) }}</p>
        <dl class="wb-rows wb-section">
          <div v-if="item.emailAddress">
            <dt>{{ bt('email') }}</dt>
            <dd>{{ item.emailAddress }}</dd>
          </div>
          <div v-if="item.phoneNumber">
            <dt>{{ bt('phone') }}</dt>
            <dd>{{ item.phoneNumber }}</dd>
          </div>
          <div>
            <dt>{{ bt('mwReceived') }}</dt>
            <dd>{{ item.createTime || '-' }}</dd>
          </div>
        </dl>
      </section>

      <section class="wb-card wb-gap">
        <p class="wb-pre">{{ item.message }}</p>
      </section>

      <div class="wb-actions">
        <a v-if="mailHref" class="wb-action primary" :href="mailHref" data-testid="wb-reply-email">
          <el-icon><Message /></el-icon>
          {{ bt('replyByEmail') }}
        </a>
        <a
          v-if="whatsHref"
          class="wb-action success"
          :href="whatsHref"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="wb-reply-whatsapp"
        >
          <el-icon><ChatDotRound /></el-icon>
          {{ bt('mwWhatsApp') }}
        </a>
        <a v-if="callHref" class="wb-action" :href="callHref">
          <el-icon><Phone /></el-icon>
          {{ bt('mwCall') }}
        </a>
      </div>
      <p v-if="!mailHref && !whatsHref && !callHref" class="wb-note">{{ bt('mwNoContact') }}</p>
      <p v-else-if="item.phoneNumber && !whatsHref" class="wb-note">{{ bt('whatsappNeedsCountryCode') }}</p>

      <div v-if="canEdit" class="wb-actions">
        <button type="button" class="wb-action" :disabled="saving" data-testid="wb-toggle-read" @click="toggleRead">
          <el-icon>
            <Check v-if="isUnread" />
            <RefreshLeft v-else />
          </el-icon>
          {{ isUnread ? bt('mwMarkRead') : bt('mwMarkUnread') }}
        </button>
      </div>
    </template>
  </div>
</template>

<script setup name="WorkbenchMessageDetail" lang="ts">
import { ChatDotRound, Check, Message, Phone, RefreshLeft } from '@element-plus/icons-vue';
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import type { CustomerContactUsVO } from '@/api/boxhilltravel_manager/contact_us/types';
import { changeCustomerContactUsStatus, getCustomerContactUs } from '@/api/boxhilltravel_manager/contact_us';
import modal from '@/plugins/modal';
import { replyMailto } from '@/views/boxhilltravel_manager/contact_us/contactView';
import { whatsappLink } from '@/views/boxhilltravel_manager/order/orderView';
import { ENQUIRY_UNREAD, enquirySender, isForbidden } from '@/views/dashboard/homeData';
import { canDo, useWorkbench } from './useWorkbench';
import { telLink } from './workbenchData';

const ENQUIRY_READ = 1;

const { bt, enquiryTypeLabel } = useWorkbench();
const route = useRoute();
const canEdit = canDo('messageEdit');

const item = ref<CustomerContactUsVO>();
const loading = ref(true);
const forbidden = ref(false);
const saving = ref(false);

const isUnread = computed(() => item.value?.readStatus === ENQUIRY_UNREAD);
/** Same subject as the desktop Messages page. */
const replySubject = (value: CustomerContactUsVO) =>
  value.enquiryType ? `Re: ${value.enquiryType} – BoxHillTravel` : 'Re: Your enquiry – BoxHillTravel';
const mailHref = computed(() => (item.value ? replyMailto(item.value.emailAddress, replySubject(item.value)) : ''));
const whatsHref = computed(() => whatsappLink(item.value?.phoneNumber));
const callHref = computed(() => telLink(item.value?.phoneNumber));

const load = async () => {
  if (!canDo('messageDetail')) {
    forbidden.value = true;
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const res = await getCustomerContactUs(String(route.params.id));
    item.value = res.data;
  } catch (error) {
    forbidden.value = isForbidden(error);
    item.value = undefined;
  } finally {
    loading.value = false;
  }
};

const toggleRead = async () => {
  if (!item.value) return;
  saving.value = true;
  try {
    await changeCustomerContactUsStatus({
      id: item.value.id,
      readStatus: isUnread.value ? ENQUIRY_READ : ENQUIRY_UNREAD
    });
    modal.msgSuccess(bt('statusUpdateSuccess'));
    const res = await getCustomerContactUs(item.value.id);
    item.value = res.data;
  } finally {
    saving.value = false;
  }
};

onMounted(load);
</script>

<style lang="scss" scoped>
@use './workbench.scss';

.wb-tag {
  flex: none;
}

.wb-gap {
  margin-top: 12px;
}
</style>
