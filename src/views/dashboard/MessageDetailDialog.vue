<template>
  <el-dialog
    :model-value="modelValue"
    :title="bt('homeMessageDetail')"
    width="680px"
    class="home-message-dialog"
    append-to-body
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <el-skeleton v-if="loading" animated :rows="5" />
    <div v-else-if="!item" class="message-error" data-testid="home-message-error">
      <span>{{ bt(forbidden ? 'mwNoAccess' : 'mwMessageNotFound') }}</span>
      <el-button v-if="!forbidden" @click="load">{{ bt('mwRetry') }}</el-button>
    </div>
    <div v-else class="message-detail" data-testid="home-message-detail">
      <div class="detail-header">
        <div class="detail-who">
          <h3>{{ enquirySender(item) }}</h3>
          <p v-if="item.enquiryType">{{ enquiryTypeLabel(item.enquiryType) }}</p>
        </div>
        <el-tag :type="isUnread ? 'warning' : 'info'">{{ isUnread ? bt('unread') : bt('read') }}</el-tag>
      </div>

      <div class="detail-actions">
        <el-button
          v-if="canReply"
          type="primary"
          icon="EditPen"
          :disabled="!hasReplyEmail(item.emailAddress)"
          data-testid="home-reply"
          @click="replyVisible = true"
        >
          {{ bt('reply') }}
        </el-button>
        <el-button
          v-if="whatsHref"
          tag="a"
          type="success"
          icon="ChatDotRound"
          :href="whatsHref"
          target="_blank"
          rel="noopener noreferrer"
          data-testid="home-reply-whatsapp"
        >
          {{ bt('openWhatsApp') }}
        </el-button>
        <el-button v-if="canEdit" :loading="saving" :icon="isUnread ? 'Check' : 'RefreshLeft'" data-testid="home-toggle-read" @click="toggleRead">
          {{ isUnread ? bt('mwMarkRead') : bt('mwMarkUnread') }}
        </el-button>
      </div>
      <p v-if="canReply && !hasReplyEmail(item.emailAddress)" class="muted">{{ bt('replyNoEmail') }}</p>
      <p v-if="item.phoneNumber && !whatsHref" class="muted">{{ bt('whatsappNeedsCountryCode') }}</p>

      <el-descriptions :column="2" border class="detail-fields">
        <el-descriptions-item :label="bt('fullName')">{{ item.fullName || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('enquiryType')">{{ enquiryTypeLabel(item.enquiryType) || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('emailAddress')">{{ item.emailAddress || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('phoneNumber')">{{ item.phoneNumber || '-' }}</el-descriptions-item>
        <el-descriptions-item :label="bt('mwReceived')" :span="2">{{ item.createTime || '-' }}</el-descriptions-item>
      </el-descriptions>

      <div class="message-box">{{ item.message }}</div>

      <contact-reply-history :replies="replies" :loading="repliesLoading" />
    </div>

    <contact-reply-dialog v-model="replyVisible" :message="item" @sent="handleReplyDone" @failed="handleReplyDone" />

    <template #footer>
      <el-button v-if="canList" link type="primary" data-testid="home-open-messages-page" @click="emit('open-page')">
        {{ bt('homeOpenMessagesPage') }}
      </el-button>
      <el-button @click="emit('update:modelValue', false)">{{ bt('close') }}</el-button>
    </template>
  </el-dialog>
</template>

<script setup name="HomeMessageDetailDialog" lang="ts">
/**
 * One customer message, opened from the home page's "Latest customer messages" card.
 * Shown on the home page itself (like the mobile workbench), so it never depends on the
 * backend menu. Same API calls as the Messages page and the mobile workbench.
 */
import { computed, ref, watch } from 'vue';
import type { CustomerContactUsVO, HolidaysContactUsReplyVO } from '@/api/boxhilltravel_manager/contact_us/types';
import { changeCustomerContactUsStatus, getCustomerContactUs, listCustomerContactUsReplies } from '@/api/boxhilltravel_manager/contact_us';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import ContactReplyDialog from '@/views/boxhilltravel_manager/contact_us/ContactReplyDialog.vue';
import ContactReplyHistory from '@/views/boxhilltravel_manager/contact_us/ContactReplyHistory.vue';
import { enquiryTypeKey, hasReplyEmail } from '@/views/boxhilltravel_manager/contact_us/contactView';
import { whatsappLink } from '@/views/boxhilltravel_manager/order/orderView';
import { useBoxhillI18n } from '@/views/boxhilltravel_manager/useBoxhillI18n';
import { ENQUIRY_UNREAD, enquirySender, isForbidden } from '@/views/dashboard/homeData';

const ENQUIRY_READ = 1;

const props = defineProps<{ modelValue: boolean; messageId?: string | number }>();
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  /** Read status changed: the home page refreshes its card and unread count */
  (e: 'changed', item: CustomerContactUsVO): void;
  /** "Open Messages page" */
  (e: 'open-page'): void;
}>();

const { bt } = useBoxhillI18n();
const canEdit = checkPermi(['boxhilltravel_manager:contact_us:edit']);
const canList = checkPermi(['boxhilltravel_manager:contact_us:list']);
const canReply = checkPermi(['boxhilltravel_manager:contact_us:reply']);

const item = ref<CustomerContactUsVO>();
const loading = ref(false);
const forbidden = ref(false);
const saving = ref(false);
const replyVisible = ref(false);
const replies = ref<HolidaysContactUsReplyVO[]>([]);
const repliesLoading = ref(false);

const isUnread = computed(() => item.value?.readStatus === ENQUIRY_UNREAD);
const whatsHref = computed(() => whatsappLink(item.value?.phoneNumber));

const enquiryTypeLabel = (type?: string) => {
  const key = enquiryTypeKey(type);
  return key ? bt(key) : type;
};

const load = async () => {
  if (props.messageId == null || props.messageId === '') return;
  loading.value = true;
  forbidden.value = false;
  try {
    const res = await getCustomerContactUs(props.messageId);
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
  emit('changed', res.data);
};

const toggleRead = async () => {
  if (!item.value) return;
  saving.value = true;
  try {
    await changeCustomerContactUsStatus({ id: item.value.id, readStatus: isUnread.value ? ENQUIRY_READ : ENQUIRY_UNREAD });
    modal.msgSuccess(bt('statusUpdateSuccess'));
    const res = await getCustomerContactUs(item.value.id);
    item.value = res.data;
    emit('changed', res.data);
  } finally {
    saving.value = false;
  }
};

watch(
  () => [props.modelValue, props.messageId] as const,
  ([open]) => {
    if (open) {
      item.value = undefined;
      replies.value = [];
      load();
    }
  },
  { immediate: true }
);
</script>

<style scoped>
.message-detail {
  display: grid;
  gap: 14px;
}

.detail-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.detail-who h3 {
  margin: 0;
  font-size: 18px;
  color: var(--el-text-color-primary);
}

.detail-who p {
  margin: 4px 0 0;
  color: var(--el-text-color-secondary);
}

.detail-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.detail-actions .el-button + .el-button {
  margin-left: 0;
}

.message-box {
  padding: 12px 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-primary);
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 320px;
  overflow: auto;
}

.message-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--el-text-color-secondary);
}

.muted {
  margin: -6px 0 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>

<style>
/* Phones and narrow windows: the dialog uses the screen width */
@media (max-width: 720px) {
  .home-message-dialog.el-dialog {
    width: calc(100vw - 24px) !important;
  }
}
</style>
