<template>
  <div class="p-2 page-shell boxhilltravel_manager-enquiry-page">
    <el-alert v-if="mockOn" type="warning" show-icon :closable="false" class="mb-2" :title="bt('tmMockBanner')" />

    <bht-filter-panel
      ref="queryFormRef"
      v-model:show="showSearch"
      v-model:show-more="showMoreFilters"
      :model="filters"
      :extra="[dateRange]"
      :more-keys="['followUpBefore']"
      @search="handleQuery"
      @reset="resetQuery"
    >
      <el-form-item :label="bt('tmKeyword')" prop="keyword">
        <el-input v-model="filters.keyword" :placeholder="bt('tmKeywordPlaceholder')" clearable @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item :label="bt('assignedTo')" prop="assigneeId">
        <el-select v-model="filters.assigneeId" :placeholder="bt('tmAnyone')" clearable filterable @change="handleQuery">
          <el-option :label="bt('tmAssignedToMe')" value="me" />
          <el-option v-for="user in staffOptions" :key="user.userId" :label="user.nickName" :value="String(user.userId)" />
        </el-select>
      </el-form-item>
      <template v-if="tab === 'sales'">
        <el-form-item :label="bt('tmFollowUp')" prop="overdueOnly">
          <el-checkbox v-model="filters.overdueOnly" @change="(v: any) => ((filters.overdueOnly = v ? true : undefined), handleQuery())">{{ bt('tmOverdueOnly') }}</el-checkbox>
        </el-form-item>
        <el-form-item v-if="mode === 'enquiries'" :label="bt('inboxAttention')" prop="attentionOnly">
          <el-checkbox v-model="filters.attentionOnly" data-testid="filter-attention" @change="(v: any) => ((filters.attentionOnly = v ? true : undefined), handleQuery())">{{ bt('inboxAttentionOnly') }}</el-checkbox>
        </el-form-item>
      </template>
      <template v-else>
        <el-form-item :label="bt('readStatus')" prop="readStatus">
          <el-select v-model="filters.readStatus" :placeholder="bt('anyStatus')" clearable data-testid="filter-read" @change="handleQuery">
            <el-option :label="bt('unread')" :value="0" />
            <el-option :label="bt('read')" :value="1" />
          </el-select>
        </el-form-item>
        <el-form-item :label="bt('handleStatus')" prop="handleStatus">
          <el-select v-model="filters.handleStatus" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
            <el-option v-for="item in handleStatusOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
      </template>
      <el-form-item class="bht-filter-span-2" :label="bt('tmReceived')">
        <el-date-picker
          v-model="dateRange"
          value-format="YYYY-MM-DD"
          type="daterange"
          range-separator="-"
          :start-placeholder="bt('start')"
          :end-placeholder="bt('end')"
          @change="handleQuery"
        />
      </el-form-item>
      <template #more>
        <el-form-item v-if="tab === 'sales'" :label="bt('tmFollowUpBefore')" prop="followUpBefore">
          <el-date-picker v-model="filters.followUpBefore" type="date" value-format="YYYY-MM-DD" :placeholder="bt('tmPickDate')" @change="handleQuery" />
        </el-form-item>
      </template>
    </bht-filter-panel>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ mode === 'proposals' ? bt('tmProposalsTitle') : bt('tmEnquiriesTitle') }}</h3>
            <p>{{ subtitle }}</p>
          </div>
          <div class="toolbar-actions">
            <el-button v-if="selected.length && canMarkRead" plain icon="View" data-testid="bulk-read" @click="markSelected(1)">{{ bt('inboxMarkRead') }} ({{ selected.length }})</el-button>
            <el-button v-if="selected.length && canAssignAny" type="primary" plain icon="User" @click="openAssign()">{{ bt('tmAssign') }} ({{ selected.length }})</el-button>
            <el-button v-if="selected.length && canDelete && tab === 'other'" type="danger" plain icon="Delete" data-testid="bulk-delete" @click="handleDelete(selected)">
              {{ bt('delete') }} ({{ selected.length }})
            </el-button>
            <template v-if="crmOn && mode === 'enquiries' && tab === 'sales'">
              <el-button plain icon="DataAnalysis" data-testid="crm-report" @click="reportVisible = true">{{ bt('crmReport') }}</el-button>
              <el-button v-if="canAddLead" type="primary" icon="Plus" data-testid="crm-add-customer" @click="leadVisible = true">{{ bt('crmAddCustomer') }}</el-button>
            </template>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="reload" />
          </div>
        </div>
      </template>

      <!-- Sales enquiries | Other messages: everything the website sends, one page -->
      <el-tabs v-if="mode === 'enquiries'" :model-value="tab" class="inbox-tabs" @tab-change="(name: any) => switchTab(name)">
        <el-tab-pane name="sales">
          <template #label>
            <span data-testid="tab-sales">
              {{ bt('inboxSalesTab') }} <span class="tab-count">{{ counts.sales }}</span>
              <el-badge v-if="counts.salesAttention" :value="counts.salesAttention" :max="99" type="warning" class="tab-badge" :title="bt('inboxAttention')" />
            </span>
          </template>
        </el-tab-pane>
        <el-tab-pane name="other">
          <template #label>
            <span data-testid="tab-other">
              {{ bt('inboxOtherTab') }} <span class="tab-count">{{ counts.other }}</span>
              <el-badge v-if="counts.otherUnread" :value="counts.otherUnread" :max="99" class="tab-badge" :title="bt('unread')" />
            </span>
          </template>
        </el-tab-pane>
      </el-tabs>

      <el-alert v-if="truncated" type="info" show-icon :closable="false" class="mb-2" :title="bt('inboxTruncated', { n: INBOX_LIMIT })" />

      <!-- Customer follow-up views (CRM) -->
      <div v-if="crmOn && tab === 'sales' && mode === 'enquiries'" class="crm-views" data-testid="crm-views">
        <el-segmented v-model="crmView" :options="crmViewOptions" @change="handleQuery">
          <template #default="{ item }">
            <span :class="{ 'is-overdue': item.value === 'due' && crmCounts.due && crmView !== 'due' }">{{ item.label }}</span>
            <span class="tab-count">{{ item.count }}</span>
          </template>
        </el-segmented>
        <el-checkbox v-model="crmUrgentFirst" data-testid="crm-urgent-first" @change="handleQuery">{{ bt('crmUrgentFirst') }}</el-checkbox>
      </div>

      <div v-if="tab === 'sales'" class="status-bar">
        <el-radio-group :model-value="statusTab" class="status-tabs" @change="handleStatusTab">
          <el-radio-button value="all">{{ bt('tmTabAll') }} <span class="tab-count">{{ tabTotal }}</span></el-radio-button>
          <el-radio-button v-for="status in visibleTabs" :key="status" :value="status">
            {{ statusLabel(status) }} <span class="tab-count">{{ byStatus[status] ?? 0 }}</span>
          </el-radio-button>
        </el-radio-group>
      </div>

      <!-- Rows carry `children` (number of children travelling): tell the table it is not a tree -->
      <el-table
        ref="tableRef"
        v-loading="loading"
        border
        class="data-table"
        :data="pageRows"
        row-key="id"
        :tree-props="{ children: 'noTreeChildren' }"
        @selection-change="(list: any[]) => (selected = list)"
      >
        <template #empty>
          <bht-empty :filtered="filtersInUse" @clear="resetQuery" />
        </template>
        <el-table-column v-if="canSelect" type="selection" width="44" align="center" reserve-selection />
        <el-table-column :label="bt('tmReceived')" prop="createTime" width="108">
          <template #default="{ row }">
            <div class="bht-cell-stack">
              <span>{{ parseTime(row.createTime, '{y}-{m}-{d}') }}</span>
              <span class="bht-cell-sub">{{ parseTime(row.createTime, '{h}:{i}') }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('tmCustomer')" min-width="190">
          <template #default="{ row }">
            <div class="bht-cell-stack">
              <span class="customer-line">
                <el-badge v-if="row.readStatus === 0" is-dot class="unread-dot" :title="bt('unread')" />
                <a class="bht-cell-main" @click.prevent="openDetail(row)">{{ row.fullName || '-' }}</a>
              </span>
              <span v-if="row.emailAddress" class="bht-cell-sub">{{ row.emailAddress }}</span>
              <span v-if="phoneOf(row)" class="bht-cell-sub">{{ phoneOf(row) }}</span>
              <span v-if="!row.emailAddress && !phoneOf(row)" class="bht-cell-sub">-</span>
              <span v-if="row.replyChannel" class="bht-cell-sub">{{ bt('tmPrefers', { channel: bt(`tmChannel${row.replyChannel}`) }) }}</span>
              <span v-else-if="extraOf(row).parsed.preferredContact" class="bht-cell-sub">{{ bt('tmPrefers', { channel: extraOf(row).parsed.preferredContact }) }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="tab === 'sales' ? bt('tmSource') : bt('inboxSubject')" width="160">
          <template #default="{ row }">
            <div class="bht-cell-stack">
              <template v-if="crmOn && tab === 'sales' && row.leadSource">
                <span><el-tag size="small" type="info" effect="plain" disable-transitions>{{ sourceLabel(row.leadSource) }}</el-tag></span>
                <span v-if="row.campaign" class="bht-cell-sub" :title="row.campaign">{{ row.campaign }}</span>
              </template>
              <span v-else-if="extraOf(row).loaded"><el-tag size="small" type="info" effect="plain" disable-transitions>{{ bt(`tmSource${extraOf(row).source}`) }}</el-tag></span>
              <span v-if="row.enquiryType && extraOf(row).source === 'CONTACT_US'" class="bht-cell-sub">{{ enquiryTypeLabel(row.enquiryType) }}</span>
              <span v-if="crmOn && tab === 'sales' && row.replyChannel" class="bht-cell-sub">{{ crmChannelLabel(row.replyChannel) }}</span>
              <span v-else-if="tab === 'sales'" class="bht-cell-sub">{{ bt(`tmCategory${row.enquiryCategory || 'GENERAL'}`) }}</span>
            </div>
          </template>
        </el-table-column>

        <!-- Sales enquiries -->
        <template v-if="tab === 'sales'">
          <el-table-column :label="bt('tmTrip')" min-width="230">
            <template #default="{ row }">
              <div class="bht-cell-stack">
                <span class="bht-cell-main-text">{{ tripLine(row) }}</span>
                <span v-if="crmOn && departsSoon(row, today)"><el-tag size="small" type="danger" effect="light" disable-transitions data-testid="crm-soon">{{ bt('crmDepartsIn', { n: daysUntilTravel(row, today) }) }}</el-tag></span>
                <span v-if="row.tourName || extraOf(row).parsed.tour" class="bht-cell-sub" :title="row.tourName || extraOf(row).parsed.tour">
                  {{ bt('tmBasedOn', { tour: row.tourName || extraOf(row).parsed.tour }) }}
                </span>
                <span v-if="extraOf(row).parsed.hotelLevel || extraOf(row).parsed.travelStyle || row.budgetPerPerson" class="bht-cell-sub">
                  {{ [extraOf(row).parsed.hotelLevel, extraOf(row).parsed.travelStyle, row.budgetPerPerson].filter(Boolean).join(' · ') }}
                </span>
                <span v-if="extraOf(row).excerpt" class="bht-cell-sub message-excerpt" :title="extraOf(row).excerpt">{{ extraOf(row).excerpt }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column :label="bt('status')" width="130">
            <template #default="{ row }">
              <div class="bht-cell-stack">
                <span><el-tag size="small" :type="statusTag(row.pipelineStatus)" disable-transitions>{{ statusLabel(row.pipelineStatus) }}</el-tag></span>
                <span v-if="row.pipelineStatus === 'LOST' && row.lostReason" class="bht-cell-sub">{{ lostReasonLabel(row.lostReason) }}</span>
                <span v-if="crmOn && row.pipelineStatus === 'WON' && row.finalPriceUsd" class="bht-cell-sub">{{ usd(row.finalPriceUsd) }}</span>
                <span v-if="crmOn && row.openToGroup && row.pipelineStatus !== 'WON' && row.pipelineStatus !== 'LOST'" class="bht-cell-sub">{{ bt('crmOpenToGroup') }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column :label="bt('assignedTo')" width="120">
            <template #default="{ row }">
              <span v-if="assigneeOf(row)">{{ assigneeOf(row) }}</span>
              <span v-else class="bht-cell-sub">{{ bt('tmUnassigned') }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="bt('tmFollowUp')" width="112">
            <template #default="{ row }">
              <div class="bht-cell-stack">
                <span v-if="row.nextFollowUp" :class="{ 'is-overdue': isOverdue(row.nextFollowUp, row.pipelineStatus) }">{{ row.nextFollowUp }}</span>
                <span v-else class="bht-cell-sub">-</span>
                <span v-if="isOverdue(row.nextFollowUp, row.pipelineStatus)" class="is-overdue bht-cell-sub">{{ bt('tmOverdue') }}</span>
                <span v-else-if="crmOn && followUpState(row, today) === 'due'" class="is-due bht-cell-sub">{{ bt('crmDueToday') }}</span>
                <span v-if="crmOn && row.followUpCount && row.pipelineStatus !== 'WON' && row.pipelineStatus !== 'LOST'" class="bht-cell-sub">{{ bt('crmCadenceStep', { n: row.followUpCount, total: 4 }) }}</span>
              </div>
            </template>
          </el-table-column>
          <el-table-column :label="bt('tmProposal')" width="165">
            <template #default="{ row }">
              <div v-if="row.latestProposalVersion" class="bht-cell-stack">
                <span>
                  {{ bt('tmVersionN', { n: row.latestProposalVersion }) }}
                  <el-tag size="small" :type="versionTag(row.latestProposalStatus)" disable-transitions>{{ versionLabel(row.latestProposalStatus) }}</el-tag>
                </span>
                <span v-if="row.proposalExpiresAt" class="bht-cell-sub">{{ bt('tmValidUntilShort', { date: parseTime(row.proposalExpiresAt, '{y}-{m}-{d}') }) }}</span>
              </div>
              <span v-else class="bht-cell-sub">-</span>
            </template>
          </el-table-column>
          <el-table-column :label="bt('tmOrder')" width="128">
            <template #default="{ row }">
              <a v-if="row.orderNo" class="bht-cell-main" @click.prevent="openOrder(row.orderNo)">{{ row.orderNo }}</a>
              <span v-else class="bht-cell-sub">-</span>
            </template>
          </el-table-column>
        </template>

        <!-- Other messages -->
        <template v-else>
          <el-table-column :label="bt('yourMessage')" min-width="260">
            <template #default="{ row }">
              <span class="message-excerpt" :title="row.message">{{ messageExcerpt(row.message, 200) || '-' }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="bt('handleStatus')" width="140">
            <template #default="{ row }">
              <el-select v-if="canMarkRead" :model-value="row.handleStatus ?? 0" size="small" @change="(value: any) => changeHandleStatus(row, Number(value))">
                <el-option v-for="item in handleStatusOptions" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
              <el-tag v-else size="small" :type="handleStatusTag(row.handleStatus)" disable-transitions>{{ handleStatusLabel(row.handleStatus) }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="bt('readStatus')" align="center" width="96">
            <template #default="{ row }">
              <el-switch v-if="canMarkRead" :model-value="row.readStatus" :active-value="1" :inactive-value="0" @change="(value: any) => setRead([row], Number(value))" />
              <el-tag v-else size="small" :type="row.readStatus === 1 ? 'success' : 'info'" disable-transitions>{{ row.readStatus === 1 ? bt('read') : bt('unread') }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column :label="bt('assignedTo')" width="120">
            <template #default="{ row }">
              <span v-if="assigneeOf(row)">{{ assigneeOf(row) }}</span>
              <span v-else class="bht-cell-sub">{{ bt('tmUnassigned') }}</span>
            </template>
          </el-table-column>
          <el-table-column :label="bt('replyHistory')" align="center" width="100">
            <template #default="{ row }">
              <el-tooltip v-if="row.lastRepliedAt" :content="parseTime(row.lastRepliedAt) || ''" placement="top">
                <el-tag type="success" size="small">{{ bt('replied') }}</el-tag>
              </el-tooltip>
              <span v-else class="bht-cell-sub">-</span>
            </template>
          </el-table-column>
        </template>

        <el-table-column :label="bt('actions')" align="center" fixed="right" width="210">
          <template #default="{ row }">
            <div class="bht-row-actions">
              <el-button link type="primary" @click="openDetail(row)">{{ bt('tmOpen') }}</el-button>
              <template v-if="tab === 'sales'">
                <el-button v-if="canQueryProposal && (row.latestProposalVersion || canAddProposal)" link type="primary" @click="openProposals(row)">{{ bt('tmProposal') }}</el-button>
                <el-button v-if="mode === 'enquiries'" link type="info" :title="bt('inboxNotSales')" :data-testid="`move-other-${row.id}`" @click="moveTo(row, 'other')">
                  {{ bt('inboxNotSalesShort') }}
                </el-button>
              </template>
              <template v-else>
                <el-button link type="primary" :title="bt('inboxMoveToSales')" :data-testid="`move-sales-${row.id}`" @click="moveTo(row, 'sales')">
                  {{ bt('inboxMoveToSalesShort') }}
                </el-button>
                <el-button v-if="canDelete" link type="danger" @click="handleDelete([row])">{{ bt('delete') }}</el-button>
              </template>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <pagination v-show="filtered.length > 0" v-model:page="pageNum" v-model:limit="pageSize" :total="filtered.length" @pagination="() => undefined" />
    </el-card>

    <enquiry-detail-drawer v-model="detailVisible" :enquiry-id="detailId" :staff-options="staffOptions" @changed="reload" @moved="onMoved" @deleted="reload" @open="(id: string | number) => openDetail({ id })" />

    <template v-if="crmOn">
      <crm-lead-dialog v-model="leadVisible" :staff-options="staffOptions" :rows="rows" :me="userStore.userId" @created="onLeadCreated" />
      <crm-report-dialog v-model="reportVisible" />
    </template>

    <el-dialog v-model="assignVisible" :title="bt('tmAssignTitle', { n: assignIds.length })" width="420px" append-to-body>
      <el-select v-model="assignTo" :placeholder="bt('tmChooseStaff')" clearable filterable style="width: 100%">
        <el-option v-for="user in staffOptions" :key="user.userId" :label="user.nickName" :value="user.userId" />
      </el-select>
      <p class="bht-cell-sub mt-2">{{ bt('tmAssignHint') }}</p>
      <template #footer>
        <el-button @click="assignVisible = false">{{ bt('cancel') }}</el-button>
        <el-button type="primary" :loading="assigning" @click="submitAssign">{{ bt('confirm') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { activeFilterCount } from '@/components/BhtFilterPanel/activeFilters';
import { assignCustomerContactUs, changeCustomerContactUsHandleStatus, changeCustomerContactUsStatus, delCustomerContactUs } from '@/api/boxhilltravel_manager/contact_us';
import { addEnquiryNote, bulkAssignEnquiry, getEnquiry } from '@/api/boxhilltravel_manager/enquiry';
import type { EnquiryStatus, StaffOptionVO } from '@/api/boxhilltravel_manager/enquiry/types';
import { tailorMadeMockOn } from '@/api/boxhilltravel_manager/tailor_made_mock/tmRequest';
import { useLoading } from '@/hooks/async/useLoading';
import { useDateRangeQuery } from '@/hooks/form/useDateRangeQuery';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import modal from '@/plugins/modal';
import { useUserStore } from '@/store/modules/user';
import { checkPermi } from '@/utils/permission';
import { parseTime } from '@/utils/ruoyi';
import { enquiryTypeKey } from '../../contact_us/contactView';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { useMenuNav } from '../../useMenuNav';
import { queryText, useRouteFilter } from '../../useRouteFilter';
import { type EnquirySource, enquirySource, messageExcerpt, parseEnquiryMessage, whatsappNumberOf } from '../enquirySource';
import { INBOX_LIMIT, type InboxRow, type InboxTab, filterInbox, inboxCounts, readOverrides, saveOverride, statusCounts, tabOf } from '../inbox';
import { loadInbox } from '../inboxApi';
import { loadStaffOptions } from '../staffOptions';
import { ENQUIRY_STATUS_TAG, PIPELINE_TABS, PROPOSAL_CREATE_ENABLED, VERSION_STATUS_TAG, isOverdue, todayText } from '../tailorMade';
import { useTailorMadeLabels } from '../useTailorMadeLabels';
import EnquiryDetailDrawer from './EnquiryDetailDrawer.vue';
import { CRM_ENABLED, CRM_VIEWS, type CrmView, crmViewCounts, daysUntilTravel, departsSoon, followUpState, inCrmView, sortByFollowUp, sortByTravel, usd } from '../crm/crm';
import CrmLeadDialog from '../crm/CrmLeadDialog.vue';
import CrmReportDialog from '../crm/CrmReportDialog.vue';

/** Table rows reach the handlers as Element Plus rows: same objects, loosely typed */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;

const props = withDefaults(defineProps<{ mode?: 'enquiries' | 'proposals' }>(), { mode: 'enquiries' });

const { bt } = useBoxhillI18n();
const { statusLabel, versionLabel, lostReasonLabel, travellersText, sourceLabel, crmChannelLabel } = useTailorMadeLabels();
const { openPage } = useMenuNav();
const router = useRouter();
const userStore = useUserStore();
const mockOn = tailorMadeMockOn();

const canAssignEnquiry = checkPermi(['boxhilltravel_manager:enquiry:assign']);
/** Messages permissions: read state, handling status, assignee, delete */
const canMarkRead = checkPermi(['boxhilltravel_manager:contact_us:edit']);
const canDelete = checkPermi(['boxhilltravel_manager:contact_us:remove']);
const canEnquiryEdit = checkPermi(['boxhilltravel_manager:enquiry:edit']);
const canAssignAny = canAssignEnquiry || canMarkRead;
const canSelect = canAssignAny || canDelete;
const canAddProposal = PROPOSAL_CREATE_ENABLED && checkPermi(['boxhilltravel_manager:tm_proposal:add']);
const canQueryProposal = checkPermi(['boxhilltravel_manager:tm_proposal:query']);

/* ---------- customer follow-up (CRM), see crm/crm.ts ---------- */
const crmOn = CRM_ENABLED && props.mode === 'enquiries';
const canAddLead = checkPermi(['boxhilltravel_manager:enquiry:add']);
const today = todayText();
const crmView = ref<CrmView>('all');
/** Batch 1: most urgent travel date first (badge for departures within 60 days) */
const crmUrgentFirst = ref(false);
const leadVisible = ref(false);
const reportVisible = ref(false);

/** Proposals view: only the stages where a proposal has gone out */
const PROPOSAL_TABS: EnquiryStatus[] = ['PROPOSAL_SENT', 'ACCEPTED', 'WON'];

const queryFormRef = ref<ElFormInstance>();
const tableRef = ref<any>();
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const showMoreFilters = ref(false);
const { dateRange, resetDateRange } = useDateRangeQuery();

const rows = ref<InboxRow[]>([]);
const truncated = ref(false);
const overrides = ref(readOverrides());
const staffOptions = ref<StaffOptionVO[]>([]);
const selected = ref<InboxRow[]>([]);
const pageNum = ref(1);
const pageSize = ref(10);

const tab = ref<InboxTab>('sales');
const statusTab = ref<string>('all');

interface Filters {
  keyword: string;
  assigneeId?: string;
  /** undefined when off, so the filter panel does not count it */
  overdueOnly?: boolean;
  attentionOnly?: boolean;
  followUpBefore?: string;
  readStatus?: number;
  handleStatus?: number;
}
const emptyFilters = (): Filters => ({
  keyword: '',
  assigneeId: undefined,
  overdueOnly: undefined,
  attentionOnly: undefined,
  followUpBefore: undefined,
  readStatus: undefined,
  handleStatus: undefined
});
const filters = ref<Filters>(emptyFilters());

const handleStatusOptions = computed(() => [
  { label: bt('handleStatusNew'), value: 0 },
  { label: bt('handleStatusInProgress'), value: 1 },
  { label: bt('handleStatusResolved'), value: 2 }
]);
const handleStatusLabel = (status?: number) => handleStatusOptions.value.find(item => item.value === (status ?? 0))?.label || '-';
const handleStatusTag = (status?: number) => (status === 2 ? 'success' : status === 1 ? 'warning' : 'info');

/* ---------- filtering on the loaded records ---------- */
const baseFilter = computed(() => {
  const f = filters.value;
  const sales = tab.value === 'sales';
  return {
    tab: tab.value,
    keyword: f.keyword,
    assigneeId: f.assigneeId,
    me: userStore.userId,
    from: dateRange.value?.[0],
    to: dateRange.value?.[1],
    overdueOnly: sales && !!f.overdueOnly,
    attentionOnly: sales && !!f.attentionOnly,
    followUpBefore: sales ? f.followUpBefore : undefined,
    readStatus: sales ? undefined : f.readStatus,
    handleStatus: sales ? undefined : f.handleStatus,
    pipelineStatus: props.mode === 'proposals' ? PROPOSAL_TABS.join(',') : undefined
  };
});
/** Rows of the tab under every filter except the status tab (for the status counts) */
const inTab = computed(() => filterInbox(rows.value, baseFilter.value, overrides.value));
/** CRM views (Due today / overdue, Unassigned, Open to joining a group) come before the status tabs */
const crmOnTab = computed(() => crmOn && tab.value === 'sales');
const crmCounts = computed(() => crmViewCounts(inTab.value as any[], today));
const crmViewOptions = computed(() => CRM_VIEWS.map(view => ({ value: view, label: bt(`crmView${view}`), count: crmCounts.value[view] })));
const inView = computed(() => {
  if (!crmOnTab.value || (crmView.value === 'all' && !crmUrgentFirst.value)) return inTab.value;
  const list = inTab.value.filter(row => inCrmView(row as any, crmView.value, today));
  if (crmUrgentFirst.value) return sortByTravel(list as any[], today);
  return crmView.value === 'due' ? sortByFollowUp(list as any[]) : list;
});
const byStatus = computed(() => statusCounts(inView.value));
const filtered = computed(() => {
  if (tab.value !== 'sales' || statusTab.value === 'all') return inView.value;
  return inView.value.filter(row => String(row.pipelineStatus || 'NEW') === statusTab.value);
});
const pageRows = computed(() => filtered.value.slice((pageNum.value - 1) * pageSize.value, pageNum.value * pageSize.value));
const counts = computed(() => inboxCounts(rows.value, overrides.value));

const visibleTabs = computed<EnquiryStatus[]>(() => {
  if (props.mode === 'proposals') return PROPOSAL_TABS;
  const tabs = [...PIPELINE_TABS];
  if (crmOn) tabs.splice(3, 0, 'NEGOTIATING');
  if (byStatus.value.ON_HOLD) tabs.splice(tabs.indexOf('LOST'), 0, 'ON_HOLD');
  return tabs;
});
const tabTotal = computed(() => inView.value.length);
const filtersInUse = computed(() => activeFilterCount(filters.value, [], [dateRange.value]) > 0);
const subtitle = computed(() => {
  if (props.mode === 'proposals') return bt('tmProposalsSubtitle');
  return tab.value === 'sales' ? bt('inboxSalesSubtitle', { n: filtered.value.length }) : bt('inboxOtherSubtitle', { n: filtered.value.length });
});

const clearSelection = () => {
  selected.value = [];
  tableRef.value?.clearSelection?.();
};

const reload = async () => {
  await withLoading(async () => {
    const res = await loadInbox();
    rows.value = res.rows;
    truncated.value = res.truncated;
    overrides.value = readOverrides();
    clearSelection();
    loadMissingExtras();
  });
};

const handleQuery = () => {
  pageNum.value = 1;
  clearSelection();
};

const switchTab = (name: InboxTab) => {
  tab.value = name;
  // Filters of the other tab do not apply here
  Object.assign(filters.value, { overdueOnly: undefined, attentionOnly: undefined, followUpBefore: undefined, readStatus: undefined, handleStatus: undefined });
  statusTab.value = 'all';
  handleQuery();
};

const handleStatusTab = (value: string | number | boolean | undefined) => {
  statusTab.value = String(value);
  handleQuery();
};

const resetQuery = () => {
  filters.value = emptyFilters();
  resetDateRange();
  statusTab.value = 'all';
  crmView.value = 'all';
  handleQuery();
};

/* ---------- details shown from the message text ---------- */
interface RowExtra {
  loaded: boolean;
  source: EnquirySource;
  excerpt: string;
  parsed: ReturnType<typeof parseEnquiryMessage>;
}
const EMPTY_EXTRA: RowExtra = { loaded: false, source: 'CONTACT_US', excerpt: '', parsed: {} };
const extraCache = new Map<string, RowExtra>();
/** Detail of rows without a message (users who may not read Messages): read on demand */
const fetched = ref<Record<string, { enquiryType?: string; message?: string }>>({});
const extraOf = (row: Row): RowExtra => {
  const extra = fetched.value[String(row.id)];
  const message = row.message ?? extra?.message;
  const type = row.enquiryType ?? extra?.enquiryType;
  if (message === undefined && type === undefined) return EMPTY_EXTRA;
  const key = `${row.id}|${type}|${message?.length}`;
  let value = extraCache.get(key);
  if (!value) {
    value = { loaded: true, source: enquirySource(type, message), excerpt: messageExcerpt(message), parsed: parseEnquiryMessage(message) };
    extraCache.set(key, value);
  }
  return value;
};
const loadMissingExtras = () => {
  if (!checkPermi(['boxhilltravel_manager:enquiry:query'])) return;
  rows.value
    .filter(row => row.message === undefined && !fetched.value[String(row.id)])
    .slice(0, 50)
    .forEach(row =>
      getEnquiry(row.id)
        .then(res => (fetched.value[String(row.id)] = { enquiryType: res.data?.enquiryType, message: res.data?.message }))
        .catch(() => undefined)
    );
};

const assigneeOf = (row: Row) =>
  row.assigneeName || (row.assigneeId ? staffOptions.value.find(u => String(u.userId) === String(row.assigneeId))?.nickName : '') || '';
const phoneOf = (row: Row) => whatsappNumberOf(row.phoneNumber, extraOf(row).parsed);
const tripLine = (row: Row) => {
  const parsed = extraOf(row).parsed;
  const parts = [row.destination || parsed.destination, row.travelWhen || parsed.when].filter(Boolean);
  const travellers = (row.adults || 0) + (row.children || 0);
  if (travellers) parts.push(travellersText(row.adults, row.children));
  else if (parsed.travellers) parts.push(parsed.travellers);
  return parts.join(' · ') || '-';
};
const enquiryTypeLabel = (type?: string) => {
  const key = enquiryTypeKey(type);
  return key ? bt(key) : type || '-';
};
const statusTag = (status?: string) => ENQUIRY_STATUS_TAG[(status || 'NEW') as EnquiryStatus] || 'info';
const versionTag = (status?: string) => VERSION_STATUS_TAG[status || ''] || 'info';

/* ---------- actions ---------- */
const detailVisible = ref(false);
const detailId = ref<string | number>();
const openDetail = (row: Row) => {
  detailId.value = row.id;
  detailVisible.value = true;
};

/** "Move to sales enquiries" / "Not a sales enquiry" */
const moveTo = (row: Row, target: InboxTab) => {
  overrides.value = saveOverride(row, target);
  const text = target === 'sales' ? bt('inboxMovedToSales') : bt('inboxMovedToOther');
  modal.msgSuccess(text);
  // A trace others can see in the enquiry's activity (the choice itself is kept in this browser)
  if (canEnquiryEdit) addEnquiryNote(row.id, { noteType: 'NOTE', content: text }).catch(() => undefined);
};
const onLeadCreated = (id: string | number) => {
  reload();
  if (id != null) openDetail({ id });
};
const onMoved = () => {
  overrides.value = readOverrides();
  reload();
};

const setRead = async (list: Row[], readStatus: number) => {
  await Promise.all(list.map(row => changeCustomerContactUsStatus({ id: row.id, readStatus }).then(() => (row.readStatus = readStatus))));
  modal.msgSuccess(bt('statusUpdateSuccess'));
};
const markSelected = async (readStatus: number) => {
  await setRead(selected.value, readStatus);
  clearSelection();
};

const changeHandleStatus = async (row: Row, value: number) => {
  await changeCustomerContactUsHandleStatus({ id: row.id, handleStatus: value });
  row.handleStatus = value;
  modal.msgSuccess(bt('statusUpdateSuccess'));
};

const handleDelete = async (list: Row[]) => {
  const ids = list.map(row => row.id);
  if (!ids.length) return;
  await modal.confirm(bt('confirmDeleteContactUs', { ids: ids.join(', ') }));
  await delCustomerContactUs(ids);
  modal.msgSuccess(bt('deleteSuccess'));
  reload();
};

const openProposals = (row: Row) => {
  router.push({ path: '/boxhilltravel_manager/enquiry/proposal', query: { enquiryId: String(row.id) } });
};
const openOrder = (orderNo: string) => openPage('boxhilltravel_manager/order', { orderNo });

/* ---------- assign ---------- */
const assignVisible = ref(false);
const assignIds = ref<Array<string | number>>([]);
const assignTo = ref<string | number>();
const assigning = ref(false);
const openAssign = () => {
  assignIds.value = selected.value.map(row => row.id);
  assignTo.value = undefined;
  assignVisible.value = true;
};
const submitAssign = async () => {
  assigning.value = true;
  try {
    if (canAssignEnquiry) await bulkAssignEnquiry({ ids: assignIds.value, assigneeId: assignTo.value });
    else await Promise.all(assignIds.value.map(id => assignCustomerContactUs({ id, assigneeId: assignTo.value })));
    modal.msgSuccess(bt('tmAssigned'));
    assignVisible.value = false;
    reload();
  } finally {
    assigning.value = false;
  }
};

/*
 * Links: ?tab=sales|other, ?status=NEW, ?assignee=me, ?attention=1, ?overdue=1, ?unread=1 (or the old
 * Messages ?readStatus=0), ?id=101 opens that record on the tab it belongs to.
 */
let stopOnce: (() => void) | undefined;
useRouteFilter(query => {
  const wanted = queryText(query, 'tab');
  if (props.mode === 'enquiries' && (wanted === 'sales' || wanted === 'other')) tab.value = wanted;
  const status = queryText(query, 'status');
  statusTab.value = status && !status.includes(',') ? status : 'all';
  const assignee = queryText(query, 'assignee');
  if (assignee) filters.value.assigneeId = assignee;
  filters.value.attentionOnly = queryText(query, 'attention') === '1' || undefined;
  filters.value.overdueOnly = queryText(query, 'overdue') === '1' || undefined;
  const view = queryText(query, 'view') as CrmView;
  if (crmOn && CRM_VIEWS.includes(view)) crmView.value = view;
  const unread = queryText(query, 'unread') === '1' || queryText(query, 'readStatus') === '0';
  filters.value.readStatus = unread ? 0 : undefined;
  pageNum.value = 1;
  const id = queryText(query, 'id');
  if (/^\d+$/.test(id)) {
    const showRecord = () => {
      const row = rows.value.find(r => String(r.id) === id);
      if (row && props.mode === 'enquiries') tab.value = tabOf(row, overrides.value);
      openDetail({ id });
    };
    if (rows.value.length) showRecord();
    else {
      stopOnce?.();
      stopOnce = watch(rows, () => {
        stopOnce?.();
        showRecord();
      });
    }
  }
}, reload);

onMounted(async () => {
  reload();
  staffOptions.value = await loadStaffOptions();
});
</script>

<style scoped>
.inbox-tabs {
  margin-top: -6px;
}

.inbox-tabs :deep(.el-tabs__item) {
  font-size: 15px;
}

.tab-badge {
  margin-left: 6px;
  vertical-align: 1px;
}

.tab-badge :deep(.el-badge__content) {
  position: static;
  transform: none;
}

.status-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.status-tabs {
  flex-wrap: wrap;
}

.tab-count {
  margin-left: 4px;
  font-size: 12px;
  opacity: 0.75;
}

.customer-line {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.unread-dot :deep(.el-badge__content) {
  position: static;
  transform: none;
}

.is-overdue {
  color: var(--el-color-danger);
  font-weight: 500;
}

.is-due {
  color: var(--el-color-warning-dark-2);
  font-weight: 500;
}

.crm-views {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin-bottom: 10px;
}

.bht-cell-main-text {
  color: var(--el-text-color-primary);
}

.message-excerpt {
  display: -webkit-box;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  white-space: normal;
}
</style>
