<template>
  <el-dialog v-model="visible" :title="bt('crmAddCustomerTitle')" width="680px" append-to-body align-center destroy-on-close data-testid="crm-lead-dialog">
    <p class="bht-cell-sub crm-hint">{{ bt('crmAddCustomerHint') }} {{ bt('crmAutoReplyHint') }}</p>
    <el-form ref="formRef" :model="form" :rules="rules" label-position="top" class="crm-lead-form">
      <div class="crm-grid">
        <el-form-item :label="bt('crmCustomerName')" prop="fullName">
          <el-input v-model="form.fullName" maxlength="100" data-testid="crm-lead-name" />
        </el-form-item>
        <el-form-item :label="bt('crmReceived')" prop="receivedDate">
          <el-date-picker v-model="form.receivedDate" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item :label="bt('emailAddress')" prop="emailAddress">
          <el-input v-model="form.emailAddress" maxlength="100" />
        </el-form-item>
        <el-form-item :label="bt('phoneNumber')" prop="phoneNumber">
          <el-input v-model="form.phoneNumber" maxlength="40" placeholder="+44 …" />
        </el-form-item>
        <el-form-item :label="bt('crmChannel')" prop="replyChannel">
          <el-select v-model="form.replyChannel" style="width: 100%">
            <el-option v-for="code in CRM_CHANNELS" :key="code" :label="crmChannelLabel(code)" :value="code" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('crmChatUrl')" prop="chatUrl">
          <el-input v-model="form.chatUrl" :placeholder="bt('crmChatUrlPlaceholder')" maxlength="500" />
        </el-form-item>
        <el-form-item :label="bt('crmSource')" prop="leadSource">
          <el-select v-model="form.leadSource" style="width: 100%" data-testid="crm-lead-source">
            <el-option v-for="code in LEAD_SOURCES" :key="code" :label="sourceLabel(code)" :value="code" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('crmCampaign')" prop="campaign">
          <el-input v-model="form.campaign" :placeholder="bt('crmCampaignPlaceholder')" maxlength="80" />
        </el-form-item>
        <el-form-item :label="bt('tmDestination')" prop="destination">
          <el-input v-model="form.destination" maxlength="120" />
        </el-form-item>
        <el-form-item :label="bt('crmTravelWhen')" prop="travelWhen">
          <el-input v-model="form.travelWhen" :placeholder="bt('crmTravelWhenPlaceholder')" maxlength="60" />
        </el-form-item>
        <el-form-item :label="bt('crmGroupSize')">
          <el-input v-model="groupText" :placeholder="bt('crmGroupSizePlaceholder')" maxlength="60" />
          <span v-if="groupParsed.adults" class="bht-cell-sub">{{ travellersText(groupParsed.adults, groupParsed.children) }}</span>
        </el-form-item>
        <el-form-item :label="bt('crmOpenToGroup')">
          <el-switch v-model="form.openToGroup" />
        </el-form-item>
        <el-form-item :label="bt('crmResidence')" prop="country">
          <el-select v-model="form.country" filterable clearable style="width: 100%">
            <el-option v-for="c in countries" :key="c.code" :label="c.name" :value="c.code" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('crmNationality')" prop="nationality">
          <el-select v-model="form.nationality" filterable clearable style="width: 100%">
            <el-option v-for="c in countries" :key="c.code" :label="c.name" :value="c.code" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('crmBudgetRange')" prop="budgetRange">
          <el-select v-model="form.budgetRange" clearable style="width: 100%">
            <el-option v-for="code in BUDGET_RANGES" :key="code" :label="bt(`crmBudget${code}`)" :value="code" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('crmPreferredContact')" prop="preferredContactMethod">
          <el-select v-model="form.preferredContactMethod" clearable style="width: 100%">
            <el-option v-for="code in CONTACT_METHODS" :key="code" :label="crmChannelLabel(code)" :value="code" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('assignedTo')" prop="assigneeId">
          <el-select v-model="form.assigneeId" :placeholder="bt('tmUnassigned')" clearable filterable style="width: 100%">
            <el-option v-for="user in staffOptions" :key="user.userId" :label="user.nickName" :value="user.userId" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('tmNextFollowUp')" prop="nextFollowUp">
          <el-date-picker v-model="form.nextFollowUp" type="date" value-format="YYYY-MM-DD" style="width: 100%" />
        </el-form-item>
        <el-form-item :label="bt('crmFirstNote')" prop="firstNote" class="crm-span-2">
          <el-input v-model="form.firstNote" type="textarea" :autosize="{ minRows: 3, maxRows: 8 }" maxlength="2000" show-word-limit :placeholder="bt('crmFirstNotePlaceholder')" />
        </el-form-item>
      </div>
      <el-alert v-if="duplicates.length" type="warning" show-icon :closable="false" :title="bt('crmDuplicateHint', { names: duplicates.join(', ') })" />
    </el-form>
    <template #footer>
      <el-button @click="visible = false">{{ bt('cancel') }}</el-button>
      <el-button type="primary" :loading="saving" data-testid="crm-lead-save" @click="submit">{{ bt('crmAddCustomer') }}</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { createEnquiry } from '@/api/boxhilltravel_manager/enquiry';
import type { EnquiryCreateForm, StaffOptionVO } from '@/api/boxhilltravel_manager/enquiry/types';
import modal from '@/plugins/modal';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import type { InboxRow } from '../inbox';
import { todayText } from '../tailorMade';
import { useTailorMadeLabels } from '../useTailorMadeLabels';
import { useI18n } from 'vue-i18n';
import { BUDGET_RANGES, CONTACT_METHODS, CRM_CHANNELS, LEAD_SOURCES, countryOptions, parseGroupSize, safeChatUrl } from './crm';

const props = defineProps<{ staffOptions: StaffOptionVO[]; rows: InboxRow[]; me?: string | number }>();
const emit = defineEmits<{ created: [id: string | number] }>();
const visible = defineModel<boolean>({ default: false });

const { bt } = useBoxhillI18n();
const { sourceLabel, crmChannelLabel, travellersText } = useTailorMadeLabels();
const { locale } = useI18n();
const countries = computed(() => countryOptions(String(locale.value).startsWith('zh') ? 'zh' : 'en'));

const empty = (): EnquiryCreateForm => ({
  fullName: '',
  receivedDate: todayText(),
  replyChannel: 'WHATSAPP',
  leadSource: 'META_LEAD_FORM',
  openToGroup: false,
  assigneeId: props.me,
  nextFollowUp: todayText()
});
const form = ref<EnquiryCreateForm>(empty());
const groupText = ref('');
const groupParsed = computed(() => parseGroupSize(groupText.value));
watch(visible, open => {
  if (open) {
    form.value = empty();
    groupText.value = '';
  }
});

const formRef = ref<ElFormInstance>();
const rules = computed(() => ({
  fullName: [{ required: true, message: bt('crmCustomerNameRequired'), trigger: 'blur' }],
  emailAddress: [{ type: 'email' as const, message: bt('crmEmailFormat'), trigger: 'blur' }],
  chatUrl: [
    {
      validator: (_r: unknown, _v: unknown, done: (e?: Error) => void) =>
        form.value.emailAddress || form.value.phoneNumber || safeChatUrl(form.value.chatUrl) ? done() : done(new Error(bt('crmContactRequired'))),
      trigger: 'blur'
    }
  ]
}));

/** Same name, email or phone already in the loaded list (a warning, not a block) */
const duplicates = computed(() => {
  const name = form.value.fullName.trim().toLowerCase();
  const email = String(form.value.emailAddress || '').trim().toLowerCase();
  const phone = String(form.value.phoneNumber || '').replace(/\D/g, '');
  if (!name && !email && phone.length < 6) return [];
  return props.rows
    .filter(
      row =>
        (name.length > 3 && String(row.fullName || '').trim().toLowerCase() === name) ||
        (email && String(row.emailAddress || '').toLowerCase() === email) ||
        (phone.length >= 6 && String(row.phoneNumber || '').replace(/\D/g, '').endsWith(phone.slice(-8)))
    )
    .slice(0, 3)
    .map(row => `${row.fullName} (#${row.id})`);
});

const saving = ref(false);
const submit = async () => {
  await formRef.value?.validate();
  saving.value = true;
  try {
    const res = await createEnquiry({
      ...form.value,
      chatUrl: safeChatUrl(form.value.chatUrl) || undefined,
      adults: groupParsed.value.adults,
      children: groupParsed.value.children
    });
    modal.msgSuccess(bt('crmCreated'));
    visible.value = false;
    emit('created', res.data);
  } finally {
    saving.value = false;
  }
};
</script>

<style scoped>
.crm-hint {
  margin: -6px 0 12px;
}

.crm-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: 16px;
}

.crm-span-2 {
  grid-column: span 2;
}

.crm-lead-form :deep(.el-form-item) {
  margin-bottom: 12px;
}
</style>
