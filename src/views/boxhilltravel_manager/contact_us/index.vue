<template>
  <div class="p-2 page-shell boxhilltravel_manager-contact_us-page">
    <bht-filter-panel ref="queryFormRef" v-model:show="showSearch" :model="queryParams" :extra="[dateRange]" @search="handleQuery" @reset="resetQuery">
      <el-form-item :label="bt('fullName')" prop="fullName">
        <el-input v-model="queryParams.fullName" :placeholder="bt('fullName')" clearable />
      </el-form-item>
      <el-form-item :label="bt('emailAddress')" prop="emailAddress">
        <el-input v-model="queryParams.emailAddress" :placeholder="bt('emailAddress')" clearable />
      </el-form-item>
      <el-form-item :label="bt('phoneNumber')" prop="phoneNumber">
        <el-input v-model="queryParams.phoneNumber" :placeholder="bt('phoneNumber')" clearable />
      </el-form-item>
      <el-form-item :label="bt('enquiryType')" prop="enquiryType">
        <el-input v-model="queryParams.enquiryType" :placeholder="bt('enquiryType')" clearable />
      </el-form-item>
      <el-form-item :label="bt('readStatus')" prop="readStatus">
        <el-select v-model="queryParams.readStatus" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
          <el-option v-for="item in readStatusOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>
      <el-form-item class="bht-filter-span-2" :label="bt('createdAt')">
        <el-date-picker
          v-model="dateRange"
          value-format="YYYY-MM-DD HH:mm:ss"
          type="daterange"
          range-separator="-"
          :start-placeholder="bt('start')"
          :end-placeholder="bt('end')"
          :default-time="[new Date(2000, 1, 1, 0, 0, 0), new Date(2000, 1, 1, 23, 59, 59)]"
          @change="handleQuery"
        />
      </el-form-item>
    </bht-filter-panel>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ bt('contactUsRecords') }}</h3>
            <p>{{ bt('contactUsSummary', { n: total }) }}</p>
          </div>
          <div class="toolbar-actions">
            <el-button v-if="!multiple" v-hasPermi="['boxhilltravel_manager:contact_us:remove']" type="danger" plain icon="Delete" @click="handleDelete()">{{ bt('delete') }} ({{ ids.length }})</el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList" />
          </div>
        </div>
      </template>

      <el-table v-loading="loading" border class="data-table" :data="contactUsList" @selection-change="handleSelectionChange">

        <template #empty>

          <bht-empty :filtered="filtersInUse" @clear="resetQuery" />

        </template>
        <el-table-column type="selection" width="44" align="center" />
        <el-table-column :label="bt('id')" align="center" prop="id" width="80" />
        <el-table-column :label="bt('fullName')" prop="fullName" min-width="220" show-overflow-tooltip>
          <template #default="scope">
            <div class="bht-cell-stack">
              <a class="bht-cell-main" @click.prevent="handleView(scope.row)">{{ scope.row.fullName || '-' }}</a>
              <span v-if="scope.row.emailAddress" class="bht-cell-sub">{{ scope.row.emailAddress }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('phoneNumber')" prop="phoneNumber" min-width="150" show-overflow-tooltip />
        <el-table-column :label="bt('enquiryType')" prop="enquiryType" min-width="150" show-overflow-tooltip>
          <template #default="scope">{{ enquiryTypeLabel(scope.row.enquiryType) }}</template>
        </el-table-column>
        <el-table-column :label="bt('yourMessage')" prop="message" min-width="280" show-overflow-tooltip>
          <template #default="scope">
            <span>{{ scope.row.message }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('readStatus')" align="center" width="120">
          <template #default="scope">
            <el-switch
              v-if="canEditReadStatus"
              v-model="scope.row.readStatus"
              :active-value="1"
              :inactive-value="0"
              @change="value => handleReadStatusChange(scope.row, value)"
            />
            <el-tag v-else size="small" :type="scope.row.readStatus === 1 ? 'success' : 'info'" disable-transitions>{{ scope.row.readStatus === 1 ? bt('read') : bt('unread') }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="bt('readTime')" align="center" prop="readTime" width="170">
          <template #default="scope">
            {{ parseTime(scope.row.readTime) || '-' }}
          </template>
        </el-table-column>
        <el-table-column :label="bt('replyHistory')" align="center" width="120">
          <template #default="scope">
            <el-tag v-if="scope.row.lastRepliedAt" type="success" size="small">{{ bt('repliedAt') }}</el-tag>
            <span v-else>-</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('createdAt')" align="center" prop="createTime" width="170">
          <template #default="scope">
            {{ parseTime(scope.row.createTime) || '-' }}
          </template>
        </el-table-column>
        <el-table-column :label="bt('actions')" align="center" width="120" fixed="right">
          <template #default="scope">
            <div class="bht-row-actions">
              <el-button v-hasPermi="['boxhilltravel_manager:contact_us:query']" link type="primary" @click="handleView(scope.row)">{{ bt('view') }}</el-button>
              <el-button v-hasPermi="['boxhilltravel_manager:contact_us:remove']" link type="danger" @click="handleDelete(scope.row)">{{ bt('delete') }}</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <pagination
        v-show="total > 0"
        v-model:page="queryParams.pageNum"
        v-model:limit="queryParams.pageSize"
        :total="total"
        @pagination="getList"
      />
    </el-card>

    <el-drawer v-model="detailVisible" :title="bt('contactUsDetails')" size="64%" append-to-body destroy-on-close>
      <div v-if="detail" class="contact-us-detail">
        <el-card shadow="never">
          <template #header>
            <div class="detail-header">
              <div>
                <h3>{{ detail.fullName }}</h3>
                <p>{{ detail.emailAddress }}</p>
              </div>
              <el-tag :type="readStatusTagType(detail.readStatus)">{{ readStatusLabel(detail.readStatus) }}</el-tag>
            </div>
          </template>
          <div class="reply-actions">
            <el-button
              v-if="replyMailto(detail.emailAddress, replySubject(detail))"
              tag="a"
              type="primary"
              icon="Message"
              :href="replyMailto(detail.emailAddress, replySubject(detail))"
            >
              {{ bt('replyByEmail') }}
            </el-button>
            <el-button
              v-if="whatsappLink(detail.phoneNumber)"
              tag="a"
              type="success"
              icon="ChatDotRound"
              :href="whatsappLink(detail.phoneNumber)"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ bt('openWhatsApp') }}
            </el-button>
            <span v-if="detail.phoneNumber && !whatsappLink(detail.phoneNumber)" class="muted">{{ bt('whatsappNeedsCountryCode') }}</span>
          </div>
          <el-descriptions :column="2" border>
            <el-descriptions-item :label="bt('fullName')">{{ detail.fullName || '-' }}</el-descriptions-item>
            <el-descriptions-item :label="bt('enquiryType')">{{ enquiryTypeLabel(detail.enquiryType) }}</el-descriptions-item>
            <el-descriptions-item :label="bt('emailAddress')">{{ detail.emailAddress || '-' }}</el-descriptions-item>
            <el-descriptions-item :label="bt('phoneNumber')">{{ detail.phoneNumber || '-' }}</el-descriptions-item>
            <el-descriptions-item :label="bt('createdAt')">{{ parseTime(detail.createTime) || '-' }}</el-descriptions-item>
            <el-descriptions-item :label="bt('readTime')">{{ parseTime(detail.readTime) || '-' }}</el-descriptions-item>
            <el-descriptions-item :label="bt('yourMessage')" :span="2">
              <div class="message-box">{{ detail.message }}</div>
            </el-descriptions-item>
          </el-descriptions>

          <div v-hasPermi="['boxhilltravel_manager:contact_us:reply']" class="reply-panel">
            <h4>{{ bt('replyFromAdmin') }}</h4>
            <el-input
              v-model="replyBody"
              type="textarea"
              :rows="4"
              :placeholder="bt('replyMessagePlaceholder')"
              maxlength="4000"
              show-word-limit
            />
            <div class="reply-panel-actions">
              <el-button type="primary" :loading="replySending" @click="handleSendReply">{{ bt('sendReply') }}</el-button>
            </div>
          </div>

          <div class="reply-history">
            <h4>{{ bt('replyHistory') }}</h4>
            <el-timeline v-if="replies.length">
              <el-timeline-item
                v-for="item in replies"
                :key="item.id"
                :timestamp="parseTime(item.createTime) || ''"
                :type="item.sendStatus === 'FAILED' ? 'danger' : 'primary'"
              >
                <div class="reply-history-body">{{ item.replyBody }}</div>
                <div class="reply-history-meta">
                  <span v-if="item.createByName">{{ item.createByName }} · </span>
                  <span v-if="item.sendStatus === 'FAILED'" class="reply-failed">{{ bt('replySendFailed') }}<template v-if="item.errorMessage">: {{ item.errorMessage }}</template></span>
                  <span v-else-if="item.sentAt">{{ bt('repliedAt') }} {{ parseTime(item.sentAt) }}</span>
                </div>
              </el-timeline-item>
            </el-timeline>
            <p v-else class="muted">{{ bt('noRepliesYet') }}</p>
          </div>

          <!-- Technical fields staff rarely need: folded away -->
          <el-collapse class="tech-collapse">
            <el-collapse-item :title="bt('technicalDetails')" name="tech">
              <el-descriptions :column="2" border>
                <el-descriptions-item :label="bt('id')">{{ detail.id }}</el-descriptions-item>
                <el-descriptions-item :label="bt('ipAddress')">{{ detail.ipAddress || '-' }}</el-descriptions-item>
                <el-descriptions-item :label="bt('updatedAt')">{{ parseTime(detail.updateTime) || '-' }}</el-descriptions-item>
              </el-descriptions>
            </el-collapse-item>
          </el-collapse>
        </el-card>
      </div>
    </el-drawer>
  </div>
</template>

<script setup name="CustomerContactUs" lang="ts">
import { activeFilterCount } from '@/components/BhtFilterPanel/activeFilters';
import {
  changeCustomerContactUsStatus,
  delCustomerContactUs,
  getCustomerContactUs,
  listCustomerContactUs,
  listCustomerContactUsReplies,
  replyCustomerContactUs
} from '@/api/boxhilltravel_manager/contact_us';
import type { CustomerContactUsQuery, CustomerContactUsVO, HolidaysContactUsReplyVO } from '@/api/boxhilltravel_manager/contact_us/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useDateRangeQuery } from '@/hooks/form/useDateRangeQuery';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import modal from '@/plugins/modal';
import { parseTime } from '@/utils/ruoyi';
import { useBoxhillI18n } from '../useBoxhillI18n';
import { checkPermi } from '@/utils/permission';
import { queryInt, queryText, useRouteFilter } from '../useRouteFilter';
import { whatsappLink } from '../order/orderView';
import { enquiryTypeKey, replyMailto } from './contactView';

const { bt } = useBoxhillI18n();
const canEditReadStatus = checkPermi(['boxhilltravel_manager:contact_us:edit']);

const contactUsList = ref<CustomerContactUsVO[]>([]);
const detail = ref<CustomerContactUsVO>();
const detailVisible = ref(false);
const replyBody = ref('');
const replySending = ref(false);
const replies = ref<HolidaysContactUsReplyVO[]>([]);
const total = ref(0);
const queryFormRef = ref<ElFormInstance>();
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const { dateRange, applyDateRange, resetDateRange } = useDateRangeQuery();
const { ids, multiple, handleSelectionChange } = useTableSelection<CustomerContactUsVO>(item => item.id);

const readStatusOptions = computed(() => [
  { label: bt('unread'), value: 0 },
  { label: bt('read'), value: 1 }
]);

const queryParams = ref<CustomerContactUsQuery>({
  pageNum: 1,
  pageSize: 10,
  fullName: '',
  emailAddress: '',
  phoneNumber: '',
  enquiryType: '',
  readStatus: undefined,
  params: {}
});

const getList = async () => {
  await withLoading(async () => {
    const res = await listCustomerContactUs(applyDateRange(queryParams.value));
    contactUsList.value = res.data?.rows || [];
    total.value = res.data?.total || 0;
  });
};

/** Filters in use: the empty table then offers "Clear filters" */
const filtersInUse = computed(() => activeFilterCount(queryParams.value, [], [dateRange.value]) > 0);

const handleQuery = () => {
  queryParams.value.pageNum = 1;
  getList();
};

// Opened from a link (e.g. the home page): /contact_us?readStatus=0, or ?id=… to open one message
useRouteFilter(query => {
  queryParams.value.readStatus = queryInt(query, 'readStatus');
  queryParams.value.pageNum = 1;
  const id = queryText(query, 'id');
  // handleView is declared further down; run it once setup has finished
  if (/^\d+$/.test(id)) nextTick(() => handleView({ id } as CustomerContactUsVO));
}, getList);

const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  pageSizeKey: 'pageSize',
  initialPageSize: 10,
  resetExtras: resetDateRange,
  afterReset: handleQuery
});

const handleView = async (row: CustomerContactUsVO) => {
  const res = await getCustomerContactUs(row.id);
  detail.value = res.data;
  detailVisible.value = true;
  replyBody.value = '';
  await loadReplies(row.id);
};

const loadReplies = async (id: string | number) => {
  const res = await listCustomerContactUsReplies(id);
  replies.value = res.data || [];
};

const handleSendReply = async () => {
  if (!detail.value) return;
  const body = replyBody.value.trim();
  if (!body) {
    modal.msgWarning(bt('replyRequired'));
    return;
  }
  replySending.value = true;
  try {
    await replyCustomerContactUs(detail.value.id, { replyBody: body });
    modal.msgSuccess(bt('replySentSuccess'));
    replyBody.value = '';
    const res = await getCustomerContactUs(detail.value.id);
    detail.value = res.data;
    await loadReplies(detail.value.id);
    await getList();
  } finally {
    replySending.value = false;
  }
};

const handleReadStatusChange = async (row: CustomerContactUsVO, value: string | number | boolean) => {
  const nextStatus = Number(value);
  const previousStatus = nextStatus === 1 ? 0 : 1;
  try {
    await changeCustomerContactUsStatus({ id: row.id, readStatus: nextStatus });
    modal.msgSuccess(bt('statusUpdateSuccess'));
    if (detailVisible.value && detail.value?.id === row.id) {
      const res = await getCustomerContactUs(row.id);
      detail.value = res.data;
    }
  } catch {
    row.readStatus = previousStatus;
  }
};

const handleDelete = async (row?: Partial<CustomerContactUsVO>) => {
  const contactUsIds = row?.id || ids.value;
  if (!contactUsIds || (Array.isArray(contactUsIds) && contactUsIds.length === 0)) {
    return;
  }
  await modal.confirm(bt('confirmDeleteContactUs', { ids: contactUsIds }));
  await delCustomerContactUs(contactUsIds as string | number | Array<string | number>);
  modal.msgSuccess(bt('deleteSuccess'));
  const deletedIds = Array.isArray(contactUsIds) ? contactUsIds : [contactUsIds];
  if (detailVisible.value && detail.value?.id && deletedIds.some(id => String(id) === String(detail.value?.id))) {
    detailVisible.value = false;
    detail.value = undefined;
  }
  await getList();
};

/** Website enquiry types shown in the admin's language; unknown ones as sent. */
const enquiryTypeLabel = (type?: string) => {
  const key = enquiryTypeKey(type);
  return key ? bt(key) : type || '-';
};

/** Subject of the reply email, in English: the customer reads it, not the staff. */
const replySubject = (item: CustomerContactUsVO) =>
  item.enquiryType ? `Re: ${item.enquiryType} – BoxHillTravel` : 'Re: Your enquiry – BoxHillTravel';

const readStatusLabel = (status?: number) => readStatusOptions.value.find(item => item.value === status)?.label || '-';

const readStatusTagType = (status?: number) => {
  if (status === 1) return 'success';
  if (status === 0) return 'info';
  return 'warning';
};

onMounted(() => {
  getList();
});
</script>

<style scoped>
.contact-us-detail {
  display: grid;
  gap: 16px;
}

.detail-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.detail-header h3 {
  margin: 0;
  font-size: 18px;
}

.detail-header p {
  margin: 4px 0 0;
  color: var(--el-text-color-secondary);
}

.reply-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.reply-actions .el-button + .el-button {
  margin-left: 0;
}

.muted {
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.tech-collapse {
  margin-top: 16px;
}

.message-box {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.7;
}

.reply-panel,
.reply-history {
  margin-top: 16px;
}

.reply-panel h4,
.reply-history h4 {
  margin: 0 0 8px;
  font-size: 14px;
}

.reply-panel-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

.reply-history-body {
  white-space: pre-wrap;
  word-break: break-word;
}

.reply-history-meta {
  margin-top: 4px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.reply-failed {
  color: var(--el-color-danger);
}
</style>
