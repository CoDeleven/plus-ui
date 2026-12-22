<template>
  <el-drawer v-model="visible" size="760px" :title="detail ? detail.fullName || bt('tmEnquiry') : bt('tmEnquiry')" append-to-body destroy-on-close>
    <div v-loading="loading" class="enquiry-detail">
      <template v-if="detail">
        <div class="ed-head">
          <el-tag :type="statusTag(detail.pipelineStatus)" disable-transitions>{{ statusLabel(detail.pipelineStatus) }}</el-tag>
          <el-tag v-if="detail.enquiryCategory" type="info" effect="plain" disable-transitions>{{ bt(`tmCategory${detail.enquiryCategory}`) }}</el-tag>
          <el-tag type="info" effect="plain" disable-transitions data-testid="enquiry-source">{{ bt(`tmSource${source}`) }}</el-tag>
          <span class="bht-cell-sub">{{ bt('tmReceivedOn', { date: parseTime(detail.createTime, '{y}-{m}-{d} {h}:{i}') }) }}</span>
          <span class="ed-head-actions">
            <!-- Quick contact: they only open the mail app or WhatsApp, nothing is sent from the server -->
            <el-button v-if="emailHref" size="small" icon="Message" tag="a" :href="emailHref" data-testid="enquiry-email">{{ bt('tmEmailButton') }}</el-button>
            <el-button v-if="whatsapp" size="small" type="success" plain tag="a" :href="whatsapp" target="_blank" rel="noopener" data-testid="enquiry-whatsapp">WhatsApp</el-button>
            <el-button v-if="canEdit && statusMoves.length" type="primary" plain size="small" @click="openStatus">{{ bt('tmChangeStatus') }}</el-button>
          </span>
        </div>
        <el-alert
          v-if="detail.pipelineStatus === 'LOST'"
          type="error"
          :closable="false"
          class="mb-3"
          :title="bt('tmLostBecause', { reason: lostReasonLabel(detail.lostReason) })"
          :description="detail.lostNote || ''"
        />

        <el-alert v-if="partial" type="warning" show-icon :closable="false" class="mb-3" :title="bt('tmPartialDetail')" />

        <!-- Request -->
        <section class="ed-section">
          <h4>{{ bt('tmRequest') }}</h4>
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item :label="bt('tmDestination')">{{ detail.destination || parsed.destination || '-' }}</el-descriptions-item>
            <el-descriptions-item :label="bt('tmTourToCustomise')">{{ detail.tourName || parsed.tour || '-' }}</el-descriptions-item>
            <el-descriptions-item :label="bt('tmWhen')">{{ detail.travelWhen || parsed.when || '-' }}</el-descriptions-item>
            <el-descriptions-item :label="bt('tmStartDate')">{{ detail.startDate || '-' }}</el-descriptions-item>
            <el-descriptions-item :label="bt('tmTravellers')">{{ travellersLine }}</el-descriptions-item>
            <el-descriptions-item :label="bt('tmBudgetPp')">{{ detail.budgetPerPerson || parsed.budget || '-' }}</el-descriptions-item>
            <el-descriptions-item :label="bt('tmHotelLevelAsked')">{{ parsed.hotelLevel || '-' }}</el-descriptions-item>
            <el-descriptions-item :label="bt('tmTravelStyle')">{{ parsed.travelStyle || '-' }}</el-descriptions-item>
            <el-descriptions-item v-if="parsed.country" :label="bt('tmCountry')">{{ parsed.country }}</el-descriptions-item>
            <el-descriptions-item :label="bt('enquiryType')">{{ detail.enquiryType || '-' }}</el-descriptions-item>
            <el-descriptions-item :label="bt('tmSourcePage')">{{ detail.sourcePage || bt(`tmSource${source}`) }}</el-descriptions-item>
            <el-descriptions-item :label="bt('yourMessage')" :span="2">
              <div class="ed-message">{{ detail.message || '-' }}</div>
            </el-descriptions-item>
          </el-descriptions>
        </section>

        <!-- Contact -->
        <section class="ed-section">
          <h4>{{ bt('tmContact') }}</h4>
          <el-descriptions :column="2" border size="small">
            <el-descriptions-item :label="bt('emailAddress')">
              <a v-if="detail.emailAddress" :href="`mailto:${detail.emailAddress}`">{{ detail.emailAddress }}</a>
              <span v-else>-</span>
            </el-descriptions-item>
            <el-descriptions-item :label="bt('phoneNumber')">
              <span>{{ phoneShown || '-' }}</span>
              <a v-if="whatsapp" :href="whatsapp" target="_blank" rel="noopener" class="ml-2">WhatsApp</a>
            </el-descriptions-item>
            <el-descriptions-item :label="bt('tmReplyBy')">
              {{ detail.replyChannel ? channelLabel(detail.replyChannel) : parsed.preferredContact || '-' }}
              <span v-if="parsed.bestTime" class="bht-cell-sub"> · {{ parsed.bestTime }}</span>
            </el-descriptions-item>
            <el-descriptions-item :label="bt('tmCustomerAccount')">
              <el-link v-if="detail.customerUserId" type="primary" @click="openCustomer">{{ detail.customerName || detail.customerEmail || `#${detail.customerUserId}` }}</el-link>
              <span v-else class="bht-cell-sub">{{ bt('tmNoAccount') }}</span>
            </el-descriptions-item>
            <el-descriptions-item :label="bt('tmOrder')" :span="2">
              <el-link v-if="detail.orderNo" type="primary" @click="openOrder">{{ detail.orderNo }}</el-link>
              <span v-else class="bht-cell-sub">{{ bt('tmNoOrder') }}</span>
            </el-descriptions-item>
          </el-descriptions>
        </section>

        <!-- Pipeline -->
        <section class="ed-section">
          <h4>{{ bt('tmFollowUpSection') }}</h4>
          <div class="ed-grid">
            <label>{{ bt('assignedTo') }}</label>
            <div>
              <el-select v-if="canAssign" :model-value="detail.assigneeId" :placeholder="bt('tmUnassigned')" clearable filterable style="width: 220px" @change="changeAssignee">
                <el-option v-for="user in staffOptions" :key="user.userId" :label="user.nickName" :value="user.userId" />
              </el-select>
              <span v-else>{{ detail.assigneeName || bt('tmUnassigned') }}</span>
            </div>
            <label>{{ bt('tmNextFollowUp') }}</label>
            <div>
              <el-date-picker v-if="canEdit" v-model="followUp" type="date" value-format="YYYY-MM-DD" :placeholder="bt('tmPickDate')" style="width: 220px" @change="changeFollowUp" />
              <span v-else>{{ detail.nextFollowUp || '-' }}</span>
              <span v-if="isOverdue(detail.nextFollowUp, detail.pipelineStatus)" class="is-overdue ml-2">{{ bt('tmOverdue') }}</span>
            </div>
            <label>{{ bt('tmLastContact') }}</label>
            <div>{{ detail.lastContactTime ? parseTime(detail.lastContactTime, '{y}-{m}-{d} {h}:{i}') : '-' }}</div>
          </div>
        </section>

        <!-- Proposals -->
        <section v-if="canQueryProposal" class="ed-section">
          <div class="ed-section-head">
            <h4>{{ bt('tmProposals') }}</h4>
            <el-button v-if="canAddProposal" type="primary" plain size="small" icon="Plus" data-testid="enquiry-create-proposal" @click="openEditor()">{{ bt('tmNewProposal') }}</el-button>
            <span v-else-if="canAddPerm" class="bht-cell-sub" data-testid="enquiry-create-proposal-soon">{{ bt('tmNewProposalSoon') }}</span>
          </div>
          <p v-if="!detail.proposals?.length" class="bht-cell-sub">{{ bt('tmNoProposals') }}</p>
          <div v-for="proposal in detail.proposals" :key="proposal.id" class="ed-proposal">
            <div class="ed-proposal-head">
              <strong>{{ proposal.title }}</strong>
              <span class="bht-cell-sub">{{ proposal.proposalNo }}</span>
              <el-tag size="small" :type="versionTag(proposal.status)" disable-transitions>{{ proposalStatusLabel(proposal.status) }}</el-tag>
              <el-button link type="primary" class="ml-auto" @click="openEditor(proposal.id)">{{ bt('tmOpenEditor') }}</el-button>
            </div>
            <div class="ed-versions">
              <span v-for="version in proposal.versions" :key="version.id" class="ed-version">
                {{ bt('tmVersionN', { n: version.versionNo }) }}
                <el-tag size="small" :type="versionTag(version.status)" effect="plain" disable-transitions>{{ versionLabel(version.status) }}</el-tag>
                <span v-if="version.totalPrice" class="bht-cell-sub">{{ formatMoney(version.totalPrice, version.currency) }}</span>
              </span>
            </div>
          </div>
        </section>

        <!-- Conversation: the same replies as the Messages screen (same record), not a second inbox -->
        <section v-if="canReadReplies" class="ed-section" data-testid="enquiry-conversation">
          <div class="ed-section-head">
            <h4>{{ bt('tmConversation') }}</h4>
            <el-button v-if="canReply" size="small" type="primary" plain icon="Promotion" :disabled="!hasReplyEmail(detail.emailAddress)" @click="replyVisible = true">
              {{ bt('replyToCustomer') }}
            </el-button>
          </div>
          <p v-if="canReply && !hasReplyEmail(detail.emailAddress)" class="bht-cell-sub">{{ bt('replyNoEmail') }}</p>
          <contact-reply-history :replies="replies" :loading="repliesLoading" />
        </section>

        <!-- Activity -->
        <section class="ed-section">
          <h4>{{ bt('tmActivity') }}</h4>
          <div v-if="canEdit" class="ed-note-form">
            <el-radio-group v-model="noteForm.noteType" size="small">
              <el-radio-button v-for="type in NOTE_TYPES" :key="type" :value="type">{{ noteTypeLabel(type) }}</el-radio-button>
            </el-radio-group>
            <el-input v-model="noteForm.content" type="textarea" :autosize="{ minRows: 2, maxRows: 6 }" maxlength="2000" show-word-limit :placeholder="bt('tmNotePlaceholder')" />
            <div class="ed-note-actions">
              <span class="bht-cell-sub">{{ bt('tmNoteHint') }}</span>
              <el-button type="primary" size="small" :loading="savingNote" @click="addNote">{{ bt('tmAddNote') }}</el-button>
            </div>
          </div>
          <el-timeline v-if="timeline.length" class="ed-timeline">
            <el-timeline-item v-for="note in timeline" :key="note.id" :timestamp="`${parseTime(note.createTime, '{y}-{m}-{d} {h}:{i}')} · ${note.createByName || bt('tmSystem')}`" :type="noteColour(note.noteType)">
              <div class="ed-note">
                <el-tag size="small" effect="plain" :type="noteColour(note.noteType) || 'info'" disable-transitions>{{ noteTypeLabel(note.noteType) }}</el-tag>
                <span v-if="note.statusFrom || note.statusTo" class="bht-cell-sub">{{ statusLabel(note.statusFrom) }} → {{ statusLabel(note.statusTo) }}</span>
                <div class="ed-note-text">{{ note.content }}</div>
              </div>
            </el-timeline-item>
          </el-timeline>
          <p v-else class="bht-cell-sub">{{ bt('tmNoActivity') }}</p>
        </section>
      </template>
    </div>

    <contact-reply-dialog v-model="replyVisible" :message="replyMessage" @sent="loadReplies" @failed="loadReplies" />

    <!-- Change status -->
    <el-dialog v-model="statusVisible" :title="bt('tmChangeStatus')" width="480px" append-to-body>
      <el-form ref="statusFormRef" :model="statusForm" :rules="statusRules" label-position="top">
        <el-form-item :label="bt('tmNewStatus')" prop="status">
          <el-radio-group v-model="statusForm.status">
            <el-radio-button v-for="status in statusMoves" :key="status" :value="status">{{ statusLabel(status) }}</el-radio-button>
          </el-radio-group>
          <p class="bht-cell-sub mt-1">{{ bt('tmSystemStatusHint') }}</p>
        </el-form-item>
        <template v-if="statusForm.status === 'LOST'">
          <el-form-item :label="bt('tmLostReason')" prop="lostReason">
            <el-select v-model="statusForm.lostReason" :placeholder="bt('tmChooseReason')" style="width: 100%">
              <el-option v-for="reason in LOST_REASONS" :key="reason" :label="lostReasonLabel(reason)" :value="reason" />
            </el-select>
          </el-form-item>
          <el-form-item :label="bt('tmLostNote')" prop="lostNote">
            <el-input v-model="statusForm.lostNote" type="textarea" maxlength="500" show-word-limit :placeholder="bt('tmLostNotePlaceholder')" />
          </el-form-item>
        </template>
        <el-form-item :label="bt('tmStatusNote')" prop="note">
          <el-input v-model="statusForm.note" type="textarea" maxlength="2000" :placeholder="bt('tmStatusNotePlaceholder')" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="statusVisible = false">{{ bt('cancel') }}</el-button>
        <el-button type="primary" :loading="savingStatus" @click="submitStatus">{{ bt('confirm') }}</el-button>
      </template>
    </el-dialog>
  </el-drawer>
</template>

<script setup lang="ts">
import { getCustomerContactUs, listCustomerContactUsReplies } from '@/api/boxhilltravel_manager/contact_us';
import type { CustomerContactUsVO, HolidaysContactUsReplyVO } from '@/api/boxhilltravel_manager/contact_us/types';
import { addEnquiryNote, assignEnquiry, getEnquiry, updateEnquiry, updateEnquiryStatus } from '@/api/boxhilltravel_manager/enquiry';
import type { EnquiryDetailVO, EnquiryNoteForm, EnquiryStatus, EnquiryStatusForm, StaffOptionVO } from '@/api/boxhilltravel_manager/enquiry/types';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import { parseTime } from '@/utils/ruoyi';
import ContactReplyDialog from '../../contact_us/ContactReplyDialog.vue';
import ContactReplyHistory from '../../contact_us/ContactReplyHistory.vue';
import { hasReplyEmail, replyEmailSubject } from '../../contact_us/contactView';
import { whatsappLink } from '../../order/orderView';
import { enquirySource, mailtoLink, parseEnquiryMessage, whatsappNumberOf } from '../enquirySource';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { useMenuNav } from '../../useMenuNav';
import { ENQUIRY_STATUS_TAG, LOST_REASONS, NOTE_TYPES, PROPOSAL_CREATE_ENABLED, VERSION_STATUS_TAG, allowedStatusMoves, formatMoney, isOverdue } from '../tailorMade';
import { useTailorMadeLabels } from '../useTailorMadeLabels';

const props = defineProps<{ enquiryId?: string | number; staffOptions: StaffOptionVO[] }>();
const emit = defineEmits<{ changed: [] }>();
const visible = defineModel<boolean>({ default: false });

const { bt } = useBoxhillI18n();
const { statusLabel, versionLabel, proposalStatusLabel, lostReasonLabel, noteTypeLabel, channelLabel, travellersText } = useTailorMadeLabels();
const { openPage } = useMenuNav();
const router = useRouter();

const canEdit = checkPermi(['boxhilltravel_manager:enquiry:edit']);
const canAssign = checkPermi(['boxhilltravel_manager:enquiry:assign']);
const canQueryProposal = checkPermi(['boxhilltravel_manager:tm_proposal:query']);
const canAddPerm = checkPermi(['boxhilltravel_manager:tm_proposal:add']);
const canAddProposal = PROPOSAL_CREATE_ENABLED && canAddPerm;
const canReadReplies = checkPermi(['boxhilltravel_manager:contact_us:query']);
const canReply = checkPermi(['boxhilltravel_manager:contact_us:reply']);

const loading = ref(false);
const detail = ref<EnquiryDetailVO>();
/** True when only the Messages record could be loaded */
const partial = ref(false);

const load = async () => {
  if (!props.enquiryId) return;
  loading.value = true;
  try {
    try {
      detail.value = (await getEnquiry(props.enquiryId)).data;
      partial.value = false;
    } catch {
      // The enquiry detail failed (e.g. a server error on its proposals): show the same record from
      // Messages so staff can still read and answer it; proposals and activity are left out.
      const base = (await getCustomerContactUs(props.enquiryId)).data;
      detail.value = { ...(base as any), pipelineStatus: (base as any).pipelineStatus || 'NEW', notes: [], proposals: [] } as EnquiryDetailVO;
      partial.value = true;
    }
    if (canReadReplies) loadReplies();
  } finally {
    loading.value = false;
  }
};

watch(
  () => [visible.value, props.enquiryId],
  ([open]) => {
    if (open) {
      detail.value = undefined;
      replies.value = [];
      load();
    }
  },
  { immediate: true }
);

const refresh = async () => {
  await load();
  emit('changed');
};

/** Trip details the website wrote into the message (the forms have no columns for them yet) */
const parsed = computed(() => parseEnquiryMessage(detail.value?.message));
const source = computed(() => enquirySource(detail.value?.enquiryType, detail.value?.message));
const travellersLine = computed(() => {
  if (!detail.value) return '-';
  const { adults, children } = detail.value;
  if (!adults && !children) return parsed.value.travellers || '-';
  return travellersText(adults, children);
});
const phoneShown = computed(() => whatsappNumberOf(detail.value?.phoneNumber, parsed.value));
const whatsapp = computed(() => whatsappLink(phoneShown.value));
const emailHref = computed(() => mailtoLink(detail.value?.emailAddress, replyEmailSubject(detail.value?.enquiryType)));

/* ---------- conversation (replies saved by the Messages screen's reply endpoint) ---------- */
const replies = ref<HolidaysContactUsReplyVO[]>([]);
const repliesLoading = ref(false);
const replyVisible = ref(false);
const loadReplies = async () => {
  if (!detail.value) return;
  repliesLoading.value = true;
  try {
    replies.value = (await listCustomerContactUsReplies(detail.value.id)).data || [];
  } catch {
    replies.value = [];
  } finally {
    repliesLoading.value = false;
  }
};
/** The reply dialog takes a Messages record: the enquiry is the same row */
const replyMessage = computed(
  () =>
    detail.value &&
    ({
      id: detail.value.id,
      fullName: detail.value.fullName,
      emailAddress: detail.value.emailAddress,
      phoneNumber: detail.value.phoneNumber,
      enquiryType: detail.value.enquiryType,
      message: detail.value.message,
      createTime: detail.value.createTime
    } as unknown as CustomerContactUsVO)
);
/** Newest first */
const timeline = computed(() => (detail.value?.notes || []).toReversed());
const statusMoves = computed(() => allowedStatusMoves(detail.value?.pipelineStatus));

const statusTag = (status?: string) => ENQUIRY_STATUS_TAG[(status || 'NEW') as EnquiryStatus] || 'info';
const versionTag = (status?: string) => VERSION_STATUS_TAG[status || ''] || 'info';
const noteColour = (type?: string) => (({ STATUS: 'warning', SYSTEM: 'primary', CALL: 'success', WHATSAPP: 'success', EMAIL: 'primary' }) as Record<string, any>)[type || ''];

/* ---------- assign / follow-up ---------- */
/** Local copy for the picker: Element Plus only emits change with a two-way bound value */
const followUp = ref<string>();
watch(
  () => detail.value?.nextFollowUp,
  value => (followUp.value = value || undefined),
  { immediate: true }
);
const changeAssignee = async (value?: string | number) => {
  if (!detail.value) return;
  await assignEnquiry(detail.value.id, value || undefined);
  modal.msgSuccess(bt('tmAssigned'));
  refresh();
};

const changeFollowUp = async (value?: string) => {
  if (!detail.value) return;
  const d = detail.value;
  await updateEnquiry(d.id, {
    destination: d.destination,
    tourId: d.tourId,
    travelWhen: d.travelWhen,
    startDate: d.startDate,
    adults: d.adults,
    children: d.children,
    budgetPerPerson: d.budgetPerPerson,
    replyChannel: d.replyChannel,
    customerUserId: d.customerUserId,
    nextFollowUp: value || undefined
  });
  modal.msgSuccess(bt('tmSaved'));
  refresh();
};

/* ---------- notes ---------- */
const noteForm = reactive<EnquiryNoteForm>({ noteType: 'NOTE', content: '' });
const savingNote = ref(false);
const addNote = async () => {
  if (!detail.value) return;
  const content = noteForm.content.trim();
  if (!content) {
    modal.msgWarning(bt('tmNoteRequired'));
    return;
  }
  savingNote.value = true;
  try {
    await addEnquiryNote(detail.value.id, { noteType: noteForm.noteType, content });
    noteForm.content = '';
    modal.msgSuccess(bt('tmNoteAdded'));
    refresh();
  } finally {
    savingNote.value = false;
  }
};

/* ---------- status ---------- */
const statusVisible = ref(false);
const savingStatus = ref(false);
const statusFormRef = ref<ElFormInstance>();
const statusForm = reactive<EnquiryStatusForm>({ status: 'CONTACTED' });
const statusRules = computed(() => ({
  status: [{ required: true, message: bt('tmStatusRequired'), trigger: 'change' }],
  lostReason: [{ required: statusForm.status === 'LOST', message: bt('tmLostReasonRequired'), trigger: 'change' }],
  lostNote: [{ required: statusForm.status === 'LOST' && statusForm.lostReason === 'OTHER', message: bt('tmLostNoteRequired'), trigger: 'blur' }]
}));
// Switching the status changes the rules: show errors only after OK is pressed
watch(
  () => [statusForm.status, statusForm.lostReason],
  () => nextTick(() => statusFormRef.value?.clearValidate())
);
const openStatus = () => {
  Object.assign(statusForm, { status: statusMoves.value[0], lostReason: undefined, lostNote: '', note: '' });
  statusVisible.value = true;
  nextTick(() => statusFormRef.value?.clearValidate());
};
const submitStatus = async () => {
  if (!detail.value) return;
  const valid = await statusFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  savingStatus.value = true;
  try {
    const lost = statusForm.status === 'LOST';
    await updateEnquiryStatus(detail.value.id, {
      status: statusForm.status,
      lostReason: lost ? statusForm.lostReason : undefined,
      lostNote: lost ? statusForm.lostNote?.trim() || undefined : undefined,
      note: statusForm.note?.trim() || undefined
    });
    statusVisible.value = false;
    modal.msgSuccess(bt('tmStatusChanged'));
    refresh();
  } finally {
    savingStatus.value = false;
  }
};

/* ---------- links ---------- */
const openEditor = (proposalId?: string | number) => {
  if (!detail.value) return;
  visible.value = false;
  router.push({
    path: '/boxhilltravel_manager/enquiry/proposal',
    query: { enquiryId: String(detail.value.id), ...(proposalId ? { proposalId: String(proposalId) } : { create: '1' }) }
  });
};
const openOrder = () => detail.value?.orderNo && openPage('boxhilltravel_manager/order', { orderNo: detail.value.orderNo });
const openCustomer = () => detail.value?.customerUserId && openPage('boxhilltravel_manager/customer_user', { id: String(detail.value.customerUserId) });
</script>

<style scoped>
.enquiry-detail {
  min-height: 200px;
  padding: 0 4px 24px;
}

.ed-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.ed-head-actions {
  margin-left: auto;
}

.ed-section {
  margin-bottom: 20px;
}

.ed-section h4 {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.ed-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.ed-section-head h4 {
  margin: 0;
}

.ed-message {
  white-space: pre-wrap;
  word-break: break-word;
}

.ed-grid {
  display: grid;
  grid-template-columns: 140px 1fr;
  align-items: center;
  gap: 10px 12px;
  font-size: 13px;
}

.ed-grid label {
  color: var(--el-text-color-secondary);
}

.ed-proposal {
  padding: 10px 12px;
  margin-bottom: 8px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.ed-proposal-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ml-auto {
  margin-left: auto;
}

.ed-versions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 14px;
  margin-top: 6px;
  font-size: 12px;
}

.ed-version {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.ed-note-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 16px;
}

.ed-note-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ed-timeline {
  padding-left: 2px;
}

.ed-note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.ed-note-text {
  flex-basis: 100%;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 13px;
}

.is-overdue {
  color: var(--el-color-danger);
  font-weight: 500;
}
</style>
