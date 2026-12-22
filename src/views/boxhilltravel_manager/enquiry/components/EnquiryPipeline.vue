<template>
  <div class="p-2 page-shell boxhilltravel_manager-enquiry-page">
    <el-alert v-if="mockOn" type="warning" show-icon :closable="false" class="mb-2" :title="bt('tmMockBanner')" />

    <bht-filter-panel
      ref="queryFormRef"
      v-model:show="showSearch"
      v-model:show-more="showMoreFilters"
      :model="queryParams"
      :ignore-keys="['pipelineStatus']"
      :extra="[dateRange]"
      :more-keys="['nextFollowUpBefore']"
      @search="handleQuery"
      @reset="resetQuery"
    >
      <el-form-item :label="bt('tmKeyword')" prop="keyword">
        <el-input v-model="queryParams.keyword" :placeholder="bt('tmKeywordPlaceholder')" clearable />
      </el-form-item>
      <el-form-item :label="bt('tmCategory')" prop="enquiryCategory">
        <el-select v-model="queryParams.enquiryCategory" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
          <el-option :label="bt('tmCategoryTAILOR_MADE')" value="TAILOR_MADE" />
          <el-option :label="bt('tmCategoryGENERAL')" value="GENERAL" />
        </el-select>
      </el-form-item>
      <el-form-item :label="bt('assignedTo')" prop="assigneeId">
        <el-select v-model="queryParams.assigneeId" :placeholder="bt('tmAnyone')" clearable filterable @change="handleQuery">
          <el-option :label="bt('tmAssignedToMe')" value="me" />
          <el-option v-for="user in staffOptions" :key="user.userId" :label="user.nickName" :value="String(user.userId)" />
        </el-select>
      </el-form-item>
      <el-form-item :label="bt('tmFollowUp')" prop="overdueFollowUp">
        <el-checkbox :model-value="!!queryParams.overdueFollowUp" @change="(v: any) => ((queryParams.overdueFollowUp = v ? true : undefined), handleQuery())">{{ bt('tmOverdueOnly') }}</el-checkbox>
      </el-form-item>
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
        <el-form-item :label="bt('tmFollowUpBefore')" prop="nextFollowUpBefore">
          <el-date-picker v-model="queryParams.nextFollowUpBefore" type="date" value-format="YYYY-MM-DD" :placeholder="bt('tmPickDate')" @change="handleQuery" />
        </el-form-item>
      </template>
    </bht-filter-panel>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ mode === 'proposals' ? bt('tmProposalsTitle') : bt('tmEnquiriesTitle') }}</h3>
            <p>{{ mode === 'proposals' ? bt('tmProposalsSubtitle') : bt('tmEnquiriesSubtitle', { n: total }) }}</p>
          </div>
          <div class="toolbar-actions">
            <el-button v-if="!multiple && canAssign" type="primary" plain icon="User" @click="openAssign()">{{ bt('tmAssign') }} ({{ ids.length }})</el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="reload" />
          </div>
        </div>
      </template>

      <div class="status-bar">
        <el-radio-group :model-value="statusTab" class="status-tabs" @change="handleStatusTab">
          <el-radio-button value="all">{{ bt('tmTabAll') }} <span class="tab-count">{{ tabTotal }}</span></el-radio-button>
          <el-radio-button v-for="status in visibleTabs" :key="status" :value="status">
            {{ bt(`tmStatus${status}`) }} <span class="tab-count">{{ summary.countsByStatus?.[status] ?? 0 }}</span>
          </el-radio-button>
        </el-radio-group>
      </div>

      <!-- Rows carry `children` (number of children travelling): tell the table it is not a tree -->
      <el-table v-loading="loading" border class="data-table" :data="rows" row-key="id" :tree-props="{ children: 'noTreeChildren' }" @selection-change="handleSelectionChange">
        <template #empty>
          <bht-empty :filtered="filtersInUse" @clear="resetQuery" />
        </template>
        <el-table-column v-if="canAssign" type="selection" width="44" align="center" />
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
                <el-badge v-if="row.readStatus === 0" is-dot class="unread-dot" />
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
        <el-table-column :label="bt('tmSource')" width="150">
          <template #default="{ row }">
            <div class="bht-cell-stack">
              <span v-if="extraOf(row).loaded"><el-tag size="small" type="info" effect="plain" disable-transitions>{{ bt(`tmSource${extraOf(row).source}`) }}</el-tag></span>
              <span v-if="extraOf(row).enquiryType && extraOf(row).source === 'CONTACT_US'" class="bht-cell-sub">{{ extraOf(row).enquiryType }}</span>
              <span class="bht-cell-sub">{{ bt(`tmCategory${row.enquiryCategory || 'GENERAL'}`) }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('tmTrip')" min-width="230">
          <template #default="{ row }">
            <div class="bht-cell-stack">
              <span class="bht-cell-main-text">{{ tripLine(row) }}</span>
              <span v-if="row.tourName || extraOf(row).parsed.tour" class="bht-cell-sub" :title="row.tourName || extraOf(row).parsed.tour">
                {{ bt('tmBasedOn', { tour: row.tourName || extraOf(row).parsed.tour }) }}
              </span>
              <span v-if="extraOf(row).parsed.hotelLevel || extraOf(row).parsed.travelStyle || extraOf(row).budget" class="bht-cell-sub">
                {{ [extraOf(row).parsed.hotelLevel, extraOf(row).parsed.travelStyle, extraOf(row).budget].filter(Boolean).join(' · ') }}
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
              <span v-if="row.nextFollowUp" :class="{ 'is-overdue': isOverdue(row.nextFollowUp, row.pipelineStatus) }">
                {{ row.nextFollowUp }}
              </span>
              <span v-else class="bht-cell-sub">-</span>
              <span v-if="isOverdue(row.nextFollowUp, row.pipelineStatus)" class="is-overdue bht-cell-sub">{{ bt('tmOverdue') }}</span>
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
        <el-table-column :label="bt('actions')" align="center" fixed="right" width="170">
          <template #default="{ row }">
            <div class="bht-row-actions">
              <el-button link type="primary" @click="openDetail(row)">{{ bt('tmOpen') }}</el-button>
              <el-button v-if="canQueryProposal && (row.latestProposalVersion || canAddProposal)" link type="primary" @click="openProposals(row)">{{ bt('tmProposal') }}</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <pagination v-show="total > 0" v-model:page="queryParams.pageNum" v-model:limit="queryParams.pageSize" :total="total" @pagination="getList" />
    </el-card>

    <enquiry-detail-drawer v-model="detailVisible" :enquiry-id="detailId" :staff-options="staffOptions" @changed="reload" />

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
import { changeCustomerContactUsStatus } from '@/api/boxhilltravel_manager/contact_us';
import { bulkAssignEnquiry, getEnquiry, getEnquirySummary, listEnquiry, listEnquiryStaffOptions } from '@/api/boxhilltravel_manager/enquiry';
import type { EnquiryListVO, EnquiryQuery, EnquiryStatus, EnquirySummaryVO, StaffOptionVO } from '@/api/boxhilltravel_manager/enquiry/types';
import { tailorMadeMockOn } from '@/api/boxhilltravel_manager/tailor_made_mock/tmRequest';
import { useLoading } from '@/hooks/async/useLoading';
import { useDateRangeQuery } from '@/hooks/form/useDateRangeQuery';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import { parseTime } from '@/utils/ruoyi';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { useMenuNav } from '../../useMenuNav';
import { queryText, useRouteFilter } from '../../useRouteFilter';
import { ENQUIRY_STATUS_TAG, PIPELINE_TABS, PROPOSAL_CREATE_ENABLED, VERSION_STATUS_TAG, isOverdue } from '../tailorMade';
import { useTailorMadeLabels } from '../useTailorMadeLabels';
import { type EnquirySource, enquirySource, messageExcerpt, parseEnquiryMessage, whatsappNumberOf } from '../enquirySource';
import EnquiryDetailDrawer from './EnquiryDetailDrawer.vue';

const props = withDefaults(defineProps<{ mode?: 'enquiries' | 'proposals' }>(), { mode: 'enquiries' });

const { bt } = useBoxhillI18n();
const { statusLabel, versionLabel, lostReasonLabel, travellersText } = useTailorMadeLabels();
const { openPage } = useMenuNav();
const router = useRouter();
const mockOn = tailorMadeMockOn();

const canAssign = checkPermi(['boxhilltravel_manager:enquiry:assign']);
const canMarkRead = checkPermi(['boxhilltravel_manager:contact_us:edit']);
const canAddProposal = PROPOSAL_CREATE_ENABLED && checkPermi(['boxhilltravel_manager:tm_proposal:add']);
/** The list API leaves assigneeName empty: fall back to the staff list */
const assigneeOf = (row: Record<string, any>) =>
  row.assigneeName || (row.assigneeId ? staffOptions.value.find(u => String(u.userId) === String(row.assigneeId))?.nickName : '') || '';
const canQueryProposal = checkPermi(['boxhilltravel_manager:tm_proposal:query']);

/** Proposals view: only the stages where a proposal has gone out */
const PROPOSAL_TABS: EnquiryStatus[] = ['PROPOSAL_SENT', 'ACCEPTED', 'WON'];

const queryFormRef = ref<ElFormInstance>();
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const showMoreFilters = ref(false);
const { dateRange, resetDateRange } = useDateRangeQuery();
const { ids, multiple, handleSelectionChange } = useTableSelection<EnquiryListVO>(item => item.id);

const rows = ref<EnquiryListVO[]>([]);
const total = ref(0);
const summary = ref<EnquirySummaryVO>({ countsByStatus: {}, total: 0 });
const staffOptions = ref<StaffOptionVO[]>([]);

const queryParams = ref<EnquiryQuery>({
  pageNum: 1,
  pageSize: 10,
  enquiryCategory: props.mode === 'proposals' ? 'TAILOR_MADE' : '',
  pipelineStatus: props.mode === 'proposals' ? PROPOSAL_TABS.join(',') : undefined,
  assigneeId: undefined,
  keyword: '',
  nextFollowUpBefore: undefined,
  overdueFollowUp: undefined
});

const visibleTabs = computed<EnquiryStatus[]>(() => {
  if (props.mode === 'proposals') return PROPOSAL_TABS;
  const tabs = [...PIPELINE_TABS];
  if (summary.value.countsByStatus?.ON_HOLD) tabs.splice(5, 0, 'ON_HOLD');
  return tabs;
});
const tabTotal = computed(() =>
  props.mode === 'proposals' ? PROPOSAL_TABS.reduce((sum, s) => sum + (summary.value.countsByStatus?.[s] ?? 0), 0) : summary.value.total
);
const statusTab = computed(() => {
  const value = queryParams.value.pipelineStatus;
  if (!value || value.includes(',')) return 'all';
  return value;
});

const filtersInUse = computed(() => activeFilterCount(queryParams.value, ['pipelineStatus', 'enquiryCategory'], [dateRange.value]) > 0);

const requestQuery = (): EnquiryQuery => ({
  ...queryParams.value,
  createTimeFrom: dateRange.value?.[0],
  createTimeTo: dateRange.value?.[1]
});

const getList = async () => {
  await withLoading(async () => {
    const res = await listEnquiry(requestQuery());
    rows.value = res.data?.rows || [];
    total.value = res.data?.total || 0;
    loadExtras(rows.value);
  });
};

const getSummary = async () => {
  const res = await getEnquirySummary(requestQuery());
  summary.value = res.data || { countsByStatus: {}, total: 0 };
};

const reload = () => Promise.all([getList(), getSummary()]);

const handleQuery = () => {
  queryParams.value.pageNum = 1;
  reload();
};

const handleStatusTab = (value: string | number | boolean | undefined) => {
  const tab = String(value);
  queryParams.value.pipelineStatus = tab === 'all' ? (props.mode === 'proposals' ? PROPOSAL_TABS.join(',') : undefined) : tab;
  queryParams.value.pageNum = 1;
  getList();
};

const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  pageSizeKey: 'pageSize',
  initialPageSize: 10,
  resetExtras: () => {
    resetDateRange();
    queryParams.value.overdueFollowUp = undefined;
    queryParams.value.enquiryCategory = props.mode === 'proposals' ? 'TAILOR_MADE' : '';
  },
  afterReset: handleQuery
});

/* ---------- detail drawer ---------- */
const detailVisible = ref(false);
const detailId = ref<string | number>();
/** Table rows come in as Element Plus DefaultRow */
const openDetail = (row: Record<string, any>) => {
  detailId.value = row.id;
  detailVisible.value = true;
  // Opening an enquiry marks it read, as opening it in Messages does (same record, same unread count)
  const listed = rows.value.find(r => r.id === row.id);
  if (listed && listed.readStatus === 0 && canMarkRead) {
    changeCustomerContactUsStatus({ id: listed.id, readStatus: 1 })
      .then(() => (listed.readStatus = 1))
      .catch(() => undefined);
  }
};

const openProposals = (row: Record<string, any>) => {
  router.push({ path: '/boxhilltravel_manager/enquiry/proposal', query: { enquiryId: String(row.id) } });
};

const openOrder = (orderNo: string) => openPage('boxhilltravel_manager/order', { orderNo });

// Links such as /boxhilltravel_manager/enquiry?status=NEW&assignee=me or ?id=101
useRouteFilter(query => {
  const status = queryText(query, 'status');
  if (status) queryParams.value.pipelineStatus = status;
  const assignee = queryText(query, 'assignee');
  if (assignee) queryParams.value.assigneeId = assignee;
  queryParams.value.pageNum = 1;
  const id = queryText(query, 'id');
  if (/^\d+$/.test(id)) nextTick(() => openDetail({ id }));
}, reload);

/* ---------- assign ---------- */
const assignVisible = ref(false);
const assignIds = ref<Array<string | number>>([]);
const assignTo = ref<string | number>();
const assigning = ref(false);
const openAssign = () => {
  assignIds.value = [...ids.value];
  assignTo.value = undefined;
  assignVisible.value = true;
};
const submitAssign = async () => {
  assigning.value = true;
  try {
    await bulkAssignEnquiry({ ids: assignIds.value, assigneeId: assignTo.value });
    modal.msgSuccess(bt('tmAssigned'));
    assignVisible.value = false;
    reload();
  } finally {
    assigning.value = false;
  }
};

const loadStaff = async () => {
  const res = await listEnquiryStaffOptions();
  staffOptions.value = res.data || [];
};

const statusTag = (status?: string) => ENQUIRY_STATUS_TAG[(status || 'NEW') as EnquiryStatus] || 'info';
const versionTag = (status?: string) => VERSION_STATUS_TAG[status || ''] || 'info';
/*
 * The list API has no enquiry type or message, and the website forms write destination, dates,
 * travellers and hotel level into the message. So each row on the page is completed from the
 * detail endpoint (one call per row, at most one page, cached by id).
 */
interface RowExtra {
  loaded: boolean;
  source: EnquirySource;
  enquiryType?: string;
  budget?: string;
  excerpt: string;
  phone?: string;
  parsed: ReturnType<typeof parseEnquiryMessage>;
}
const EMPTY_EXTRA: RowExtra = { loaded: false, source: 'CONTACT_US', excerpt: '', parsed: {} };
const extras = ref<Record<string, RowExtra>>({});
const extraOf = (row: Record<string, any>): RowExtra => extras.value[String(row.id)] || EMPTY_EXTRA;
const loadExtras = async (list: EnquiryListVO[]) => {
  const missing = list.filter(row => !extras.value[String(row.id)]);
  await Promise.all(
    missing.map(async row => {
      try {
        const d = (await getEnquiry(row.id)).data;
        extras.value[String(row.id)] = {
          loaded: true,
          source: enquirySource(d.enquiryType, d.message),
          enquiryType: d.enquiryType,
          budget: d.budgetPerPerson,
          excerpt: messageExcerpt(d.message),
          phone: d.phoneNumber,
          parsed: parseEnquiryMessage(d.message)
        };
      } catch {
        /* the row still shows the list fields */
      }
    })
  );
};
const phoneOf = (row: Record<string, any>) => whatsappNumberOf(row.phoneNumber, extraOf(row).parsed);
const tripLine = (row: Record<string, any>) => {
  const parsed = extraOf(row).parsed;
  const parts = [row.destination || parsed.destination, row.travelWhen || parsed.when].filter(Boolean);
  const travellers = (row.adults || 0) + (row.children || 0);
  if (travellers) parts.push(travellersText(row.adults, row.children));
  else if (parsed.travellers) parts.push(parsed.travellers);
  return parts.join(' · ') || '-';
};

onMounted(() => {
  loadStaff();
  reload();
});
</script>

<style scoped>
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
