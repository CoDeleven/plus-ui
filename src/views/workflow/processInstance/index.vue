<template>
  <div class="p-2 app-container workflow-process-instance-page">
    <el-row :gutter="20" class="content-grid">
      <!-- Process category tree -->
      <tree-panel
        ref="treePanelRef"
        v-model:collapsed="treeCollapsed"
        :title="$t('workflow.processDefinition.processCategory')"
        :placeholder="$t('workflow.processDefinition.processCategoryPlaceholder')"
        :data="categoryOptions"
        :expanded-span="4"
        filter-field="label"
        @node-click="handleNodeClick"
      />
      <el-col
        :lg="treeCollapsed ? 23 : 20"
        :xs="24"
        class="tree-content-col content-main"
        :class="{ 'is-tree-collapsed': treeCollapsed }"
      >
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
                <h3>{{ $t('workflow.processInstance.processInstance') }}</h3>
              </div>
              <div class="toolbar-actions">
                <el-button
                  v-hasPermi="['workflow:instance:remove']"
                  type="danger"
                  plain
                  icon="Delete"
                  :disabled="multiple"
                  @click="() => handleDelete()"
                >
                  {{ $t('action.delete') }}
                </el-button>
                <right-toolbar
                  v-model:show-search="showSearch"
                  :search="false"
                  @query-table="handleQuery"
                ></right-toolbar>
              </div>
            </div>
          </template>
          <el-tabs v-model="tab" @tab-click="changeTab">
            <el-tab-pane name="running" :label="$t('workflow.processInstance.running')"></el-tab-pane>
            <el-tab-pane name="finish" :label="$t('workflow.processInstance.finished')"></el-tab-pane>
            <el-table
              v-loading="loading"
              border
              class="data-table"
              :data="processInstanceList"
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
              <el-table-column :show-overflow-tooltip="true" align="center" width="120" :label="$t('workflow.processInstance.processDefinitionName')">
                <template #default="scope">
                  <span>{{ scope.row.flowName }}v{{ scope.row.version }}</span>
                </template>
              </el-table-column>
              <el-table-column align="center" prop="flowCode" width="120" :label="$t('workflow.processInstance.processKey')"></el-table-column>
              <el-table-column align="center" prop="categoryName" :label="$t('workflow.processInstance.processCategory')"></el-table-column>
              <el-table-column align="center" prop="nodeName" :label="$t('workflow.processInstance.taskName')"></el-table-column>
              <el-table-column
                align="center"
                prop="createByName"
                :show-overflow-tooltip="true"
                :label="$t('workflow.processInstance.applicant')"
              ></el-table-column>
              <el-table-column align="center" prop="version" :label="$t('workflow.processInstance.versionColumn')" width="90">
                <template #default="scope">v{{ scope.row.version }}.0</template>
              </el-table-column>
              <el-table-column
                v-if="tab === 'running'"
                v-hasPermi="['workflow:instance:active']"
                align="center"
                prop="isSuspended"
                :label="$t('workflow.processInstance.status')"
                min-width="70"
              >
                <template #default="scope">
                  <el-tag v-if="!scope.row.isSuspended" type="success">{{ $t('workflow.processInstance.active') }}</el-tag>
                  <el-tag v-else type="danger">{{ $t('workflow.processInstance.suspended') }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column align="center" :label="$t('workflow.processInstance.processStatus')" min-width="80">
                <template #default="scope">
                  <dict-tag :options="wf_business_status" :value="scope.row.flowStatus"></dict-tag>
                </template>
              </el-table-column>
              <el-table-column align="center" prop="createTime" :label="$t('workflow.processInstance.startTime')" width="160"></el-table-column>
              <el-table-column
                v-if="tab === 'finish'"
                align="center"
                prop="updateTime"
                :label="$t('workflow.processInstance.endTime')"
                width="160"
              ></el-table-column>
              <el-table-column :label="$t('action.operation')" align="center" :width="165" fixed="right">
                <template #default="scope">
                  <el-row v-if="tab === 'running'" :gutter="10" class="mb8">
                    <el-col :span="1.5">
                      <el-popover
                        :ref="el => setPopoverRef(el, scope.$index)"
                        trigger="click"
                        placement="left"
                        :width="300"
                      >
                        <el-input
                          v-model="deleteReason"
                          resize="none"
                          :rows="3"
                          type="textarea"
                          :placeholder="$t('workflow.processInstance.invalidReasonPlaceholder')"
                        />
                        <div style="text-align: right; margin: 5px 0px 0px 0px">
                          <el-button size="small" text @click="cancelPopover(scope.$index)">{{ $t('workflow.processInstance.cancel') }}</el-button>
                          <el-button size="small" type="primary" @click="handleInvalid(scope.row)">{{ $t('workflow.processInstance.confirm') }}</el-button>
                        </div>
                        <template #reference>
                          <el-button type="danger" size="small" icon="CircleClose">{{ $t('workflow.processInstance.invalidate') }}</el-button>
                        </template>
                      </el-popover>
                    </el-col>
                    <el-col :span="1.5">
                      <el-button
                        v-hasPermi="['workflow:instance:remove']"
                        type="danger"
                        size="small"
                        icon="Delete"
                        @click="handleDelete(scope.row)"
                      >
                        {{ $t('action.delete') }}
                      </el-button>
                    </el-col>
                  </el-row>
                  <el-row :gutter="10" class="mb8">
                    <el-col :span="1.5">
                      <el-button
                        v-hasPermi="['workflow:instance:query']"
                        type="primary"
                        size="small"
                        icon="View"
                        @click="handleView(scope.row)"
                      >
                        {{ $t('workflow.processInstance.view') }}
                      </el-button>
                    </el-col>
                    <el-col :span="1.5">
                      <el-button
                        v-hasPermi="['workflow:instance:variableQuery']"
                        type="primary"
                        size="small"
                        icon="Document"
                        @click="handleInstanceVariable(scope.row)"
                      >
                        {{ $t('workflow.processInstance.variables') }}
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
              @pagination="handleQuery"
            />
          </el-tabs>
        </el-card>
      </el-col>
    </el-row>
    <el-dialog
      v-if="processDefinitionDialog.visible"
      v-model="processDefinitionDialog.visible"
      :title="processDefinitionDialog.title"
      width="70%"
    >
      <el-table v-loading="loading" :data="processDefinitionHistoryList">
        <el-table-column fixed align="center" type="index" :label="$t('workflow.processInstance.serialNumber')" width="60"></el-table-column>
        <el-table-column fixed align="center" prop="name" :label="$t('workflow.processInstance.processDefinitionNameColumn')"></el-table-column>
        <el-table-column fixed align="center" prop="nodeName" :label="$t('workflow.processInstance.taskName')"></el-table-column>
        <el-table-column align="center" prop="key" :label="$t('workflow.processInstance.processKeyColumn')"></el-table-column>
        <el-table-column align="center" prop="version" :label="$t('workflow.processInstance.versionColumn')" width="90">
          <template #default="scope">v{{ scope.row.version }}.0</template>
        </el-table-column>
        <el-table-column
          v-hasPermi="['workflow:instance:active']"
          align="center"
          prop="suspensionState"
          :label="$t('workflow.processInstance.status')"
          min-width="70"
        >
          <template #default="scope">
            <el-tag v-if="scope.row.suspensionState == 1" type="success">{{ $t('workflow.processInstance.active') }}</el-tag>
            <el-tag v-else type="danger">{{ $t('workflow.processInstance.suspended') }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column
          align="center"
          prop="deploymentTime"
          :label="$t('workflow.processInstance.deployTime')"
          :show-overflow-tooltip="true"
        ></el-table-column>
      </el-table>
    </el-dialog>
    <!-- Process variables start -->
    <el-dialog
      v-model="variableVisible"
      v-if="variableVisible"
      draggable
      :title="$t('workflow.processInstance.processVariables')"
      width="60%"
      :close-on-click-modal="false"
    >
      <el-card v-loading="variableLoading">
        <template #header>
          <div class="clearfix">
            <span>
              {{ $t('workflow.processInstance.processDefinitionNameColumn') }}：
              <el-tag>{{ processDefinitionName }}</el-tag>
            </span>
          </div>
        </template>
        <div class="max-h-500px overflow-y-auto">
          <VueJsonPretty :data="formatToJsonObject(variables)" />
        </div>
      </el-card>
      <el-card v-loading="variableLoading">
        <el-form ref="ruleFormRef" :model="form" :inline="true" :rules="rules" label-width="120px">
          <el-form-item :label="$t('workflow.processInstance.variableKey')" prop="key">
            <el-input v-model="form.key" :placeholder="$t('workflow.processInstance.variableKeyPlaceholder')" />
          </el-form-item>
          <el-form-item :label="$t('workflow.processInstance.variableValue')" prop="value">
            <el-input v-model="form.value" :placeholder="$t('workflow.processInstance.variableValuePlaceholder')" />
          </el-form-item>
          <el-form-item>
            <el-button v-hasPermi="['workflow:instance:variable']" type="primary" @click="handleVariable(ruleFormRef)">
              {{ $t('workflow.processInstance.confirm') }}
            </el-button>
          </el-form-item>
        </el-form>
      </el-card>
    </el-dialog>
    <!-- Process variables end -->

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
import { ElForm, FormInstance, type TabsPaneContext } from 'element-plus';
import { ref } from 'vue';
import VueJsonPretty from 'vue-json-pretty';
import { UserVO } from '@/api/system/user/types';
import { categoryTree } from '@/api/workflow/category';
import { CategoryTreeVO } from '@/api/workflow/category/types';
import {
  pageByRunning,
  pageByFinish,
  deleteByInstanceIds,
  deleteHisByInstanceIds,
  instanceVariable,
  invalid,
  updateVariable
} from '@/api/workflow/instance';
import { FlowInstanceQuery, FlowInstanceVO } from '@/api/workflow/instance/types';
import 'vue-json-pretty/lib/styles.css';
import workflowCommon from '@/api/workflow/workflowCommon';
import { RouterJumpVo } from '@/api/workflow/workflowCommon/types';
import TreePanel from '@/components/TreePanel/index.vue';
import UserSelect from '@/components/UserSelect/index.vue';
import { useLoading } from '@/hooks/async/useLoading';
import { useDialogState } from '@/hooks/dialog/useDialogState';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import { useTreeCollapsed } from '@/hooks/tree/useTreeCollapsed';
import modal from '@/plugins/modal';
import { useDict } from '@/utils/dict';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const { wf_business_status } = toRefs<any>(useDict('wf_business_status'));
const queryFormRef = ref<ElFormInstance>();
const treePanelRef = ref<InstanceType<typeof TreePanel>>();
const popoverRefs = ref<Record<number, { hide?: () => void } | null>>({});
const setPopoverRef = (el: unknown, index: number) => {
  if (el) {
    popoverRefs.value[index] = el as { hide?: () => void };
  }
};
const form = ref<Record<string, any>>({
  instanceId: undefined,
  key: undefined,
  value: undefined
});
const ruleFormRef = ref<FormInstance>();
const userSelectRef = ref<InstanceType<typeof UserSelect>>();
const { loading, setLoading, withLoading } = useLoading(true);
const {
  ids: instanceIds,
  single,
  multiple,
  handleSelectionChange
} = useTableSelection<FlowInstanceVO>(item => item.id);
const { showSearch } = useSearchToggle();
// total count
const total = ref(0);
// instance id
const instanceId = ref(undefined);

// whether process variables are shown
const variableVisible = ref(false);
const variableLoading = ref(true);
const variables = ref<string>('');
// process definition name
const processDefinitionName = ref();
// model definition table data
const processInstanceList = ref<FlowInstanceVO[]>([]);
const processDefinitionHistoryList = ref<Array<any>>([]);
const categoryOptions = ref<CategoryTreeVO[]>([]);
const { treeCollapsed } = useTreeCollapsed();

const { dialog: processDefinitionDialog } = useDialogState(t('workflow.processInstance.processDefinitionHistory'));

const tab = ref('running');
// invalidation reason
const deleteReason = ref('');

// applicant ids
const selectUserIds = ref<Array<number | string>>([]);
// applicant selection count
const userSelectCount = ref(0);
// query parameters
const queryParams = ref<FlowInstanceQuery>({
  pageNum: 1,
  pageSize: 10,
  nodeName: undefined,
  flowName: undefined,
  flowCode: undefined,
  createByIds: [],
  category: undefined
});

/** Tree node click handler */
const handleNodeClick = (data: CategoryTreeVO) => {
  queryParams.value.category = data.id;
  if (data.id === '0') {
    queryParams.value.category = '';
  }
  handleQuery();
};
/** Query the process category dropdown tree structure */
const getTreeselect = async () => {
  const res = await categoryTree();
  categoryOptions.value = res.data;
};

/** Search button action */
const handleQuery = () => {
  if ('running' === tab.value) {
    getProcessInstanceRunningList();
  } else {
    getProcessInstanceFinishList();
  }
};
const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  pageSizeKey: 'pageSize',
  initialPageSize: 10,
  resetExtras: () => {
    queryParams.value.category = '';
    queryParams.value.createByIds = [];
    userSelectCount.value = 0;
    selectUserIds.value = [];
  },
  afterReset: () => {
    handleQuery();
  }
});
// pagination
const getProcessInstanceRunningList = () => {
  withLoading(async () => {
    const resp = await pageByRunning(queryParams.value);
    processInstanceList.value = resp.data?.rows;
    total.value = resp.data?.total;
  });
};
// pagination
const getProcessInstanceFinishList = () => {
  withLoading(async () => {
    const resp = await pageByFinish(queryParams.value);
    processInstanceList.value = resp.data?.rows;
    total.value = resp.data?.total;
  });
};

/** Delete button action */
const handleDelete = async (row?: Partial<FlowInstanceVO>) => {
  const instanceIdList = row?.id ?? instanceIds.value;
  await modal.confirm(t('workflow.processInstance.deleteConfirm'));
  setLoading(true);
  if ('running' === tab.value) {
    await deleteByInstanceIds(instanceIdList).finally(() => setLoading(false));
    getProcessInstanceRunningList();
  } else {
    await deleteHisByInstanceIds(instanceIdList).finally(() => setLoading(false));
    getProcessInstanceFinishList();
  }
  modal.msgSuccess(t('action.deleteSuccess'));
};
const changeTab = async (pane: TabsPaneContext) => {
  processInstanceList.value = [];
  queryParams.value.pageNum = 1;
  if ('running' === pane.paneName) {
    getProcessInstanceRunningList();
  } else {
    getProcessInstanceFinishList();
  }
};
/** Invalidate button action */
const handleInvalid = async (row: Partial<FlowInstanceVO>) => {
  await modal.confirm(t('workflow.processInstance.invalidConfirm'));
  setLoading(true);
  if ('running' === tab.value) {
    const param = {
      id: row.id,
      comment: deleteReason.value
    };
    await invalid(param).finally(() => setLoading(false));
    getProcessInstanceRunningList();
    modal.msgSuccess(t('workflow.processInstance.operationSuccess'));
  }
};
const cancelPopover = async (index: number) => {
  popoverRefs.value[index]?.hide?.();
};
/** View button action */
const handleView = row => {
  const routerJumpVo = reactive<RouterJumpVo>({
    businessId: row.businessId,
    taskId: row.id,
    type: 'view',
    formCustom: row.formCustom,
    formPath: row.formPath
  });
  workflowCommon.routerJump(routerJumpVo);
};

// query process variables
const handleInstanceVariable = async (row: Partial<FlowInstanceVO>) => {
  instanceId.value = row.id;
  variableLoading.value = true;
  variableVisible.value = true;
  processDefinitionName.value = row.flowName;
  const data = await instanceVariable(row.id);
  variables.value = data.data.variable;
  variableLoading.value = false;
  form.value.instanceId = undefined;
  form.value.key = undefined;
  form.value.value = undefined;
};

/**
 * Convert JSON string to object
 * @param data raw data
 */
function formatToJsonObject(data: string) {
  try {
    return JSON.parse(data);
  } catch (error) {
    return data;
  }
}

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
const rules = reactive<Record<string, any>>({
  key: [
    {
      required: true,
      message: t('workflow.processInstance.keyRequired'),
      trigger: 'blur'
    }
  ],
  value: [
    {
      required: true,
      message: t('workflow.processInstance.variableValueRequired'),
      trigger: 'blur'
    }
  ]
});

const handleVariable = async (formEl: FormInstance | undefined) => {
  await formEl.validate(async (valid, fields) => {
    if (valid) {
      form.value.instanceId = instanceId.value;
      await modal.confirm(t('workflow.processInstance.submitConfirm'));
      await updateVariable(form.value);
      modal.msgSuccess(t('workflow.processInstance.operationSuccess'));
      const data = await instanceVariable(instanceId.value);
      variables.value = data.data.variable;
    }
  });
};

onMounted(() => {
  getProcessInstanceRunningList();
  getTreeselect();
});
</script>

<style lang="scss" scoped>
@use '@/assets/styles/components/page-shell' as pageShell;

@include pageShell.tree-table-crud-page;

.content-main {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
