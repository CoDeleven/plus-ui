<template>
  <section class="ed-section crm-panel" data-testid="crm-panel">
    <!-- Customer follow-up (CRM): source, channel, chat link, quote and result fields, group matching -->
    <div class="crm-head">
      <h4>{{ bt('crmSection') }}</h4>
      <el-tag v-if="enquiry.importBatch" size="small" type="info" effect="plain" disable-transitions>{{ bt('crmImported') }}</el-tag>
      <el-button v-if="chatHref" class="ml-auto" size="small" type="success" plain tag="a" :href="chatHref" target="_blank" rel="noopener noreferrer" data-testid="crm-open-chat">
        {{ bt('crmOpenChat') }}
      </el-button>
    </div>

    <!-- Batch 1: first reply and follow-up cadence (day 1, 3, 7, 14) with ready-made messages -->
    <div class="crm-cadence" data-testid="crm-cadence">
      <div class="crm-cadence-facts">
        <span>
          <span class="bht-cell-sub">{{ bt('crmFirstReplyTime') }}:</span>
          <strong v-if="replyHours !== undefined" :class="{ 'is-slow': replyHours > 24 }">{{ durationText(replyHours) }}</strong>
          <span v-else class="bht-cell-sub">{{ bt('crmNotYet') }}</span>
        </span>
        <span v-if="enquiry.autoReplySentAt" class="bht-cell-sub">{{ bt('crmAutoReplySent', { time: enquiry.autoReplySentAt.slice(0, 16) }) }}</span>
        <span v-if="isOpenNow">
          <span class="bht-cell-sub">{{ bt('crmCadence') }}:</span>
          <strong>{{ bt('crmCadenceStep', { n: followUps, total: CADENCE_STEPS }) }}</strong>
          <span v-if="nextCadence" class="bht-cell-sub"> · {{ bt('crmCadenceNext', { date: nextCadence }) }}</span>
        </span>
        <span v-if="enquiry.depositPaidDate || enquiry.balanceDueDate">
          <span class="bht-cell-sub">{{ bt('crmDepositPaid') }}:</span> {{ enquiry.depositPaidDate || '-' }}
          <span class="bht-cell-sub ml-2">{{ bt('crmBalanceDue') }}:</span>
          <span :class="{ 'is-overdue': balanceDueSoon }">{{ enquiry.balanceDueDate || '-' }}</span>
        </span>
      </div>

      <el-alert v-if="askLost" type="warning" show-icon :closable="false" class="mb-2" :title="bt('crmAskLost')" data-testid="crm-ask-lost">
        <el-button v-if="canEdit" size="small" type="danger" plain :loading="markingLost" data-testid="crm-mark-lost" @click="markLostNoResponse">{{ bt('crmMarkLostNoResponse') }}</el-button>
      </el-alert>

      <div v-if="isOpenNow" class="crm-template">
        <div class="crm-template-head">
          <strong>{{ template.step === 0 ? bt('crmTemplateFirst') : bt('crmTemplateStep', { n: template.step, day: template.day }) }}</strong>
          <span class="bht-cell-sub">{{ bt('crmTemplateHint') }}</span>
        </div>
        <div class="crm-template-text" data-testid="crm-template-text">{{ templateText }}</div>
        <div class="crm-template-actions">
          <el-button size="small" icon="DocumentCopy" data-testid="crm-copy-message" @click="copy(templateText)">{{ bt('crmCopyMessage') }}</el-button>
          <el-button size="small" icon="DocumentCopy" @click="copy(templateSubject)">{{ bt('crmCopySubject') }}</el-button>
          <template v-if="canEdit">
            <el-select v-model="followUpChannel" size="small" style="width: 130px" class="ml-auto">
              <el-option v-for="code in CONTACT_METHODS" :key="code" :label="crmChannelLabel(code)" :value="code" />
            </el-select>
            <el-button size="small" type="primary" :loading="logging" :disabled="followUps >= CADENCE_STEPS" data-testid="crm-follow-up-sent" @click="logFollowUp(false)">
              {{ followUps === 0 && !enquiry.firstReplyTime ? bt('crmFirstReplySent') : bt('crmFollowUpSent') }}
            </el-button>
            <el-button size="small" type="success" plain :loading="logging" data-testid="crm-customer-replied" @click="logFollowUp(true)">{{ bt('crmCustomerReplied') }}</el-button>
          </template>
        </div>
      </div>
    </div>

    <el-form :model="form" label-width="150px" size="small" class="crm-form" :disabled="!canEdit">
      <div class="crm-grid">
        <el-form-item :label="bt('crmSource')">
          <el-select v-model="form.leadSource" style="width: 100%">
            <el-option v-for="code in LEAD_SOURCES" :key="code" :label="sourceLabel(code)" :value="code" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('crmCampaign')">
          <el-input v-model="form.campaign" :placeholder="bt('crmCampaignPlaceholder')" maxlength="80" clearable />
        </el-form-item>
        <el-form-item :label="bt('crmChannel')">
          <el-select v-model="form.replyChannel" clearable style="width: 100%">
            <el-option v-for="code in CRM_CHANNELS" :key="code" :label="crmChannelLabel(code)" :value="code" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('crmFirstContact')">
          <el-date-picker v-model="form.firstContactDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item :label="bt('crmNationality')">
          <el-select v-model="form.nationality" filterable clearable style="width: 100%">
            <el-option v-for="c in countries" :key="c.code" :label="c.name" :value="c.code" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('crmResidence')">
          <el-select v-model="form.country" filterable clearable style="width: 100%">
            <el-option v-for="c in countries" :key="c.code" :label="c.name" :value="c.code" />
          </el-select>
          <span v-if="localTime" class="bht-cell-sub">{{ bt('crmLocalTime', { time: localTime }) }}</span>
        </el-form-item>
        <el-form-item :label="bt('crmBudgetRange')">
          <el-select v-model="form.budgetRange" clearable style="width: 100%">
            <el-option v-for="code in BUDGET_RANGES" :key="code" :label="bt(`crmBudget${code}`)" :value="code" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('crmPreferredContact')">
          <el-select v-model="form.preferredContactMethod" clearable style="width: 100%">
            <el-option v-for="code in CONTACT_METHODS" :key="code" :label="crmChannelLabel(code)" :value="code" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('crmChatUrl')" class="crm-span-2">
          <el-input v-model="form.chatUrl" :placeholder="bt('crmChatUrlPlaceholder')" maxlength="500" clearable />
        </el-form-item>
        <el-form-item :label="bt('crmQuoteSent')">
          <el-date-picker v-model="form.quoteSentDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item :label="bt('crmFinalPrice')">
          <el-input-number v-model="form.finalPriceUsd" :min="0" :step="100" :controls="false" style="width: 100%" />
          <span class="bht-cell-sub">{{ bt('crmFinalPriceAuto') }}</span>
        </el-form-item>
        <el-form-item :label="bt('crmQuotedPrice')" class="crm-span-2">
          <el-input v-model="form.quotedPriceText" type="textarea" :autosize="{ minRows: 1, maxRows: 4 }" maxlength="500" :placeholder="bt('crmQuotedPriceHint')" />
        </el-form-item>
        <el-form-item :label="bt('crmTripRequirements')" class="crm-span-2">
          <el-input v-model="form.tripRequirements" type="textarea" :autosize="{ minRows: 1, maxRows: 4 }" maxlength="1000" />
        </el-form-item>
        <el-form-item :label="bt('crmConfirmedDeparture')">
          <el-date-picker v-model="form.confirmedDepartureDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item :label="bt('crmOpenToGroup')">
          <el-switch v-model="form.openToGroup" data-testid="crm-open-to-group" />
        </el-form-item>
        <el-form-item :label="bt('crmGroupCode')">
          <el-input v-model="form.groupCode" maxlength="40" clearable />
        </el-form-item>
      </div>
      <div v-if="canEdit" class="crm-actions">
        <el-button type="primary" plain :loading="saving" :disabled="!dirty" data-testid="crm-save" @click="save">{{ bt('crmSave') }}</el-button>
      </div>
    </el-form>

    <!-- Group matching -->
    <div class="crm-matches" data-testid="crm-matches">
      <h5>{{ bt('crmMatchesTitle') }}</h5>
      <p class="bht-cell-sub">{{ bt('crmMatchesHint') }}</p>
      <p v-if="!hasTripKey" class="bht-cell-sub">{{ bt('crmMatchesNoDates') }}</p>
      <template v-else>
        <el-table v-loading="matchesLoading" :data="matches" size="small" border :tree-props="{ children: 'noTreeChildren' }">
          <template #empty>{{ bt('crmMatchesNone') }}</template>
          <el-table-column :label="bt('tmCustomer')" min-width="150">
            <template #default="{ row }">
              <a class="bht-cell-main" @click.prevent="emit('open', row.id)">{{ row.fullName }}</a>
            </template>
          </el-table-column>
          <el-table-column :label="bt('tmTrip')" min-width="190">
            <template #default="{ row }">{{ [row.tourName || row.destination, row.travelWhen].filter(Boolean).join(' · ') }}</template>
          </el-table-column>
          <el-table-column :label="bt('tmTravellers')" width="80" align="center">
            <template #default="{ row }">{{ (row.adults || 0) + (row.children || 0) || '-' }}</template>
          </el-table-column>
          <el-table-column :label="bt('status')" width="130">
            <template #default="{ row }">{{ statusLabel(row.pipelineStatus) }}</template>
          </el-table-column>
          <el-table-column :label="bt('crmOpenToGroup')" width="110" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.openToGroup" size="small" type="success" disable-transitions>✓</el-tag>
              <span v-else class="bht-cell-sub">-</span>
            </template>
          </el-table-column>
          <el-table-column :label="bt('assignedTo')" width="120">
            <template #default="{ row }">{{ row.assigneeName || bt('tmUnassigned') }}</template>
          </el-table-column>
        </el-table>
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import { getEnquiryGroupMatches, logEnquiryFollowUp, updateEnquiry, updateEnquiryStatus } from '@/api/boxhilltravel_manager/enquiry';
import type { EnquiryDetailVO, EnquiryListVO, EnquiryUpdateForm } from '@/api/boxhilltravel_manager/enquiry/types';
import modal from '@/plugins/modal';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { useTailorMadeLabels } from '../useTailorMadeLabels';
import { useI18n } from 'vue-i18n';
import { todayText } from '../tailorMade';
import {
  BUDGET_RANGES,
  CADENCE_STEPS,
  CONTACT_METHODS,
  CRM_CHANNELS,
  LEAD_SOURCES,
  cadenceNextDate,
  countryOptions,
  durationText,
  firstReplyHours,
  isOpen,
  localTimeIn,
  safeChatUrl,
  suggestLostNoResponse
} from './crm';
import { fillTemplate, templateFor } from './templates';

const props = defineProps<{ enquiry: EnquiryDetailVO; canEdit: boolean }>();
const emit = defineEmits<{ saved: []; open: [id: string | number] }>();

const { bt } = useBoxhillI18n();
const { statusLabel, sourceLabel, crmChannelLabel } = useTailorMadeLabels();

const FIELDS = [
  'leadSource',
  'campaign',
  'replyChannel',
  'firstContactDate',
  'chatUrl',
  'quoteSentDate',
  'finalPriceUsd',
  'quotedPriceText',
  'tripRequirements',
  'confirmedDepartureDate',
  'openToGroup',
  'groupCode',
  'nationality',
  'country',
  'budgetRange',
  'preferredContactMethod'
] as const;
type CrmForm = Pick<EnquiryUpdateForm, (typeof FIELDS)[number]>;

const pick = (source: EnquiryDetailVO): CrmForm => {
  const out: Record<string, unknown> = {};
  FIELDS.forEach(key => (out[key] = (source as any)[key] ?? (key === 'openToGroup' ? false : key === 'leadSource' ? 'UNKNOWN' : undefined)));
  return out as CrmForm;
};

const form = ref<CrmForm>(pick(props.enquiry));
const original = ref(JSON.stringify(form.value));
watch(
  () => props.enquiry,
  value => {
    form.value = pick(value);
    original.value = JSON.stringify(form.value);
  }
);
const dirty = computed(() => JSON.stringify(form.value) !== original.value);
const chatHref = computed(() => safeChatUrl(props.enquiry.chatUrl));

const saving = ref(false);
const save = async () => {
  saving.value = true;
  try {
    await updateEnquiry(props.enquiry.id, { ...form.value, chatUrl: form.value.chatUrl ? safeChatUrl(form.value.chatUrl) || form.value.chatUrl : undefined });
    original.value = JSON.stringify(form.value);
    modal.msgSuccess(bt('crmSaved'));
    emit('saved');
  } finally {
    saving.value = false;
  }
};

/* ---------- batch 1: first reply, cadence, templates ---------- */
const { locale } = useI18n();
const countries = computed(() => countryOptions(String(locale.value).startsWith('zh') ? 'zh' : 'en'));
const isOpenNow = computed(() => isOpen(props.enquiry.pipelineStatus));
const followUps = computed(() => Number(props.enquiry.followUpCount) || 0);
const replyHours = computed(() => firstReplyHours(props.enquiry.createTime, props.enquiry.firstReplyTime));
const nextCadence = computed(() => cadenceNextDate(props.enquiry));
const askLost = computed(() => suggestLostNoResponse(props.enquiry));
const balanceDueSoon = computed(() => !!props.enquiry.balanceDueDate && props.enquiry.balanceDueDate <= todayText());
/** No staff reply yet: the first-reply message; then the message of the next cadence step */
const template = computed(() => templateFor(followUps.value, !!props.enquiry.firstReplyTime));
const values = computed(() => ({ name: props.enquiry.fullName, rep: props.enquiry.assigneeName, trip: props.enquiry.tourName || props.enquiry.destination }));
const templateText = computed(() => fillTemplate(template.value.body, values.value));
const templateSubject = computed(() => fillTemplate(template.value.subject, values.value));
const copy = async (text: string) => {
  await navigator.clipboard.writeText(text);
  modal.msgSuccess(bt('crmCopied'));
};

/** Customer's local time from the country of residence (main time zone; empty when unknown) */
const localTime = computed(() => localTimeIn(props.enquiry.country));

const logging = ref(false);
const followUpChannel = ref<'EMAIL' | 'WHATSAPP' | 'MESSENGER' | 'PHONE'>((props.enquiry.preferredContactMethod as any) || 'WHATSAPP');
const logFollowUp = async (customerReplied: boolean) => {
  logging.value = true;
  try {
    await logEnquiryFollowUp(props.enquiry.id, { channel: followUpChannel.value, customerReplied });
    modal.msgSuccess(customerReplied ? bt('crmCadenceRestarted') : bt('crmFollowUpLogged'));
    emit('saved');
  } finally {
    logging.value = false;
  }
};

const markingLost = ref(false);
const markLostNoResponse = async () => {
  await modal.confirm(bt('crmMarkLostConfirm'));
  markingLost.value = true;
  try {
    await updateEnquiryStatus(props.enquiry.id, { status: 'LOST', lostReason: 'NO_RESPONSE', note: bt('crmMarkLostNote') });
    emit('saved');
  } finally {
    markingLost.value = false;
  }
};

/* ---------- group matching ---------- */
const hasTripKey = computed(() => !!(props.enquiry.tourId || props.enquiry.destination) && !!(props.enquiry.travelWhen || props.enquiry.startDate || props.enquiry.confirmedDepartureDate));
const matches = ref<EnquiryListVO[]>([]);
const matchesLoading = ref(false);
const loadMatches = async () => {
  if (!hasTripKey.value) return;
  matchesLoading.value = true;
  try {
    matches.value = (await getEnquiryGroupMatches(props.enquiry.id)).data || [];
  } catch {
    matches.value = [];
  } finally {
    matchesLoading.value = false;
  }
};
watch(() => props.enquiry.id, loadMatches, { immediate: true });
</script>

<style scoped>
.crm-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.crm-head h4 {
  margin: 0;
}

.crm-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 16px;
}

.crm-span-2 {
  grid-column: span 2;
}

.crm-form :deep(.el-form-item) {
  margin-bottom: 12px;
}

.crm-form :deep(.el-form-item__content) {
  flex-direction: column;
  align-items: flex-start;
}

.crm-actions {
  display: flex;
  justify-content: flex-end;
}

.crm-matches {
  margin-top: 12px;
}

.crm-cadence {
  margin-bottom: 12px;
}

.crm-cadence-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin-bottom: 8px;
  font-size: 13px;
}

.crm-template {
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: var(--el-fill-color-lighter);
}

.crm-template-head {
  display: flex;
  gap: 10px;
  align-items: baseline;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.crm-template-text {
  white-space: pre-line;
  font-size: 13px;
  line-height: 1.55;
  margin-bottom: 8px;
}

.crm-template-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.is-slow,
.is-overdue {
  color: var(--el-color-danger);
}

.crm-matches h5 {
  margin: 0 0 2px;
  font-size: 14px;
}

.crm-matches p {
  margin: 0 0 8px;
}

@media (max-width: 760px) {
  .crm-grid {
    grid-template-columns: 1fr;
  }

  .crm-span-2 {
    grid-column: auto;
  }
}
</style>
