<template>
  <div class="p-2 app-container workflow-my-document-page">
    <el-row :gutter="20" class="content-grid">
      <!-- Process category tree -->
      <tree-panel
        ref="treePanelRef"
        v-model:collapsed="treeCollapsed"
        :title="$t('workflow.processDefinition.processCategory')"
        :placeholder="$t('workflow.processDefinition.processCategoryPlaceholder')"
        :data="categoryOptions"
        :expanded-span="4"
        filter-field="categoryName"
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
            <el-form ref="queryFormRef" :model="queryParams" :inline="true" label-width="120px" class="query-form">
              <el-form-item :label="$t('workflow.processInstance.processDefinitionCode')" prop="flowCode">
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
                <h3>{{ $t('workflow.task.myDocuments') }}</h3>
              </div>
              <div class="toolbar-actions">
                <right-toolbar
                  v-model:show-search="showSearch"
                  :search="false"
                  @query-table="handleQuery"
                ></right-toolbar>
              </div>
            </div>
          </template>

          <el-table
            v-loading="loading"
            border
            class="data-table"
            :data="processInstanceList"
            @selection-change="handleSelectionChange"
          >
            <el-table-column type="selection" width="55" align="center" />
            <el-table-column align="center" type="index" :label="$t('workflow.processInstance.serialNumber')" width="60"></el-table-column>
            <el-table-column v-if="false" align="center" prop="id" label="id"></el-table-column>
            <el-table-column
              :show-overflow-tooltip="true"
              prop="flowName"
              align="center"
              :label="$t('workflow.processInstance.processDefinitionName')"
            ></el-table-column>
            <el-table-column align="center" prop="flowCode" :label="$t('workflow.processInstance.processDefinitionCode')"></el-table-column>
            <el-table-column align="center" prop="categoryName" :label="$t('workflow.processInstance.processCategory')"></el-table-column>
            <el-table-column align="center" prop="version" :label="$t('workflow.processInstance.versionColumn')" width="90">
              <template #default="scope">v{{ scope.row.version }}.0</template>
            </el-table-column>
            <el-table-column v-if="tab === 'running'" align="center" prop="isSuspended" :label="$t('workflow.processInstance.status')" min-width="70">
              <template #default="scope">
                <el-tag v-if="!scope.row.isSuspended" type="success">{{ $t('workflow.processInstance.active') }}</el-tag>
                <el-tag v-else type="danger">{{ $t('workflow.processInstance.suspended') }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column align="center" :label="$t('workflow.processInstance.processStatus')" min-width="70">
              <template #default="scope">
                <dict-tag :options="wf_business_status" :value="scope.row.flowStatus"></dict-tag>
              </template>
            </el-table-column>
            <el-table-column align="center" prop="createTime" :label="$t('workflow.processInstance.startTime')" width="160"></el-table-column>
            <el-table-column :label="$t('action.operation')" align="center" width="162">
              <template #default="scope">
                <el-row :gutter="10" class="mb8">
                  <el-col
                    :span="1.5"
                    v-if="
                      scope.row.flowStatus === 'draft' ||
                      scope.row.flowStatus === 'cancel' ||
                      scope.row.flowStatus === 'back'
                    "
                  >
                    <el-button type="primary" size="small" icon="Edit" @click="handleOpen(scope.row, 'update')">
                      {{ $t('workflow.task.edit') }}
                    </el-button>
                  </el-col>
                  <el-col
                    :span="1.5"
                    v-if="
                      scope.row.flowStatus === 'draft' ||
                      scope.row.flowStatus === 'cancel' ||
                      scope.row.flowStatus === 'back'
                    "
                  >
                    <el-button type="primary" size="small" icon="Delete" @click="handleDelete(scope.row)">
                      {{ $t('action.delete') }}
                    </el-button>
                  </el-col>
                </el-row>
                <el-row :gutter="10" class="mb8">
                  <el-col :span="1.5">
                    <el-button type="primary" size="small" icon="View" @click="handleOpen(scope.row, 'view')">
                      {{ $t('workflow.task.view') }}
                    </el-button>
                  </el-col>
                  <el-col :span="1.5" v-if="scope.row.flowStatus === 'waiting'">
                    <el-button
                      type="primary"
                      size="small"
                      icon="Notification"
                      @click="handleCancelProcessApply(scope.row.businessId)"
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
      </el-col>
    </el-row>
    <!-- Submit component -->
    <submitVerify ref="submitVerifyRef" @submit-callback="getList" />
  </div>
</template>

<script setup lang="ts">
import { categoryTree } from '@/api/workflow/category';
import { CategoryTreeVO } from '@/api/workflow/category/types';
import { pageByCurrent, deleteByInstanceIds, cancelProcessApply } from '@/api/workflow/instance';
import { FlowInstanceQuery, FlowInstanceVO } from '@/api/workflow/instance/types';
import workflowCommon from '@/api/workflow/workflowCommon';
import { RouterJumpVo } from '@/api/workflow/workflowCommon/types';
import TreePanel from '@/components/TreePanel/index.vue';
import { useLoading } from '@/hooks/async/useLoading';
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
// model definition table data
const processInstanceList = ref<FlowInstanceVO[]>([]);

const categoryOptions = ref<CategoryTreeVO[]>([]);
const { treeCollapsed } = useTreeCollapsed();

const tab = ref('running');
// query parameters
const queryParams = ref<FlowInstanceQuery>({
  pageNum: 1,
  pageSize: 10,
  flowCode: undefined,
  category: undefined
});

onMounted(() => {
  getList();
  getTreeselect();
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
  getList();
};
const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  pageSizeKey: 'pageSize',
  initialPageSize: 10,
  resetExtras: () => {
    queryParams.value.category = '';
  },
  afterReset: () => {
    handleQuery();
  }
});
// pagination
const getList = () => {
  withLoading(async () => {
    const resp = await pageByCurrent(queryParams.value);
    processInstanceList.value = resp.data?.rows;
    total.value = resp.data?.total;
  });
};

/** Delete button action */
const handleDelete = async (row: Partial<FlowInstanceVO>) => {
  const instanceIdList = row.id || instanceIds.value;
  await modal.confirm(t('workflow.processInstance.deleteConfirm'));
  setLoading(true);
  if ('running' === tab.value) {
    await deleteByInstanceIds(instanceIdList).finally(() => setLoading(false));
    getList();
  }
  modal.msgSuccess(t('action.deleteSuccess'));
};

/** Revoke button action */
const handleCancelProcessApply = async (businessId: string) => {
  await modal.confirm(t('workflow.task.revokeConfirm'));
  setLoading(true);
  if ('running' === tab.value) {
    const data = {
      businessId: businessId,
      message: t('workflow.task.applicantRevokedProcess')
    };
    await cancelProcessApply(data).finally(() => setLoading(false));
    getList();
  }
  modal.msgSuccess(t('workflow.task.revokeSuccess'));
};

// handle
const handleOpen = async (row, type) => {
  const routerJumpVo = reactive<RouterJumpVo>({
    businessId: row.businessId,
    taskId: row.id,
    type: type,
    formCustom: row.formCustom,
    formPath: row.formPath
  });
  workflowCommon.routerJump(routerJumpVo);
};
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
