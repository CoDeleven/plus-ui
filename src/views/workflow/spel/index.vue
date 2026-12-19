<template>
  <div class="p-2 app-container workflow-spel-page">
    <div class="search-wrap">
      <el-card shadow="hover" class="search-panel" :class="{ 'is-collapsed': !showSearch }">
        <template #header>
          <div class="panel-heading search-panel-toggle" @click.stop="showSearch = !showSearch">
            <div><h3>{{ $t('system.user.searchFilters') }}</h3></div>
          </div>
        </template>
        <el-form ref="queryFormRef" :model="queryParams" :inline="true" class="query-form">
          <el-form-item :label="$t('workflow.spel.componentName')" prop="componentName">
            <el-input
              v-model="queryParams.componentName"
              :placeholder="$t('workflow.spel.componentNamePlaceholder')"
              clearable
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item :label="$t('workflow.spel.methodName')" prop="methodName">
            <el-input
              v-model="queryParams.methodName"
              :placeholder="$t('workflow.spel.methodNamePlaceholder')"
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
            <h3>{{ $t('workflow.spel.processExpression') }}</h3>
          </div>
          <div class="toolbar-actions">
            <el-button type="primary" plain icon="Plus" @click="handleAdd" v-hasPermi="['workflow:spel:add']">
              {{ $t('action.add') }}
            </el-button>
            <el-button
              type="success"
              plain
              icon="Edit"
              :disabled="single"
              @click="handleUpdate()"
              v-hasPermi="['workflow:spel:edit']"
            >
              {{ $t('action.edit') }}
            </el-button>
            <el-button
              type="danger"
              plain
              icon="Delete"
              :disabled="multiple"
              @click="handleDelete()"
              v-hasPermi="['workflow:spel:remove']"
            >
              {{ $t('action.delete') }}
            </el-button>
            <right-toolbar v-model:showSearch="showSearch" :search="false" @queryTable="getList"></right-toolbar>
          </div>
        </div>
      </template>

      <el-table
        v-loading="loading"
        border
        class="data-table"
        :data="spelList"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="55" align="center" />
        <el-table-column :label="$t('workflow.spel.serialNumber')" type="index" width="60" align="center">
          <template #default="scope">
            <span>{{ (queryParams.pageNum - 1) * queryParams.pageSize + scope.$index + 1 }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="$t('workflow.spel.componentNameColumn')" align="center">
          <template #default="scope">
            {{ scope.row.componentName || '-' }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('workflow.spel.methodNameColumn')" align="center">
          <template #default="scope">
            {{ scope.row.methodName || '-' }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('workflow.spel.paramNameColumn')" align="center">
          <template #default="scope">
            {{ scope.row.methodParams || '-' }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('workflow.spel.spelExpression')" align="center" prop="viewSpel" />
        <el-table-column :label="$t('workflow.spel.status')" align="center" prop="status">
          <template #default="scope">
            <el-tag v-if="scope.row.status === '0'">{{ $t('workflow.spel.normal') }}</el-tag>
            <el-tag v-else>{{ $t('workflow.spel.disabled') }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="$t('workflow.spel.remark')" align="center">
          <template #default="scope">
            {{ scope.row.remark || '-' }}
          </template>
        </el-table-column>
        <el-table-column :label="$t('action.operation')" align="center" class-name="small-padding fixed-width">
          <template #default="scope">
            <el-tooltip :content="$t('action.edit')" placement="top">
              <el-button
                link
                type="primary"
                icon="Edit"
                @click="handleUpdate(scope.row)"
                v-hasPermi="['workflow:spel:edit']"
              ></el-button>
            </el-tooltip>
            <el-tooltip :content="$t('action.delete')" placement="top">
              <el-button
                link
                type="primary"
                icon="Delete"
                @click="handleDelete(scope.row)"
                v-hasPermi="['workflow:spel:remove']"
              ></el-button>
            </el-tooltip>
          </template>
        </el-table-column>
      </el-table>

      <pagination
        v-show="total > 0"
        :total="total"
        v-model:page="queryParams.pageNum"
        v-model:limit="queryParams.pageSize"
        @pagination="getList"
      />
    </el-card>
    <!-- Add or edit process spel expression definition dialog -->
    <el-dialog :title="dialog.title" v-model="dialog.visible" width="550px" append-to-body>
      <el-form ref="spelFormRef" :model="form" :rules="rules" label-width="100px">
        <!-- Component name -->
        <el-form-item :label="$t('workflow.spel.componentName')" prop="componentName">
          <el-input v-model="form.componentName" :placeholder="$t('workflow.spel.componentNamePlaceholder')" @input="updateViewSpel" />
          <template #label>
            <span>
              <el-tooltip :content="$t('workflow.spel.componentNameTooltip')" placement="top">
                <el-icon><question-filled /></el-icon>
              </el-tooltip>
              {{ $t('workflow.spel.componentName') }}
            </span>
          </template>
        </el-form-item>
        <el-form-item :label="$t('workflow.spel.methodNameColumn')" prop="methodName">
          <el-input v-model="form.methodName" :placeholder="$t('workflow.spel.methodName')" @input="updateViewSpel" />
          <template #label>
            <span>
              <el-tooltip :content="$t('workflow.spel.methodNameTooltip')" placement="top">
                <el-icon><question-filled /></el-icon>
              </el-tooltip>
              {{ $t('workflow.spel.methodNameColumn') }}
            </span>
          </template>
        </el-form-item>
        <el-form-item :label="$t('workflow.spel.methodParams')" prop="methodParams">
          <el-input v-model="form.methodParams" :placeholder="$t('workflow.spel.methodParamsPlaceholder')" @input="updateViewSpel" />
          <template #label>
            <span>
              <el-tooltip
                :content="$t('workflow.spel.methodParamsTooltip')"
                placement="top"
              >
                <el-icon><question-filled /></el-icon>
              </el-tooltip>
              {{ $t('workflow.spel.methodParams') }}
            </span>
          </template>
        </el-form-item>

        <!-- Switched to read-only text display -->
        <el-form-item :label="$t('workflow.spel.spelExpression')">
          <span class="preview-box">
            {{ form.viewSpel || $t('workflow.spel.spelExpressionExample') }}
          </span>
        </el-form-item>
        <el-form-item :label="$t('workflow.spel.status')" prop="status">
          <el-radio-group v-model="form.status">
            <el-radio v-for="dict in sys_normal_disable" :key="dict.value" :value="dict.value">
              {{ dict.label }}
            </el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="$t('workflow.spel.remark')" prop="remark">
          <el-input v-model="form.remark" type="textarea" :rows="3" :placeholder="$t('workflow.spel.remarkPlaceholder')" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button :loading="buttonLoading" type="primary" @click="submitForm">{{ $t('action.confirm') }}</el-button>
          <el-button @click="cancel">{{ $t('action.cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="Spel" lang="ts">
import { listSpel, getSpel, delSpel, addSpel, updateSpel } from '@/api/workflow/spel';
import { SpelVO, SpelQuery, SpelForm } from '@/api/workflow/spel/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import modal from '@/plugins/modal';
import { useDict } from '@/utils/dict';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const { sys_show_hide, sys_normal_disable } = toRefs<any>(useDict('sys_show_hide', 'sys_normal_disable'));

const spelList = ref<SpelVO[]>([]);
const { loading, withLoading } = useLoading(true);
const { loading: buttonLoading, withLoading: withButtonLoading } = useLoading();
const { showSearch } = useSearchToggle();
const { ids, single, multiple, handleSelectionChange } = useTableSelection<SpelVO>(item => item.id);
const total = ref(0);

const queryFormRef = ref<ElFormInstance>();
const spelFormRef = ref<ElFormInstance>();

const initFormData: SpelForm = {
  id: undefined,
  componentName: undefined,
  methodName: undefined,
  methodParams: undefined,
  viewSpel: undefined,
  status: '0',
  remark: undefined
};
const data = reactive<PageData<SpelForm, SpelQuery>>({
  form: { ...initFormData },
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    componentName: undefined,
    methodName: undefined,
    methodParams: undefined,
    viewSpel: undefined,
    status: '0',
    params: {}
  },
  rules: {
    status: [{ required: true, message: t('workflow.spel.statusRequired'), trigger: 'change' }]
  }
});

const { queryParams, form, rules } = toRefs(data);
const { dialog, resetForm, openDialog, showDialog, closeDialog } = useFormDialog({
  form,
  formRef: spelFormRef,
  initialFormData: initFormData
});
const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  afterReset: () => {
    handleQuery();
  }
});

/** Query the process spel expression definition list */
const getList = async () => {
  await withLoading(async () => {
    const res = await listSpel(queryParams.value);
    spelList.value = res.data?.rows;
    total.value = res.data?.total;
  });
};

/** Cancel button */
const cancel = () => {
  closeDialog();
  resetForm();
};

/** Search button action */
const handleQuery = () => {
  queryParams.value.pageNum = 1;
  getList();
};

/** Add button action */
const handleAdd = () => {
  openDialog(t('workflow.spel.addSpel'));
};

/** Edit button action */
const handleUpdate = async (row?: Partial<SpelVO>) => {
  resetForm();
  const spelId = row?.id || ids.value[0];
  const res = await getSpel(spelId);
  Object.assign(form.value, res.data);
  showDialog(t('workflow.spel.editSpel'));
};

/** Submit button */
const submitForm = () => {
  spelFormRef.value?.validate(async (valid: boolean) => {
    if (valid) {
      await withButtonLoading(async () => {
        if (form.value.id) {
          await updateSpel(form.value);
        } else {
          await addSpel(form.value);
        }
      });
      modal.msgSuccess(t('workflow.spel.operationSuccess'));
      closeDialog();
      await getList();
    }
  });
};

/** Delete button action */
const handleDelete = async (row?: Partial<SpelVO>) => {
  const spelIds = row?.id || ids.value;
  await modal.confirm(t('workflow.spel.deleteConfirm', { ids: spelIds }));
  await delSpel(spelIds);
  modal.msgSuccess(t('action.deleteSuccess'));
  await getList();
};

/** Controls whether the viewSpel input is shown */
const showViewSpelInput = ref(false);

/** Update the spel preview value and decide whether to show the input */
const updateViewSpel = () => {
  const comp = (form.value.componentName || '').trim();
  const method = (form.value.methodName || '').trim();
  const paramStr = (form.value.methodParams || '').trim();

  if (!comp && !method && !paramStr) {
    form.value.viewSpel = '';
    return;
  }

  // Substitute variable value: only the parameter exists, neither component nor method does
  if (!comp && !method && paramStr) {
    const paramList = paramStr
      .split(',')
      .map(p => p.trim())
      .filter(p => p.length > 0);

    if (paramList.length === 1) {
      form.value.viewSpel = `\${${paramList[0]}}`;
      return;
    }
  }

  // Prompt to fill in if the component or method is missing
  if (!comp || !method) {
    form.value.viewSpel = t('workflow.spel.fillComponentAndMethod');
    return;
  }

  let paramList = [];

  if (paramStr) {
    // split and filter out empty parameters
    paramList = paramStr
      .split(',')
      .map(p => p.trim())
      .filter(p => p.length > 0);
  }

  const paramPart = paramList.length > 0 ? '(' + paramList.map(p => `#${p}`).join(',') + ')' : '()';

  form.value.viewSpel = `#{@${comp}.${method}${paramPart}}`;
};

/** Watch all field changes */
watch(() => [form.value.componentName, form.value.methodName, form.value.methodParams], updateViewSpel);

onMounted(() => {
  getList();
});
</script>
<style lang="scss">
.preview-box {
  width: 100%;
  padding: 10px 12px;
  background-color: var(--el-fill-color-light);
  border-radius: 4px;
  color: var(--el-text-color-primary);
  font-family: monospace; /* monospace is clearer */
  white-space: nowrap; /* disable line wrapping */
  overflow-x: auto; /* show horizontal scrollbar when overflowing */
  min-height: 36px; /* align with el-input height */
  line-height: 1.5;
}
</style>
