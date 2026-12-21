<!--
  Supplier booking documents of an order, generated from the accepted cost sheet, the to-book list,
  the trip details and the final confirmation. Print / PDF or copy as text; status per document
  (not sent / sent / confirmed with a number) flows back into the to-book list and the progress.
-->
<template>
  <div v-loading="loading" class="sdoc">
    <div class="sdoc-head">
      <div>
        <h3>{{ bt('sdTitle') }}</h3>
        <span class="bht-cell-sub">{{ bt('sdHint') }}</span>
      </div>
      <el-button v-if="canSeeCost && snapshot" icon="Wallet" @click="expensesOpen = true">{{ bt('sdExpenses') }}</el-button>
    </div>
    <el-empty v-if="!loading && !snapshot" :image-size="60" :description="bt('sdNoSheet')" />
    <el-table v-else :data="docs" size="small" border class="data-table">
      <el-table-column :label="bt('sdDocument')" min-width="230">
        <template #default="{ row }">
          <strong>{{ bt(`sdType_${row.type}`) }}</strong>
          <span v-if="row.supplierLabel"> · {{ row.supplierLabel }}</span>
          <div v-if="contactLine(row)" class="bht-cell-sub">{{ contactLine(row) }}</div>
          <div v-else-if="['HOTEL', 'VEHICLE', 'GUIDE', 'RESTAURANT'].includes(row.type)" class="sdoc-warn">{{ bt('sdNoContact') }}</div>
        </template>
      </el-table-column>
      <el-table-column :label="bt('sdLanguage')" width="120">
        <template #default="{ row }">
          <el-select :model-value="langOf(row)" size="small" :disabled="!canEdit || row.type === 'WELCOME_SIGN'" @update:model-value="(v: DocLanguage) => setLanguage(row, v)">
            <el-option v-for="l in LANGS" :key="l" :label="bt(`sdLang_${l}`)" :value="l" />
          </el-select>
        </template>
      </el-table-column>
      <el-table-column :label="bt('status')" width="190">
        <template #default="{ row }">
          <template v-if="hasStatus(row)">
            <el-tag size="small" :type="STATUS_TAG[stateOf(row).status]">{{ bt(`sdStatus_${stateOf(row).status}`) }}</el-tag>
            <el-tag v-if="resend(row)" size="small" type="danger" effect="dark" class="sdoc-resend">{{ bt('sdNeedsResend') }}</el-tag>
            <div v-if="stateOf(row).sentAt" class="bht-cell-sub">{{ bt('sdSentOn', { at: stateOf(row).sentAt, who: stateOf(row).sentByName || '-' }) }}</div>
          </template>
          <span v-else class="bht-cell-sub">{{ bt('sdPrintOnly') }}</span>
        </template>
      </el-table-column>
      <el-table-column :label="bt('sdConfirmationNo')" width="130">
        <template #default="{ row }">{{ stateOf(row).confirmationNo || '-' }}</template>
      </el-table-column>
      <el-table-column :label="bt('action')" width="300">
        <template #default="{ row }">
          <div class="sdoc-actions">
            <el-button size="small" icon="View" @click="preview(row)">{{ bt('sdPreview') }}</el-button>
            <el-button size="small" icon="CopyDocument" @click="copy(row)">{{ bt('sdCopy') }}</el-button>
            <el-button size="small" icon="Printer" @click="print(row)">{{ bt('sdPrint') }}</el-button>
            <template v-if="canEdit && hasStatus(row)">
              <el-button v-if="stateOf(row).status === 'NOT_SENT' || resend(row)" size="small" type="warning" plain icon="Promotion" @click="setStatus(row, 'SENT')">
                {{ bt(resend(row) ? 'sdMarkResent' : 'sdMarkSent') }}
              </el-button>
              <el-button v-if="stateOf(row).status !== 'CONFIRMED' && row.bookingKeys.length" size="small" type="success" plain icon="CircleCheck" @click="confirmDoc(row)">{{ bt('sdMarkConfirmed') }}</el-button>
            </template>
          </div>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="previewOpen" :title="previewDoc ? bt(`sdType_${previewDoc.type}`) : ''" width="900px" append-to-body>
      <div v-if="previewDoc" class="sdoc-preview-bar">
        <el-radio-group :model-value="langOf(previewDoc)" size="small" :disabled="previewDoc.type === 'WELCOME_SIGN'" @update:model-value="(v: any) => setLanguage(previewDoc!, v)">
          <el-radio-button v-for="l in LANGS" :key="l" :value="l">{{ bt(`sdLang_${l}`) }}</el-radio-button>
        </el-radio-group>
        <el-switch v-if="previewDoc.hasPrice" :model-value="!!stateOf(previewDoc).showPrice" :active-text="bt('sdShowPrice')" :disabled="!canEdit" @update:model-value="(v: any) => setShowPrice(previewDoc!, !!v)" />
        <span class="bht-cell-sub">{{ bt('sdNoSellingPrice') }}</span>
        <span class="sdoc-right">
          <el-button size="small" icon="CopyDocument" @click="copy(previewDoc)">{{ bt('sdCopy') }}</el-button>
          <el-button size="small" icon="Printer" type="primary" @click="print(previewDoc)">{{ bt('sdPrint') }}</el-button>
        </span>
      </div>
      <!-- eslint-disable-next-line vue/no-v-html -- every value is escaped by docBodyHtml -->
      <div v-if="previewDoc" class="sdoc-paper" v-html="docBodyHtml(rendered(previewDoc))" />
    </el-dialog>

    <guide-expense-report v-if="snapshot && canSeeCost" v-model:visible="expensesOpen" :order-id="order.id" :snapshot="snapshot" />
  </div>
</template>

<script setup lang="ts">
import { ElMessageBox } from 'element-plus';
import type { OrderVO } from '@/api/boxhilltravel_manager/order/types';
import { getOrderCostSnapshot, listBookingItems } from '@/api/boxhilltravel_manager/order_ops';
import { buildBookingItems, mergeBookingItems } from '@/api/boxhilltravel_manager/order_ops/bookingItems';
import type { BookingItemVO, OrderCostSnapshotVO } from '@/api/boxhilltravel_manager/order_ops/types';
import { getOrderTrip } from '@/api/boxhilltravel_manager/order_trip';
import type { OrderTripVO } from '@/api/boxhilltravel_manager/order_trip/types';
import { listDocStates, saveDocState } from '@/api/boxhilltravel_manager/supplier_docs';
import { type DocContext, docBodyHtml, docToHtml, docToText, hasStatus, needsResend, planDocs, renderDoc } from '@/api/boxhilltravel_manager/supplier_docs/build';
import type { DocLanguage, DocStatus, SupplierDoc, SupplierDocStateVO } from '@/api/boxhilltravel_manager/supplier_docs/types';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import GuideExpenseReport from './GuideExpenseReport.vue';

const props = defineProps<{ order: OrderVO }>();
const emit = defineEmits<{ changed: [] }>();
const { bt } = useBoxhillI18n();
const canEdit = checkPermi(['boxhilltravel_manager:order:edit']);
const canSeeCost = checkPermi(['boxhilltravel_manager:resource:cost']);
const LANGS: DocLanguage[] = ['zh', 'en', 'vi'];
const STATUS_TAG: Record<DocStatus, 'info' | 'warning' | 'success'> = { NOT_SENT: 'info', SENT: 'warning', CONFIRMED: 'success' };

const loading = ref(false);
const snapshot = ref<OrderCostSnapshotVO | null>(null);
const items = ref<BookingItemVO[]>([]);
const trip = ref<OrderTripVO>();
const states = ref<SupplierDocStateVO[]>([]);
const previewOpen = ref(false);
const previewDoc = ref<SupplierDoc>();
const expensesOpen = ref(false);
const tt = (key: string, params?: Record<string, unknown>) => bt(key, params as Record<string, string | number>);

const load = async () => {
  loading.value = true;
  try {
    const [snap, saved, tripRes, stateRes] = await Promise.all([getOrderCostSnapshot(props.order.id), listBookingItems(props.order.id), getOrderTrip(props.order.id), listDocStates(props.order.id)]);
    snapshot.value = snap.data;
    const fresh = snap.data ? buildBookingItems(snap.data.days, snap.data.sheet, snap.data.acceptedLevel, tt) : [];
    items.value = mergeBookingItems(fresh, saved.data || []);
    trip.value = tripRes.data;
    states.value = stateRes.data || [];
  } finally {
    loading.value = false;
  }
};
watch(() => props.order.id, load, { immediate: true });
defineExpose({ reload: load });

const ctx = computed<DocContext>(() => {
  const travelers = (props.order.travelers || []).toSorted((a, b) => a.travelerNo - b.travelerNo);
  const name = (tr: (typeof travelers)[number]) => `${tr.firstName || ''} ${tr.lastName || ''}`.trim();
  return {
    order: {
      id: props.order.id,
      orderNo: props.order.orderNo,
      leadName: props.order.contactName || (travelers[0] ? name(travelers[0]) : ''),
      departureDate: props.order.departureDate,
      returnDate: props.order.returnDate,
      travellers: travelers.map(tr => ({ travelerNo: tr.travelerNo, name: name(tr), passportNumber: tr.passportNumber, nationality: tr.nationality }))
    },
    snapshot: snapshot.value,
    bookingItems: items.value,
    details: trip.value?.details || null,
    confirmation: trip.value?.confirmation || null,
    canSeeCost
  };
});
const docs = computed(() => planDocs(ctx.value));
const stateOf = (doc: SupplierDoc): SupplierDocStateVO => states.value.find(s => s.key === doc.key) || { key: doc.key, status: 'NOT_SENT' };
const langOf = (doc: SupplierDoc): DocLanguage => stateOf(doc).language || doc.defaultLanguage;
const resend = (doc: SupplierDoc) => !!stateOf(doc).needsResend || needsResend(doc, stateOf(doc));
const contactLine = (doc: SupplierDoc) =>
  [doc.contact.name, doc.contact.phone, doc.contact.wechat && `WeChat ${doc.contact.wechat}`, doc.contact.whatsapp && `WhatsApp ${doc.contact.whatsapp}`, doc.contact.email].filter(Boolean).join(' · ');
const rendered = (doc: SupplierDoc) => renderDoc(doc, ctx.value, langOf(doc), canSeeCost && !!stateOf(doc).showPrice);
const html = (doc: SupplierDoc) => docToHtml(rendered(doc), langOf(doc));

const save = async (doc: SupplierDoc, patch: Partial<SupplierDocStateVO>) => {
  const next = { ...stateOf(doc), ...patch };
  const res = await saveDocState(props.order.id, { ...next, bookingKeys: doc.bookingKeys, supplier: doc.contact.supplierName || doc.supplierLabel || undefined });
  states.value = [...states.value.filter(s => s.key !== doc.key), res.data || next];
};
const setLanguage = (doc: SupplierDoc, language: DocLanguage) => save(doc, { language });
const setShowPrice = (doc: SupplierDoc, showPrice: boolean) => save(doc, { showPrice });

const setStatus = async (doc: SupplierDoc, status: DocStatus) => {
  // Sending (again) records the data it was sent with
  await save(doc, { status: stateOf(doc).status === 'CONFIRMED' && status === 'SENT' ? 'CONFIRMED' : status, sentFingerprint: doc.fingerprint, needsResend: false });
  modal.msgSuccess(bt('sdStatusSaved'));
  emit('changed');
};
const confirmDoc = async (doc: SupplierDoc) => {
  const { value } = await ElMessageBox.prompt(bt('sdConfirmPrompt', { supplier: doc.supplierLabel || bt(`sdType_${doc.type}`) }), bt('sdMarkConfirmed'), {
    inputValue: stateOf(doc).confirmationNo,
    inputValidator: v => !!String(v || '').trim() || bt('sdConfirmRequired')
  });
  await save(doc, { status: 'CONFIRMED', confirmationNo: String(value).trim(), sentFingerprint: stateOf(doc).sentFingerprint || doc.fingerprint });
  modal.msgSuccess(bt('sdStatusSaved'));
  emit('changed');
};

const preview = (doc: SupplierDoc) => {
  previewDoc.value = doc;
  previewOpen.value = true;
};
const copy = async (doc: SupplierDoc) => {
  const text = docToText(rendered(doc));
  try {
    await navigator.clipboard.writeText(text);
    modal.msgSuccess(bt('sdCopied'));
  } catch {
    modal.alert(text);
  }
};
const print = (doc: SupplierDoc) => {
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(html(doc));
  win.document.close();
  win.focus();
  win.print();
};
</script>

<style scoped>
.sdoc-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.sdoc-head h3 {
  margin: 0 0 2px;
}

.sdoc-warn {
  font-size: 12px;
  color: var(--el-color-warning-dark-2);
}

.sdoc-resend {
  margin-left: 4px;
}

.sdoc-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.sdoc-actions :deep(.el-button) {
  margin: 0;
}

.sdoc-preview-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.sdoc-right {
  margin-left: auto;
}

.sdoc-paper {
  max-height: 600px;
  overflow: auto;
  padding: 16px 20px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: #fff;
  color: #222;
  font-size: 12px;
}

.sdoc-paper :deep(h3) {
  margin: 0 0 10px;
}

.sdoc-paper :deep(h4) {
  margin: 14px 0 6px;
}

.sdoc-paper :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 6px;
}

.sdoc-paper :deep(th),
.sdoc-paper :deep(td) {
  border: 1px solid #ccc;
  padding: 5px 6px;
  text-align: left;
  vertical-align: top;
}

.sdoc-paper :deep(thead th) {
  background: #eef4fb;
}

.sdoc-paper :deep(.fields th) {
  width: 160px;
  background: #f6f8fa;
}

.sdoc-paper :deep(ul) {
  padding-left: 18px;
}

.sdoc-paper :deep(.sign) {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 40px 0;
  text-align: center;
  border: 3px solid #2f6f73;
}

.sdoc-paper :deep(.sign .s0) {
  font-size: 22px;
  font-weight: 700;
  color: #2f6f73;
}

.sdoc-paper :deep(.sign .s1) {
  font-size: 26px;
  margin: 8px 0;
}

.sdoc-paper :deep(.sign .s2) {
  font-size: 52px;
  font-weight: 800;
  letter-spacing: 2px;
}

.sdoc-paper :deep(.sign .s3) {
  font-size: 22px;
  margin-top: 8px;
  color: #555;
}
</style>
