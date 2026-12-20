<template>
  <section class="reply-history" data-testid="contact-reply-history">
    <div class="history-head">
      <h4>{{ bt('replyHistory') }}</h4>
      <span v-if="replies.length" class="history-count">{{ bt('replyHistoryCount', { n: replies.length }) }}</span>
    </div>
    <div v-loading="loading">
      <p v-if="!replies.length" class="history-empty">{{ bt('noRepliesYet') }}</p>
      <ul v-else class="history-list">
        <li
          v-for="item in ordered"
          :key="item.id"
          class="history-item"
          :class="{ failed: isReplyFailed(item) }"
          data-testid="contact-reply-item"
        >
          <div class="history-item-head">
            <el-tag size="small" :type="isReplyFailed(item) ? 'danger' : 'success'" disable-transitions>
              {{ isReplyFailed(item) ? bt('replySendFailed') : bt('replyStatusSent') }}
            </el-tag>
            <span class="history-time">{{ parseTime(item.sentAt || item.createTime) || '-' }}</span>
            <span class="history-staff">{{ bt('replyByStaff', { name: item.createByName || '-' }) }}</span>
            <span v-if="item.sentTo" class="history-to">{{ bt('replyTo') }}: {{ item.sentTo }}</span>
          </div>
          <div class="history-body">{{ item.replyBody }}</div>
          <!-- The technical reason stays in a tooltip: it comes from the mail server, not in the admin's language -->
          <div v-if="isReplyFailed(item)" class="history-error" :title="item.errorMessage || undefined">
            {{ bt('replyNotDelivered') }}
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<script setup name="ContactReplyHistory" lang="ts">
/** Replies sent from the admin for one customer message: when, who, what, and whether it was sent. */
import { computed } from 'vue';
import type { HolidaysContactUsReplyVO } from '@/api/boxhilltravel_manager/contact_us/types';
import { parseTime } from '@/utils/ruoyi';
import { useBoxhillI18n } from '../useBoxhillI18n';
import { isReplyFailed, newestRepliesFirst } from './contactView';

const props = defineProps<{ replies: HolidaysContactUsReplyVO[]; loading?: boolean }>();
const { bt } = useBoxhillI18n();
const ordered = computed(() => newestRepliesFirst(props.replies));
</script>

<style scoped>
.history-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;
}

.history-head h4 {
  margin: 0;
  font-size: 14px;
}

.history-count,
.history-empty {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.history-empty {
  margin: 0;
  padding: 12px 14px;
  border: 1px dashed var(--el-border-color);
  border-radius: 4px;
}

.history-list {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.history-item {
  padding: 10px 14px;
  border: 1px solid var(--el-border-color-lighter);
  border-left: 3px solid var(--el-color-success);
  border-radius: 4px;
  background: var(--el-bg-color);
}

.history-item.failed {
  border-left-color: var(--el-color-danger);
  background: var(--el-color-danger-light-9);
}

.history-item-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.history-time {
  font-weight: 600;
  color: var(--el-text-color-regular);
}

.history-body {
  margin-top: 8px;
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.6;
  color: var(--el-text-color-primary);
}

.history-error {
  margin-top: 6px;
  font-size: 12px;
  color: var(--el-color-danger);
  word-break: break-word;
}
</style>
