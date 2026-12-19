<template>
  <div class="p-2 app-container workflow-task-finish-page">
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
            <h3>{{ $t('workflow.task.finishedTasks') }}</h3>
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
        <el-table-column align="center" prop="flowName" width="120" :label="$t('workflow.processInstance.processDefinitionName')"></el-table-column>
        <el-table-column align="center" prop="flowCode" width="120" :label="$t('workflow.processInstance.processKey')"></el-table-column>
        <el-table-column align="center" prop="categoryName" :label="$t('workflow.processInstance.processCategory')"></el-table-column>
        <el-table-column align="center" prop="version" :label="$t('workflow.processInstance.versionColumn')" width="90">
          <template #default="scope">v{{ scope.row.version }}.0</template>
        </el-table-column>
        <el-table-column
          align="center"
          prop="nodeName"
          :show-overflow-tooltip="true"
          :label="$t('workflow.processInstance.taskName')"
        ></el-table-column>
        <el-table-column
          align="center"
          prop="createByName"
          :show-overflow-tooltip="true"
          :label="$t('workflow.processInstance.applicant')"
        ></el-table-column>
        <el-table-column align="center" prop="approverName" :label="$t('workflow.task.assignee')" min-width="180">
          <template #default="scope">
            <UserNameDisplay :content="scope.row.approverName" />
          </template>
        </el-table-column>
        <el-table-column align="center" :label="$t('workflow.task.flowStatus')" prop="flowStatus" min-width="80">
          <template #default="scope">
            <dict-tag :options="wf_business_status" :value="scope.row.flowStatus"></dict-tag>
          </template>
        </el-table-column>
        <el-table-column align="center" :label="$t('workflow.task.taskStatus')" prop="flowTaskStatus" min-width="80">
          <template #default="scope">
            <dict-tag :options="wf_task_status" :value="scope.row.flowTaskStatus"></dict-tag>
          </template>
        </el-table-column>
        <el-table-column
          align="center"
          prop="createTime"
          :label="$t('action.createTime')"
          :show-overflow-tooltip="true"
          width="150"
        ></el-table-column>
        <el-table-column :label="$t('action.operation')" align="center" width="200">
          <template #default="scope">
            <el-button type="primary" size="small" icon="View" @click="handleView(scope.row)">{{ $t('workflow.task.view') }}</el-button>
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
import { pageByTaskFinish } from '@/api/workflow/task';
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
const { wf_task_status } = toRefs<any>(useDict('wf_task_status'));

const queryFormRef = ref<ElFormInstance>();

const userSelectRef = ref<InstanceType<typeof UserSelect>>();
const { loading, withLoading } = useLoading(true);
const { ids, single, multiple, handleSelectionChange } = useTableSelection<any>(item => item.id);
const { showSearch } = useSearchToggle();
// total count
const total = ref(0);
// model definition table data
const taskList = ref([]);
// query parameters
const queryParams = ref<TaskQuery>({
  pageNum: 1,
  pageSize: 10,
  nodeName: undefined,
  flowName: undefined,
  flowCode: undefined,
  createByIds: []
});
// applicant ids
const selectUserIds = ref<Array<number | string>>([]);
// applicant selection count
const userSelectCount = ref(0);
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
/** Search button action */
const handleQuery = () => {
  getFinishList();
};
const getFinishList = () => {
  withLoading(async () => {
    const resp = await pageByTaskFinish(queryParams.value);
    taskList.value = resp.data?.rows;
    total.value = resp.data?.total;
  });
};
/** View button action */
const handleView = (row: Partial<FlowTaskVO>) => {
  const routerJumpVo = reactive<RouterJumpVo>({
    businessId: row.businessId,
    taskId: row.id,
    type: 'view',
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
onMounted(() => {
  getFinishList();
});
</script>
