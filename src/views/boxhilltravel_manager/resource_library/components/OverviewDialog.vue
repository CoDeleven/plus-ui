<!--
  One-page overview of a quote for WhatsApp: preview, print / save as PDF, download as PNG.
  Shows category subtotals and totals per hotel level only (never line prices).
-->
<template>
  <el-dialog v-model="visible" :title="bt('ovTitle')" width="900px" append-to-body>
    <p class="bht-cell-sub ov-hint">{{ bt('ovHint') }}</p>
    <iframe ref="frameRef" class="ov-frame" :srcdoc="doc" :style="{ height: `${height + 20}px` }" @load="measure" />
    <template #footer>
      <el-button icon="Printer" @click="print">{{ bt('ovPrint') }}</el-button>
      <el-button type="primary" icon="Download" :loading="busy" @click="downloadPng">{{ bt('ovPng') }}</el-button>
      <el-button @click="visible = false">{{ bt('close') }}</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { type OverviewData, overviewDocument, overviewPng } from '../overview';

const { bt } = useBoxhillI18n();
const visible = ref(false);
const busy = ref(false);
const data = ref<OverviewData>();
const height = ref(900);
const frameRef = ref<HTMLIFrameElement>();
const doc = computed(() => (data.value ? overviewDocument(data.value) : ''));

const measure = () => {
  const body = frameRef.value?.contentDocument?.body?.firstElementChild as HTMLElement | null;
  if (body) height.value = Math.ceil(body.getBoundingClientRect().height);
};

const print = () => frameRef.value?.contentWindow?.print();

const downloadPng = async () => {
  if (!data.value) return;
  busy.value = true;
  try {
    const url = await overviewPng(data.value, height.value);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.value.title.replace(/[^\w一-龥-]+/g, '-')}.png`;
    a.click();
  } finally {
    busy.value = false;
  }
};

const open = (value: OverviewData) => {
  data.value = value;
  visible.value = true;
};

defineExpose({ open });
</script>

<style scoped>
.ov-hint {
  margin: 0 0 8px;
}

.ov-frame {
  width: 100%;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: #f3f4f6;
}
</style>
