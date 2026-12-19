<template>
  <div class="p-2 app-container workflow-task-waiting-page">
    <div class="search-wrap">
      <el-card shadow="hover" class="search-panel" :class="{ 'is-collapsed': !showSearch }">
        <template #header>
          <div class="panel-heading search-panel-toggle" @click.stop="showSearch = !showSearch">
            <div><h3>{{ $t('system.user.searchFilters') }}</h3></div>
          </div>
        </template>
        <el-form ref="queryFormRef" :model="queryParams" :inline="true" class="query-form">
          <el-form-item>
            <el-badge :value="userSelectCount" :max="10" class="item">
              <el-button type="primary" @click="openUserSelect">{{ $t('workflow.processInstance.selectApplicant') }}</el-button>
            </el-badge>
          </el-form-item>
          <el-form-item :label="$t('workflow.processInstance.taskName')" prop="nodeName">
            <el-input v-model="queryParams.nodeName" :placeholder="$t('workflow.processInstance.taskNamePlaceholder')" @keyup.enter="handleQuery" />
          </el-form-item>
          <el-form-item :label="$t('workflow.processInstance.processDefinitionName')" label-width="100" prop="flowName">
            <el-input v-model="queryParams.flowName" :placeholder="$t('workflow.processInstance.processDefinitionNamePlaceholder')" @keyup.enter="handleQuery" />
          </el-form-item>
          <el-form-item :label="$t('workflow.processInstance.processDefinitionCode')" label-width="100" prop="flowCode">
            <el-input v-model="queryParams.flowCode" :placeholder="$t('workflow.processInstance.processDefinitionCodePlaceholder')" @keyup.enter="handleQuery" />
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
            <h3>{{ $t('workflow.task.waitingTasks') }}</h3>
          </div>
          <div class="toolbar-actions">
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="handleQuery"></right-toolbar>
          </div>
        </div>
      </template>

      <el-table
        v-loading="loading"
        border
        class="data-table"
        :data="taskList"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="55" align="center" />
        <el-table-column align="center" type="index" :label="$t('workflow.processInstance.serialNumber')" width="60"></el-table-column>
        <el-table-column
          :show-overflow-tooltip="true"
          prop="businessCode"
          align="center"
          :label="$t('workflow.processInstance.businessCode')"
        ></el-table-column>
        <el-table-column
          :show-overflow-tooltip="true"
          prop="businessTitle"
          align="center"
          :label="$t('workflow.processInstance.businessTitle')"
        ></el-table-column>
        <el-table-column
          :show-overflow-tooltip="true"
          prop="flowName"
          align="center"
          :label="$t('workflow.processInstance.processDefinitionName')"
        ></el-table-column>
        <el-table-column align="center" prop="flowCode" :label="$t('workflow.processInstance.processKey')"></el-table-column>
        <el-table-column align="center" prop="categoryName" :label="$t('workflow.processInstance.processCategory')"></el-table-column>
        <el-table-column align="center" prop="nodeName" :label="$t('workflow.processInstance.taskName')"></el-table-column>
        <el-table-column align="center" prop="createByName" :label="$t('workflow.processInstance.applicant')"></el-table-column>
        <el-table-column align="center" :label="$t('workflow.task.assignee')" min-width="180">
          <template #default="scope">
            <UserNameDisplay :content="scope.row.assigneeNames" />
          </template>
        </el-table-column>
        <el-table-column align="center" :label="$t('workflow.task.flowStatus')" prop="flowStatusName" min-width="70">
          <template #default="scope">
            <dict-tag :options="wf_business_status" :value="scope.row.flowStatus"></dict-tag>
          </template>
        </el-table-column>
        <el-table-column align="center" prop="createTime" :label="$t('action.createTime')" width="160"></el-table-column>
        <el-table-column :label="$t('action.operation')" align="center" width="200">
          <template #default="scope">
            <el-button type="primary" size="small" icon="Edit" @click="handleOpen(scope.row)">{{ $t('workflow.task.handle') }}</el-button>
          </template>
        </el-table-column>
      </el-table>
      <pagination
        v-show="total > 0"
        v-model:page="queryParams.pageNum"
        v-model:limit="queryParams.pageSize"
        :total="total"
        @pagination="handleQuery"
      />
    </el-card>
    <!-- Applicant -->
    <UserSelect
      ref="userSelectRef"
      :multiple="true"
      :data="selectUserIds"
      @confirm-call-back="userSelectCallBack"
    ></UserSelect>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { UserVO } from '@/api/system/user/types';
import { pageByTaskWait } from '@/api/workflow/task';
import { TaskQuery, FlowTaskVO } from '@/api/workflow/task/types';
import workflowCommon from '@/api/workflow/workflowCommon';
import { RouterJumpVo } from '@/api/workflow/workflowCommon/types';
import UserNameDisplay from '@/components/Process/UserNameDisplay.vue';
import UserSelect from '@/components/UserSelect/index.vue';
import { useLoading } from '@/hooks/async/useLoading';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import { useDict } from '@/utils/dict';

const { wf_business_status } = toRefs<any>(useDict('wf_business_status'));

const userSelectRef = ref<InstanceType<typeof UserSelect>>();
// submit component
const queryFormRef = ref<ElFormInstance>();
const { loading, withLoading } = useLoading(true);
const { ids, single, multiple, handleSelectionChange } = useTableSelection<any>(item => item.id);
const { showSearch } = useSearchToggle();
// total count
const total = ref(0);
// model definition table data
const taskList = ref([]);

// applicant ids
const selectUserIds = ref<Array<number | string>>([]);
// applicant selection count
const userSelectCount = ref(0);
// query parameters
const queryParams = ref<TaskQuery>({
  pageNum: 1,
  pageSize: 10,
  nodeName: undefined,
  flowName: undefined,
  flowCode: undefined,
  createByIds: []
});
const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  pageSizeKey: 'pageSize',
  initialPageSize: 10,
  resetExtras: () => {
    queryParams.value.createByIds = [];
    userSelectCount.value = 0;
    selectUserIds.value = [];
  },
  afterReset: () => {
    handleQuery();
  }
});
onMounted(() => {
  getWaitingList();
});
/** Search button action */
const handleQuery = () => {
  getWaitingList();
};
// pagination
const getWaitingList = () => {
  withLoading(async () => {
    const resp = await pageByTaskWait(queryParams.value);
    taskList.value = resp.data?.rows;
    total.value = resp.data?.total;
  });
};
// handle
const handleOpen = async (row: Partial<FlowTaskVO>) => {
  const routerJumpVo = reactive<RouterJumpVo>({
    businessId: row.businessId,
    taskId: row.id,
    type: 'approval',
    formCustom: row.formCustom,
    formPath: row.formPath
  });
  workflowCommon.routerJump(routerJumpVo);
};
// open applicant selection
const openUserSelect = () => {
  userSelectRef.value.open();
};
// confirm applicant selection
const userSelectCallBack = (data: UserVO[]) => {
  userSelectCount.value = 0;
  selectUserIds.value = [];
  queryParams.value.createByIds = [];

  if (data && data.length > 0) {
    userSelectCount.value = data.length;
    selectUserIds.value = data.map(item => item.userId);
    queryParams.value.createByIds = selectUserIds.value;
  }
};
</script>
