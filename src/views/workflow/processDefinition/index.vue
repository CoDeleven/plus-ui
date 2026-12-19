<template>
  <div class="p-2 app-container workflow-process-definition-page">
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
              <el-form-item :label="$t('workflow.processDefinition.processDefinitionName')" prop="flowName">
                <el-input
                  v-model="queryParams.flowName"
                  :placeholder="$t('workflow.processDefinition.processDefinitionNamePlaceholder')"
                  clearable
                  @keyup.enter="handleQuery"
                />
              </el-form-item>
              <el-form-item :label="$t('workflow.processDefinition.processDefinitionCode')" prop="flowCode">
                <el-input
                  v-model="queryParams.flowCode"
                  :placeholder="$t('workflow.processDefinition.processDefinitionCodePlaceholder')"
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
                <h3>{{ $t('workflow.processDefinition.processDefinition') }}</h3>
              </div>
              <div class="toolbar-actions">
                <el-button v-hasPermi="['workflow:definition:add']" type="primary" icon="Plus" @click="handleAdd()">
                  {{ $t('action.add') }}
                </el-button>
                <el-button
                  v-hasPermi="['workflow:definition:edit']"
                  type="success"
                  icon="Edit"
                  :disabled="single"
                  @click="handleUpdate()"
                >
                  {{ $t('action.edit') }}
                </el-button>
                <el-button
                  v-hasPermi="['workflow:definition:remove']"
                  type="danger"
                  icon="Delete"
                  :disabled="multiple"
                  @click="handleDelete()"
                >
                  {{ $t('action.delete') }}
                </el-button>
                <el-button
                  v-hasPermi="['workflow:definition:import']"
                  type="primary"
                  icon="UploadFilled"
                  @click="openUploadDialog()"
                >
                  {{ $t('workflow.processDefinition.deployProcessFile') }}
                </el-button>
                <el-button
                  v-hasPermi="['workflow:definition:export']"
                  type="warning"
                  icon="Download"
                  :disabled="single"
                  @click="handleExportDef"
                >
                  {{ $t('action.export') }}
                </el-button>
                <right-toolbar
                  v-model:show-search="showSearch"
                  :search="false"
                  @query-table="handleQuery"
                ></right-toolbar>
              </div>
            </div>
          </template>
          <el-tabs v-model="activeName" class="demo-tabs" @tab-click="handleClick">
            <el-tab-pane :label="$t('workflow.processDefinition.published')" name="0"></el-tab-pane>
            <el-tab-pane :label="$t('workflow.processDefinition.unpublished')" name="1"></el-tab-pane>
            <el-table
              v-loading="loading"
              border
              class="data-table"
              :data="processDefinitionList"
              @selection-change="handleSelectionChange"
            >
              <el-table-column type="selection" width="55" align="center" />
              <el-table-column align="center" prop="id" :label="$t('workflow.processDefinition.primaryKey')" v-if="false"></el-table-column>
              <el-table-column
                align="center"
                prop="flowName"
                :label="$t('workflow.processDefinition.processDefinitionName')"
                :show-overflow-tooltip="true"
              ></el-table-column>
              <el-table-column
                align="center"
                prop="flowCode"
                :label="$t('workflow.processDefinition.processKey')"
                :show-overflow-tooltip="true"
              ></el-table-column>
              <el-table-column
                align="center"
                prop="categoryName"
                :label="$t('workflow.processDefinition.processCategoryColumn')"
                :show-overflow-tooltip="true"
              ></el-table-column>
              <el-table-column align="center" prop="version" :label="$t('workflow.processDefinition.versionColumn')" width="80">
                <template #default="scope">v{{ scope.row.version }}.0</template>
              </el-table-column>
              <el-table-column align="center" prop="activityStatus" :label="$t('workflow.processDefinition.activityStatus')" width="130">
                <template #default="scope">
                  <el-switch
                    v-hasPermi="['workflow:definition:active']"
                    v-model="scope.row.activityStatus"
                    :active-value="1"
                    :inactive-value="0"
                    @change="status => handleProcessDefState(scope.row, status)"
                  />
                </template>
              </el-table-column>
              <el-table-column align="center" prop="isPublish" :label="$t('workflow.processDefinition.publishStatus')" width="100">
                <template #default="scope">
                  <el-tag v-if="scope.row.isPublish == 0" type="danger">{{ $t('workflow.processDefinition.unpublished') }}</el-tag>
                  <el-tag v-else-if="scope.row.isPublish == 1" type="success">{{ $t('workflow.processDefinition.published') }}</el-tag>
                  <el-tag v-else type="danger">{{ $t('workflow.processDefinition.invalid') }}</el-tag>
                </template>
              </el-table-column>
              <el-table-column
                fixed="right"
                :label="$t('action.operation')"
                align="center"
                width="236"
                class-name="small-padding fixed-width"
              >
                <template #default="scope">
                  <div class="process-action-group">
                    <el-button
                      v-hasPermi="['workflow:definition:remove']"
                      link
                      type="primary"
                      size="small"
                      icon="Delete"
                      @click="handleDelete(scope.row)"
                    >
                      {{ $t('workflow.processDefinition.deleteProcess') }}
                    </el-button>
                    <el-button
                      v-hasPermi="['workflow:definition:copy']"
                      link
                      type="primary"
                      size="small"
                      icon="CopyDocument"
                      @click="handleCopyDef(scope.row)"
                    >
                      {{ $t('workflow.processDefinition.copyProcess') }}
                    </el-button>
                    <el-button
                      v-hasPermi="['workflow:definition:query']"
                      link
                      type="primary"
                      v-if="scope.row.isPublish === 0"
                      icon="Pointer"
                      size="small"
                      @click="design(scope.row)"
                    >
                      {{ $t('workflow.processDefinition.designProcess') }}
                    </el-button>
                    <el-button
                      v-hasPermi="['workflow:definition:query']"
                      link
                      type="primary"
                      v-else
                      icon="View"
                      size="small"
                      @click="designView(scope.row)"
                    >
                      {{ $t('workflow.processDefinition.viewProcess') }}
                    </el-button>
                    <el-button
                      v-hasPermi="['workflow:definition:publish']"
                      link
                      type="primary"
                      v-if="scope.row.isPublish !== 1"
                      size="small"
                      icon="CircleCheck"
                      @click="handlePublish(scope.row)"
                    >
                      {{ $t('workflow.processDefinition.publishProcess') }}
                    </el-button>
                  </div>
                </template>
              </el-table-column>
            </el-table>
            <pagination
              v-show="total > 0"
              v-model:page="queryParams.pageNum"
              v-model:limit="queryParams.pageSize"
              :total="total"
              @pagination="getPageList"
            />
          </el-tabs>
        </el-card>
      </el-col>
    </el-row>

    <!-- Deployment file -->
    <el-dialog v-if="uploadDialog.visible" v-model="uploadDialog.visible" :title="uploadDialog.title" width="30%">
      <div v-loading="uploadDialogLoading">
        <div class="mb5">
          <el-text class="mx-1" size="large">
            <span class="text-danger">*</span>
            {{ $t('workflow.processDefinition.selectDeployCategoryPrompt') }}
          </el-text>
          <el-tree-select
            v-model="selectCategory"
            :data="categoryOptions"
            :props="{ value: 'id', label: 'label', children: 'children' } as any"
            filterable
            value-key="id"
            :render-after-expand="false"
            check-strictly
            style="width: 240px"
          />
        </div>
        <el-upload
          class="upload-demo"
          drag
          multiple
          accept="application/json,application/text"
          :before-upload="handlerBeforeUpload"
          :http-request="handlerImportDefinition"
        >
          <el-icon class="UploadFilled"><upload-filled /></el-icon>
          <div class="el-upload__text"><em>{{ $t('workflow.processDefinition.clickToUploadJson') }}</em></div>
          <div class="el-upload__text">{{ $t('workflow.processDefinition.jsonOnly') }}</div>
          <div class="el-upload__text">{{ $t('workflow.processDefinition.deployFromModelNote') }}</div>
        </el-upload>
      </div>
    </el-dialog>

    <!-- Add/edit process definition -->
    <el-dialog
      v-model="modelDialog.visible"
      :title="modelDialog.title"
      width="650px"
      append-to-body
      :close-on-click-modal="false"
      class="definition-dialog"
    >
      <el-form ref="defFormRef" :model="form" :rules="rules" label-width="120px" class="definition-form">
        <el-form-item :label="$t('workflow.processDefinition.processType')" prop="category">
          <el-tree-select
            v-model="form.category"
            :data="categoryOptions"
            :props="{ value: 'id', label: 'label', children: 'children' } as any"
            filterable
            value-key="id"
            :render-after-expand="false"
            check-strictly
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item :label="$t('workflow.processDefinition.processCode')" prop="flowCode">
          <el-input v-model="form.flowCode" :placeholder="$t('workflow.processDefinition.processCodePlaceholder')" maxlength="40" show-word-limit />
        </el-form-item>
        <el-form-item :label="$t('workflow.processDefinition.processName')" prop="flowName">
          <el-input v-model="form.flowName" :placeholder="$t('workflow.processDefinition.processNamePlaceholder')" maxlength="100" show-word-limit />
        </el-form-item>
        <el-form-item :label="$t('workflow.processDefinition.designerMode')" prop="modelValue">
          <el-radio-group v-model="form.modelValue" :disabled="!!form.id" class="definition-radio-group">
            <el-radio value="CLASSICS" size="large" border>{{ $t('workflow.processDefinition.classicMode') }}</el-radio>
            <el-radio value="MIMIC" size="large" border>{{ $t('workflow.processDefinition.mimicMode') }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="$t('workflow.processDefinition.processConfig')">
          <el-checkbox v-model="autoPass" :label="$t('workflow.processDefinition.autoPassLabel')" />
        </el-form-item>
        <el-form-item :label="$t('workflow.processDefinition.isDynamicForm')" prop="formCustom">
          <el-radio-group v-model="form.formCustom" class="definition-radio-group">
            <el-radio value="Y" size="large" border disabled>{{ $t('workflow.processDefinition.yes') }}</el-radio>
            <el-radio value="N" size="large" border>{{ $t('workflow.processDefinition.no') }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="$t('workflow.processDefinition.formPath')" prop="formPath">
          <el-input v-model="form.formPath" :placeholder="$t('workflow.processDefinition.formPathPlaceholder')" maxlength="100" show-word-limit />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button @click="closeModelDialog()">{{ $t('action.cancel') }}</el-button>
          <el-button type="primary" @click="handleSubmit">{{ $t('system.profile.save') }}</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="processDefinition" lang="ts">
import type { ElMessageBoxOptions, TabsPaneContext, UploadRequestOptions } from 'element-plus';
import { useRoute, useRouter } from 'vue-router';
import { categoryTree } from '@/api/workflow/category';
import { CategoryTreeVO } from '@/api/workflow/category/types';
import {
  listDefinition,
  deleteDefinition,
  active,
  importDef,
  unPublishList,
  publish,
  add,
  edit,
  getInfo,
  copy
} from '@/api/workflow/definition';
import { FlowDefinitionQuery, FlowDefinitionVo, FlowDefinitionForm } from '@/api/workflow/definition/types';
import TreePanel from '@/components/TreePanel/index.vue';
import { useLoading } from '@/hooks/async/useLoading';
import { useDialogState } from '@/hooks/dialog/useDialogState';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import { useTreeCollapsed } from '@/hooks/tree/useTreeCollapsed';
import modal from '@/plugins/modal';
import { download as requestDownload } from '@/utils/request';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const queryFormRef = ref<ElFormInstance>();
const treePanelRef = ref<InstanceType<typeof TreePanel>>();

const { loading, setLoading, withLoading } = useLoading(true);
const total = ref(0);
const uploadDialogLoading = ref(false);
const processDefinitionList = ref<FlowDefinitionVo[]>([]);
const categoryOptions = ref<CategoryTreeVO[]>([]);
const { treeCollapsed } = useTreeCollapsed();
const { showSearch } = useSearchToggle();
const autoPass = ref(false);
/** Deployment file category selection */
const selectCategory = ref();
const defFormRef = ref<ElFormInstance>();
const activeName = ref('0');

// query parameters
const queryParams = ref<FlowDefinitionQuery>({
  pageNum: 1,
  pageSize: 10,
  flowName: undefined,
  flowCode: undefined,
  category: undefined
});
const rules = {
  category: [{ required: true, message: t('workflow.processDefinition.categoryNameRequired'), trigger: 'blur' }],
  flowName: [{ required: true, message: t('workflow.processDefinition.processDefinitionNameRequired'), trigger: 'blur' }],
  formCustom: [{ required: true, message: t('workflow.processDefinition.selectIsDynamicForm'), trigger: 'change' }],
  modelValue: [{ required: true, message: t('workflow.processDefinition.designerModeRequired'), trigger: 'change' }],
  flowCode: [{ required: true, message: t('workflow.processDefinition.processDefinitionCodeRequired'), trigger: 'blur' }]
};
const initFormData: FlowDefinitionForm = {
  id: '',
  flowName: '',
  flowCode: '',
  category: '',
  ext: '',
  formPath: '',
  formCustom: '',
  modelValue: ''
};
// process definition parameters
const form = ref<FlowDefinitionForm>({
  id: '',
  flowName: '',
  flowCode: '',
  category: '',
  ext: '',
  formPath: '',
  formCustom: '',
  modelValue: ''
});
const { ids, selectedRows, single, multiple, handleSelectionChange } = useTableSelection<FlowDefinitionVo, string>(
  item => String(item.id)
);
const flowCodeList = computed(() => selectedRows.value.map(item => item.flowCode));
const {
  dialog: uploadDialog,
  openDialog: openUploadDialog,
  closeDialog: closeUploadDialog
} = useDialogState(t('workflow.processDefinition.deployProcessFile'));
const {
  dialog: modelDialog,
  resetForm: reset,
  showDialog: showModelDialog,
  closeDialog: closeModelDialog
} = useFormDialog({
  form,
  formRef: defFormRef,
  initialFormData: initFormData
});
onMounted(() => {
  getPageList();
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
const handleClick = (tab: TabsPaneContext, event: Event) => {
  // v-model updates are delayed, so handle this manually
  activeName.value = tab.index;
  handleQuery();
};
/** Search button action */
const handleQuery = () => {
  queryParams.value.pageNum = 1;
  if (activeName.value === '0') {
    getList();
  } else {
    getUnPublishList();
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
  },
  afterReset: () => {
    handleQuery();
  }
});
// pagination
const getPageList = async () => {
  if (route.query.activeName) {
    activeName.value = route.query.activeName as string;
    const q = { ...route.query };
    delete q.activeName;
    router.replace({ path: route.path, query: q });
  }
  if (activeName.value === '0') {
    getList();
  } else {
    getUnPublishList();
  }
};
// pagination
const getList = async () => {
  await withLoading(async () => {
    const resp = await listDefinition(queryParams.value);
    processDefinitionList.value = resp.data?.rows;
    total.value = resp.data?.total;
  });
};
// query the list of unpublished process definitions
const getUnPublishList = async () => {
  await withLoading(async () => {
    const resp = await unPublishList(queryParams.value);
    processDefinitionList.value = resp.data?.rows;
    total.value = resp.data?.total;
  });
};

/** Delete button action */
const handleDelete = async (row?: Partial<FlowDefinitionVo>) => {
  const id = row?.id || ids.value;
  const defList = processDefinitionList.value.filter(x => id.indexOf(x.id) != -1).map(x => x.flowCode);
  await modal.confirm(t('workflow.processDefinition.deleteConfirm', { codes: defList }));
  setLoading(true);
  await deleteDefinition(id).finally(() => setLoading(false));
  await handleQuery();
  modal.msgSuccess(t('action.deleteSuccess'));
};

/** Publish process definition */
const handlePublish = async (row?: Partial<FlowDefinitionVo>) => {
  await modal.confirm(
    t('workflow.processDefinition.publishConfirm', { code: row.flowCode, version: row.version })
  );
  setLoading(true);
  await publish(row.id).finally(() => setLoading(false));
  activeName.value = '0';
  await handleQuery();
  modal.msgSuccess(t('workflow.processDefinition.publishSuccess'));
};
/** Suspend/activate */
const handleProcessDefState = async (row: Partial<FlowDefinitionVo>, status: number | string | boolean) => {
  let msg: string;
  if (status === 0) {
    msg = t('workflow.processDefinition.suspendConfirm', { name: row.flowName || row.flowCode });
  } else {
    msg = t('workflow.processDefinition.activateConfirm', { name: row.flowName || row.flowCode });
  }
  try {
    setLoading(true);
    await modal.confirm(msg);
    await active(row.id, !!status);
    await handleQuery();
    modal.msgSuccess(t('workflow.processDefinition.operationSuccess'));
  } catch (error) {
    row.activityStatus = status === 0 ? 1 : 0;
    console.error(error);
  } finally {
    setLoading(false);
  }
};

// hook that runs before the file upload
const handlerBeforeUpload = () => {
  if (selectCategory.value === 'ALL') {
    modal.msgError(t('workflow.processDefinition.topLevelNotCategory'));
    return false;
  }
  if (!selectCategory.value) {
    modal.msgError(t('workflow.processDefinition.selectUploadCategory'));
    return false;
  }
};
// deploy the file
const handlerImportDefinition = (data: UploadRequestOptions): XMLHttpRequest => {
  const formData = new FormData();
  uploadDialogLoading.value = true;
  formData.append('file', data.file);
  formData.append('category', selectCategory.value);
  importDef(formData)
    .then(() => {
      closeUploadDialog();
      modal.msgSuccess(t('workflow.processDefinition.deploySuccess'));
      activeName.value = '1';
      handleQuery();
    })
    .finally(() => {
      uploadDialogLoading.value = false;
    });
  return;
};
/**
 * Design process
 * @param row
 */
const design = async (row: Partial<FlowDefinitionVo>) => {
  router.push({
    path: `/workflow/design/index`,
    query: {
      definitionId: String(row.id),
      disabled: 'false',
      activeName: String(activeName.value)
    }
  });
};

/**
 * View process
 * @param row
 */
const designView = async (row: Partial<FlowDefinitionVo>) => {
  router.push({
    path: `/workflow/design/index`,
    query: {
      definitionId: String(row.id),
      disabled: 'true',
      activeName: String(activeName.value)
    }
  });
};
/**
 * Add
 */
const handleAdd = async () => {
  reset();
  if (queryParams.value.category != null && queryParams.value.category !== '') {
    form.value.category = String(queryParams.value.category);
  }
  form.value.modelValue = 'CLASSICS';
  form.value.formCustom = 'N';
  showModelDialog(t('workflow.processDefinition.addProcess'));
};
/** Edit button action */
const handleUpdate = async (row?: Partial<FlowDefinitionVo>) => {
  reset();
  const id = row?.id || ids.value[0];
  const res = await getInfo(id);
  Object.assign(form.value, res.data);
  autoPass.value = false;
  if (form.value.ext != null && form.value.ext != '') {
    const extJson = JSON.parse(form.value.ext);
    if (extJson.autoPass != null && extJson.autoPass != '') {
      autoPass.value = extJson.autoPass;
    }
  }
  showModelDialog(t('workflow.processDefinition.editProcess'));
};

const handleSubmit = async () => {
  defFormRef.value.validate(async (valid: boolean) => {
    if (valid) {
      setLoading(true);
      const ext: { autoPass: boolean } = {
        autoPass: autoPass.value
      };
      form.value.ext = JSON.stringify(ext);
      if (form.value.id) {
        await edit(form.value).finally(() => setLoading(false));
      } else {
        await add(form.value).finally(() => setLoading(false));
        activeName.value = '1';
      }
      modal.msgSuccess(t('workflow.processDefinition.operationSuccess'));
      closeModelDialog();
      handleQuery();
    }
  });
};
// copy
const handleCopyDef = async (row: Partial<FlowDefinitionVo>) => {
  ElMessageBox.confirm(t('workflow.processDefinition.copyConfirm', { code: row.flowCode, version: row.version }), t('workflow.processDefinition.tip'), {
    confirmButtonText: t('workflow.processDefinition.confirm'),
    cancelButtonText: t('workflow.processDefinition.cancel'),
    type: 'warning'
  } as ElMessageBoxOptions).then(() => {
    setLoading(true);
    copy(row.id)
      .then(resp => {
        if (resp.code === 200) {
          modal.msgSuccess(t('workflow.processDefinition.operationSuccess'));
          activeName.value = '1';
          handleQuery();
        }
      })
      .finally(() => setLoading(false));
  });
};

/** Export button action */
const handleExportDef = () => {
  requestDownload(`/workflow/definition/exportDef/${ids.value[0]}`, {}, `${flowCodeList.value[0]}.json`);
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

.process-action-group {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  padding: 2px 0;
}

.process-action-group :deep(.el-button.is-link) {
  width: auto !important;
  min-width: 0 !important;
  height: 30px !important;
  padding: 0 10px !important;
  border-radius: 10px !important;
  background: rgba(53, 109, 255, 0.08) !important;
}

.process-action-group :deep(.el-button.is-link + .el-button.is-link) {
  margin-left: 0 !important;
}

.process-action-group :deep(.el-button .el-icon) {
  margin-right: 4px;
}

.definition-form {
  padding-top: 8px;
}

.definition-radio-group {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.definition-radio-group :deep(.el-radio) {
  margin-right: 0;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
