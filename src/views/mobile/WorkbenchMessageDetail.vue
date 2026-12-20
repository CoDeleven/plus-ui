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
        <button v-if="canReplyByEmail" type="button" class="wb-action primary" data-testid="wb-reply" @click="replyVisible = true">
          <el-icon><EditPen /></el-icon>
          {{ bt('reply') }}
        </button>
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
      <p v-if="!canReplyByEmail && !whatsHref && !callHref" class="wb-note">{{ bt('mwNoContact') }}</p>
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

      <section class="wb-card wb-gap">
        <contact-reply-history :replies="replies" :loading="repliesLoading" />
      </section>

      <contact-reply-dialog v-model="replyVisible" :message="item" @sent="handleReplyDone" @failed="handleReplyDone" />
    </template>
  </div>
</template>

<script setup name="WorkbenchMessageDetail" lang="ts">
import { ChatDotRound, Check, EditPen, Phone, RefreshLeft } from '@element-plus/icons-vue';
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import type { CustomerContactUsVO, HolidaysContactUsReplyVO } from '@/api/boxhilltravel_manager/contact_us/types';
import { changeCustomerContactUsStatus, getCustomerContactUs, listCustomerContactUsReplies } from '@/api/boxhilltravel_manager/contact_us';
import modal from '@/plugins/modal';
import ContactReplyDialog from '@/views/boxhilltravel_manager/contact_us/ContactReplyDialog.vue';
import ContactReplyHistory from '@/views/boxhilltravel_manager/contact_us/ContactReplyHistory.vue';
import { hasReplyEmail } from '@/views/boxhilltravel_manager/contact_us/contactView';
import { whatsappLink } from '@/views/boxhilltravel_manager/order/orderView';
import { ENQUIRY_UNREAD, enquirySender, isForbidden } from '@/views/dashboard/homeData';
import { canDo, useWorkbench } from './useWorkbench';
import { telLink } from './workbenchData';

const ENQUIRY_READ = 1;

const { bt, enquiryTypeLabel } = useWorkbench();
const route = useRoute();
const canEdit = canDo('messageEdit');
const canReply = canDo('messageReply');

const item = ref<CustomerContactUsVO>();
const loading = ref(true);
const forbidden = ref(false);
const saving = ref(false);
const replyVisible = ref(false);
const replies = ref<HolidaysContactUsReplyVO[]>([]);
const repliesLoading = ref(false);

const isUnread = computed(() => item.value?.readStatus === ENQUIRY_UNREAD);
/** Reply inside the admin (same dialog as the desktop Messages page) */
const canReplyByEmail = computed(() => canReply && hasReplyEmail(item.value?.emailAddress));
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
    loadReplies(res.data.id);
  } catch (error) {
    forbidden.value = isForbidden(error);
    item.value = undefined;
  } finally {
    loading.value = false;
  }
};

const loadReplies = async (id: string | number) => {
  repliesLoading.value = true;
  try {
    const res = await listCustomerContactUsReplies(id);
    replies.value = res.data || [];
  } catch {
    replies.value = [];
  } finally {
    repliesLoading.value = false;
  }
};

/** After a send attempt: reload the message (the backend marks it replied) and its history */
const handleReplyDone = async () => {
  if (!item.value) return;
  const id = item.value.id;
  const [res] = await Promise.all([getCustomerContactUs(id), loadReplies(id)]);
  item.value = res.data;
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
