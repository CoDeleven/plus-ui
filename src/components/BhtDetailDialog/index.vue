<template>
  <!--
    Centred detail window for a customer message or enquiry (owner feedback: no side panel).
    About 900px wide (at most 90vw), at most 85vh tall with the body scrolling inside; full screen on
    narrow screens. Esc and a click outside close it. Dialogs opened from inside (Reply, Change
    status) use append-to-body and stack on top.
  -->
  <el-dialog
    v-model="visible"
    class="bht-detail-dialog"
    :width="width"
    :fullscreen="narrow"
    :modal-class="narrow ? 'bht-detail-overlay--full' : ''"
    align-center
    append-to-body
    :destroy-on-close="destroyOnClose"
    close-on-click-modal
    close-on-press-escape
    :data-testid="testid"
    @closed="emit('closed')"
  >
    <template #header>
      <div class="bht-detail-dialog__header">
        <slot name="header">
          <span class="bht-detail-dialog__title">{{ title }}</span>
        </slot>
      </div>
    </template>
    <slot />
    <template #footer>
      <div class="bht-detail-dialog__footer">
        <div class="bht-detail-dialog__actions">
          <slot name="footer" />
        </div>
        <el-button data-testid="detail-dialog-close" @click="visible = false">{{ closeText }}</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup name="BhtDetailDialog" lang="ts">
import { useMediaQuery } from '@vueuse/core';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

withDefaults(defineProps<{ title?: string; width?: string; destroyOnClose?: boolean; testid?: string }>(), {
  title: '',
  width: '900px',
  destroyOnClose: true,
  testid: undefined
});
const emit = defineEmits<{ closed: [] }>();
const visible = defineModel<boolean>({ default: false });

/** Phones and small tablets: use the whole screen */
const narrow = useMediaQuery('(max-width: 767px)');
const { t } = useI18n();
const closeText = computed(() => t('boxhilltravelManager.text.close'));
</script>

<style lang="scss">
.el-dialog.bht-detail-dialog {
  display: flex;
  flex-direction: column;
  max-width: 90vw;
  max-height: 85vh;
  padding: 0;
  overflow: hidden;

  &.is-fullscreen {
    max-width: none;
    max-height: none;
    width: 100%;
    height: 100%;
    border-radius: 0;
  }

  .el-dialog__header {
    flex: none;
    padding: 16px 52px 14px 22px;
    margin: 0;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  .el-dialog__headerbtn {
    top: 6px;
    right: 6px;
  }

  .el-dialog__body {
    flex: 1 1 auto;
    min-height: 0;
    padding: 18px 22px;
    overflow-y: auto;
  }

  .el-dialog__footer {
    flex: none;
    padding: 12px 22px;
    border-top: 1px solid var(--el-border-color-lighter);
  }
}

/* The overlay keeps a 20px padding around centred dialogs: none when full screen */
.bht-detail-overlay--full .el-overlay-dialog {
  padding: 0;
}

.bht-detail-dialog__header {
  /* room for the close button */
  margin-right: 36px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  min-width: 0;
}

.bht-detail-dialog__title {
  font-size: 17px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.bht-detail-dialog__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.bht-detail-dialog__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;

  .el-button + .el-button {
    margin-left: 0;
  }
}
</style>
