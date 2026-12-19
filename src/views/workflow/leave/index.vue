<template>
  <div class="p-2 app-container workflow-leave-page">
    <div class="search-wrap">
      <el-card shadow="hover" class="search-panel" :class="{ 'is-collapsed': !showSearch }">
        <template #header>
          <div class="panel-heading search-panel-toggle" @click.stop="showSearch = !showSearch">
            <div><h3>{{ $t('system.user.searchFilters') }}</h3></div>
          </div>
        </template>
        <el-form ref="queryFormRef" :model="queryParams" :inline="true" class="query-form">
          <el-form-item :label="$t('workflow.leave.leaveDays')" prop="startLeaveDays">
            <el-input
              v-model="queryParams.startLeaveDays"
              :placeholder="$t('workflow.leave.leaveDaysPlaceholder2')"
              clearable
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item prop="endLeaveDays">{{ $t('workflow.leave.to') }}</el-form-item>
          <el-form-item prop="endLeaveDays">
            <el-input
              v-model="queryParams.endLeaveDays"
              :placeholder="$t('workflow.leave.leaveDaysPlaceholder2')"
              clearable
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" icon="Search" @click="handleQuery">{{ $t('action.query') }}</el-button>
            <el-button icon="Refresh" @click="resetQuery">{{ $t('action.reset') }}</el-button>
          </el-form-item>
        </el-form>
      </el-card>
    </div>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ $t('workflow.leave.leaveList') }}</h3>
          </div>
          <div class="toolbar-actions">
            <el-button v-hasPermi="['workflow:leave:add']" type="primary" plain icon="Plus" @click="handleAdd">
              {{ $t('action.add') }}
            </el-button>
            <el-button
              v-hasPermi="['workflow:leave:export']"
              type="warning"
              plain
              icon="Download"
              @click="handleExport"
            >
              {{ $t('action.export') }}
            </el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
          </div>
        </div>
      </template>

      <el-table
        v-loading="loading"
        border
        class="data-table"
        :data="leaveList"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="55" align="center" />
        <el-table-column v-if="false" :label="$t('workflow.processDefinition.primaryKey')" align="center" prop="id" />
        <el-table-column :label="$t('workflow.leave.leaveType')" align="center">
          <template #default="scope">
            <el-tag>{{ options.find(e => e.value === scope.row.leaveType)?.label }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="$t('workflow.leave.startTime')" align="center" prop="startDate">
          <template #default="scope">
            <span>{{ parseTime(scope.row.startDate, '{y}-{m}-{d}') }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="$t('workflow.leave.endTime')" align="center" prop="endDate">
          <template #default="scope">
            <span>{{ parseTime(scope.row.endDate, '{y}-{m}-{d}') }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="$t('workflow.leave.leaveDays')" align="center" prop="leaveDays" />
        <el-table-column :label="$t('workflow.leave.leaveReason')" align="center" prop="remark" />
        <el-table-column align="center" :label="$t('workflow.processInstance.processStatus')" min-width="70">
          <template #default="scope">
            <dict-tag :options="wf_business_status" :value="scope.row.status"></dict-tag>
          </template>
        </el-table-column>
        <el-table-column :label="$t('action.operation')" align="center" width="162">
          <template #default="scope">
            <el-row :gutter="10" class="mb8">
              <el-col
                :span="1.5"
                v-if="scope.row.status === 'draft' || scope.row.status === 'cancel' || scope.row.status === 'back'"
              >
                <el-button
                  v-hasPermi="['workflow:leave:edit']"
                  size="small"
                  type="primary"
                  icon="Edit"
                  @click="handleUpdate(scope.row)"
                >
                  {{ $t('action.edit') }}
                </el-button>
              </el-col>
              <el-col
                :span="1.5"
                v-if="scope.row.status === 'draft' || scope.row.status === 'cancel' || scope.row.status === 'back'"
              >
                <el-button
                  v-hasPermi="['workflow:leave:remove']"
                  size="small"
                  type="primary"
                  icon="Delete"
                  @click="handleDelete(scope.row)"
                >
                  {{ $t('action.delete') }}
                </el-button>
              </el-col>
            </el-row>
            <el-row :gutter="10" class="mb8">
              <el-col :span="1.5">
                <el-button type="primary" size="small" icon="View" @click="handleView(scope.row)">{{ $t('workflow.task.view') }}</el-button>
              </el-col>
              <el-col :span="1.5" v-if="scope.row.status === 'waiting'">
                <el-button
                  size="small"
                  type="primary"
                  icon="Notification"
                  @click="handleCancelProcessApply(scope.row.id)"
                >
                  {{ $t('workflow.task.revoke') }}
                </el-button>
              </el-col>
            </el-row>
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
  </div>
</template>

<script setup name="Leave" lang="ts">
import { useRoute } from 'vue-router';
import { cancelProcessApply } from '@/api/workflow/instance';
import { delLeave, listLeave } from '@/api/workflow/leave';
import { LeaveForm, LeaveQuery, LeaveVO } from '@/api/workflow/leave/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import modal from '@/plugins/modal';
import tab from '@/plugins/tab';
import router from '@/router';
import { useDict } from '@/utils/dict';
import { download as requestDownload } from '@/utils/request';
import { parseTime } from '@/utils/ruoyi';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const route = useRoute();
const { wf_business_status } = toRefs<any>(useDict('wf_business_status'));
const leaveList = ref<LeaveVO[]>([]);
const { loading, setLoading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const { ids, single, multiple, handleSelectionChange } = useTableSelection<LeaveVO>(item => item.id);
const total = ref(0);
const options = [
  {
    value: '1',
    label: t('workflow.leave.leaveTypeCasual')
  },
  {
    value: '2',
    label: t('workflow.leave.leaveTypeCompensatory')
  },
  {
    value: '3',
    label: t('workflow.leave.leaveTypeSick')
  },
  {
    value: '4',
    label: t('workflow.leave.leaveTypeMarriage')
  }
];

const queryFormRef = ref<ElFormInstance>();

const data = reactive<PageData<LeaveForm, LeaveQuery>>({
  form: {},
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    startLeaveDays: undefined,
    endLeaveDays: undefined
  },
  rules: {}
});

const { queryParams } = toRefs(data);

/** Query the leave list */
const getList = async () => {
  await withLoading(async () => {
    const res = await listLeave(queryParams.value);
    leaveList.value = res.data?.rows;
    total.value = res.data?.total;
  });
};

/** Search button action */
const handleQuery = () => {
  queryParams.value.pageNum = 1;
  getList();
};

const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  afterReset: () => {
    handleQuery();
  }
});

/** Add button action */
const handleAdd = () => {
  tab.closePage(route);
  router.push({
    path: `/workflow/leaveEdit/index`,
    query: {
      type: 'add'
    }
  });
};

/** Edit button action */
const handleUpdate = (row?: Partial<LeaveVO>) => {
  tab.closePage(route);
  router.push({
    path: `/workflow/leaveEdit/index`,
    query: {
      id: row.id,
      type: 'update'
    }
  });
};

/** View button action */
const handleView = (row?: Partial<LeaveVO>) => {
  tab.closePage(route);
  router.push({
    path: `/workflow/leaveEdit/index`,
    query: {
      id: row.id,
      type: 'view'
    }
  });
};

/** Delete button action */
const handleDelete = async (row?: Partial<LeaveVO>) => {
  const leaveIds = row?.id || ids.value;
  await modal.confirm(t('workflow.leave.deleteConfirm', { ids: leaveIds }));
  await delLeave(leaveIds);
  modal.msgSuccess(t('action.deleteSuccess'));
  await getList();
};

/** Export button action */
const handleExport = () => {
  requestDownload(
    'workflow/leave/export',
    {
      ...queryParams.value
    },
    `leave_${new Date().getTime()}.xlsx`
  );
};

/** Revoke button action */
const handleCancelProcessApply = async (id: string) => {
  await modal.confirm(t('workflow.task.revokeConfirm'));
  setLoading(true);
  const data = {
    businessId: id,
    message: t('workflow.task.applicantRevokedProcess')
  };
  await cancelProcessApply(data).finally(() => setLoading(false));
  await getList();
  modal.msgSuccess(t('workflow.task.revokeSuccess'));
};
onMounted(() => {
  getList();
});
</script>
