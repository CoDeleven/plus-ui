<template>
  <el-dialog
    :model-value="modelValue"
    :title="bt('replyToCustomer')"
    width="680px"
    class="contact-reply-dialog"
    append-to-body
    :close-on-click-modal="false"
    @update:model-value="emit('update:modelValue', $event)"
    @open="handleOpen"
  >
    <el-form v-if="message" label-position="top" class="reply-form" data-testid="contact-reply-form" @submit.prevent>
      <div class="reply-meta">
        <el-form-item :label="bt('replyTo')">
          <el-input :model-value="replyTo" readonly />
        </el-form-item>
        <el-form-item :label="bt('replySubject')">
          <el-input :model-value="subject" readonly data-testid="contact-reply-subject" />
          <div class="field-hint">{{ bt('replySubjectHint') }}</div>
        </el-form-item>
      </div>

      <el-form-item :label="bt('replyMessage')" required>
        <el-input
          ref="bodyRef"
          v-model="body"
          type="textarea"
          :rows="7"
          :placeholder="bt('replyMessagePlaceholder')"
          maxlength="4000"
          show-word-limit
          data-testid="contact-reply-body"
        />
      </el-form-item>

      <el-alert
        v-if="errorText"
        type="error"
        :title="errorText"
        :closable="false"
        show-icon
        class="reply-error"
        data-testid="contact-reply-error"
      />

      <div class="original-message">
        <div class="original-label">{{ bt('originalMessageQuoted') }}</div>
        <div class="original-meta">{{ originalMeta }}</div>
        <blockquote>{{ message.message || '-' }}</blockquote>
      </div>
    </el-form>

    <template #footer>
      <div class="dialog-footer">
        <el-button :disabled="sending" @click="emit('update:modelValue', false)">{{ bt('cancel') }}</el-button>
        <el-button
          type="primary"
          icon="Promotion"
          :loading="sending"
          data-testid="contact-reply-send"
          @click="handleSend"
        >
          {{ bt('sendReply') }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup name="ContactReplyDialog" lang="ts">
/**
 * Reply to a customer message from inside the admin. The backend sends the email from the
 * site mailbox, quotes the original message, saves the reply (sent or failed) and marks the
 * message as replied. Used by the Messages page, the home page dialog and the mobile workbench.
 */
import { computed, nextTick, ref } from 'vue';
import type { CustomerContactUsVO } from '@/api/boxhilltravel_manager/contact_us/types';
import { replyCustomerContactUs } from '@/api/boxhilltravel_manager/contact_us';
import modal from '@/plugins/modal';
import { parseTime } from '@/utils/ruoyi';
import { useBoxhillI18n } from '../useBoxhillI18n';
import { replyEmailSubject } from './contactView';

const props = defineProps<{ modelValue: boolean; message?: CustomerContactUsVO }>();
const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  /** Email sent: refresh the message and its reply history */
  (e: 'sent'): void;
  /** Email not sent: the backend still records the failed attempt in the history */
  (e: 'failed'): void;
}>();

const { bt } = useBoxhillI18n();
const body = ref('');
const sending = ref(false);
const errorText = ref('');
const bodyRef = ref<{ focus: () => void }>();
/** Draft kept per message, so closing by mistake (or a failed send) does not lose the text */
let draftFor: string | number | undefined;

const subject = computed(() => replyEmailSubject(props.message?.enquiryType));
const replyTo = computed(() => {
  const m = props.message;
  if (!m) return '';
  return m.fullName ? `${m.fullName} <${m.emailAddress}>` : m.emailAddress;
});
const originalMeta = computed(() => {
  const m = props.message;
  if (!m) return '';
  return [m.fullName, parseTime(m.createTime)].filter(Boolean).join(' · ');
});

const handleOpen = () => {
  errorText.value = '';
  if (draftFor !== props.message?.id) {
    body.value = '';
    draftFor = props.message?.id;
  }
  nextTick(() => bodyRef.value?.focus());
};

const handleSend = async () => {
  if (!props.message) return;
  const text = body.value.trim();
  if (!text) {
    modal.msgWarning(bt('replyRequired'));
    return;
  }
  sending.value = true;
  errorText.value = '';
  try {
    await replyCustomerContactUs(props.message.id, { replyBody: text });
    modal.msgSuccess(bt('replySentSuccess'));
    body.value = '';
    emit('sent');
    emit('update:modelValue', false);
  } catch {
    errorText.value = bt('replySendFailedRetry');
    emit('failed');
  } finally {
    sending.value = false;
  }
};
</script>

<style scoped>
.reply-meta {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 16px;
}

.field-hint {
  margin-top: 4px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--el-text-color-secondary);
}

.reply-error {
  margin-bottom: 16px;
}

.original-message {
  padding: 12px 14px;
  border-left: 3px solid var(--el-border-color);
  border-radius: 4px;
  background: var(--el-fill-color-light);
}

.original-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-regular);
}

.original-meta {
  margin-top: 2px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.original-message blockquote {
  margin: 8px 0 0;
  max-height: 200px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.6;
  color: var(--el-text-color-regular);
}

@media (max-width: 720px) {
  .reply-meta {
    grid-template-columns: 1fr;
  }
}
</style>

<style>
/* Phones and narrow windows: the dialog uses the screen width */
@media (max-width: 720px) {
  .contact-reply-dialog.el-dialog {
    width: calc(100vw - 24px) !important;
  }
}
</style>
