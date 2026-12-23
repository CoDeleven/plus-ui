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
import { getEnquiryGroupMatches, updateEnquiry } from '@/api/boxhilltravel_manager/enquiry';
import type { EnquiryDetailVO, EnquiryListVO, EnquiryUpdateForm } from '@/api/boxhilltravel_manager/enquiry/types';
import modal from '@/plugins/modal';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { useTailorMadeLabels } from '../useTailorMadeLabels';
import { CRM_CHANNELS, LEAD_SOURCES, safeChatUrl } from './crm';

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
  'groupCode'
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
