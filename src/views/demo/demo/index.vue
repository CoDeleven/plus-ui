<template>
  <div class="p-2 app-container demo-demo-page">
    <div class="search-wrap">
      <el-card shadow="hover" class="search-panel" :class="{ 'is-collapsed': !showSearch }">
        <template #header>
          <div class="panel-heading search-panel-toggle" @click.stop="showSearch = !showSearch">
            <div><h3>{{ $t('system.user.searchFilters') }}</h3></div>
          </div>
        </template>
        <el-form ref="queryFormRef" :model="queryParams" :inline="true" class="query-form">
          <el-form-item :label="$t('demo.testForm.keyField')" prop="testKey">
            <el-input v-model="queryParams.testKey" :placeholder="$t('demo.testForm.keyFieldPlaceholder')" clearable @keyup.enter="handleQuery" />
          </el-form-item>
          <el-form-item :label="$t('demo.testForm.value')" prop="value">
            <el-input v-model="queryParams.value" :placeholder="$t('demo.testForm.valuePlaceholder')" clearable @keyup.enter="handleQuery" />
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
            <h3>{{ $t('demo.testForm.testFormList') }}</h3>
          </div>
          <div class="toolbar-actions">
            <el-button v-hasPermi="['demo:demo:add']" type="primary" plain icon="Plus" @click="handleAdd">
              {{ $t('action.add') }}
            </el-button>
            <el-button
              v-hasPermi="['demo:demo:edit']"
              type="success"
              plain
              icon="Edit"
              :disabled="single"
              @click="handleUpdate()"
            >
              {{ $t('action.edit') }}
            </el-button>
            <el-button
              v-hasPermi="['demo:demo:remove']"
              type="danger"
              plain
              icon="Delete"
              :disabled="multiple"
              @click="handleDelete()"
            >
              {{ $t('action.delete') }}
            </el-button>
            <el-button v-hasPermi="['demo:demo:export']" type="warning" plain icon="Download" @click="handleExport">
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
        :data="demoList"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="55" align="center" />
        <el-table-column v-if="true" label="ID" align="center" prop="id" />
        <el-table-column :label="$t('demo.testForm.deptId')" align="center" prop="deptId" />
        <el-table-column :label="$t('demo.testForm.userId')" align="center" prop="userId" />
        <el-table-column :label="$t('demo.testForm.orderNum')" align="center" prop="orderNum" />
        <el-table-column :label="$t('demo.testForm.keyField')" align="center" prop="testKey" />
        <el-table-column :label="$t('demo.testForm.value')" align="center" prop="value" />
        <el-table-column :label="$t('action.operation')" align="center" class-name="small-padding fixed-width">
          <template #default="scope">
            <el-tooltip :content="$t('action.edit')" placement="top">
              <el-button
                v-hasPermi="['demo:demo:edit']"
                link
                type="primary"
                icon="Edit"
                @click="handleUpdate(scope.row)"
              ></el-button>
            </el-tooltip>
            <el-tooltip :content="$t('action.delete')" placement="top">
              <el-button
                v-hasPermi="['demo:demo:remove']"
                link
                type="primary"
                icon="Delete"
                @click="handleDelete(scope.row)"
              ></el-button>
            </el-tooltip>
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
    <!-- Add/edit test form dialog -->
    <el-dialog v-model="dialog.visible" :title="dialog.title" width="500px" append-to-body>
      <el-form ref="demoFormRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item :label="$t('demo.testForm.deptId')" prop="deptId">
          <el-input v-model="form.deptId" :placeholder="$t('demo.testForm.deptIdPlaceholder')" />
        </el-form-item>
        <el-form-item :label="$t('demo.testForm.userId')" prop="userId">
          <el-input v-model="form.userId" :placeholder="$t('demo.testForm.userIdPlaceholder')" />
        </el-form-item>
        <el-form-item :label="$t('demo.testForm.orderNum')" prop="orderNum">
          <el-input v-model="form.orderNum" :placeholder="$t('demo.testForm.orderNumPlaceholder')" />
        </el-form-item>
        <el-form-item :label="$t('demo.testForm.keyField')" prop="testKey">
          <el-input v-model="form.testKey" :placeholder="$t('demo.testForm.keyFieldPlaceholder')" />
        </el-form-item>
        <el-form-item :label="$t('demo.testForm.value')" prop="value">
          <el-input v-model="form.value" :placeholder="$t('demo.testForm.valuePlaceholder')" />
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

<script setup name="Demo" lang="ts">
import { listDemo, getDemo, delDemo, addDemo, updateDemo } from '@/api/demo/demo';
import { DemoVO, DemoQuery, DemoForm } from '@/api/demo/demo/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import modal from '@/plugins/modal';
import { download as requestDownload } from '@/utils/request';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const demoList = ref<DemoVO[]>([]);
const buttonLoading = ref(false);
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const total = ref(0);

const queryFormRef = ref<ElFormInstance>();
const demoFormRef = ref<ElFormInstance>();

const initFormData: DemoForm = {
  id: undefined,
  deptId: undefined,
  userId: undefined,
  orderNum: undefined,
  testKey: undefined,
  value: undefined
};
const data = reactive<PageData<DemoForm, DemoQuery>>({
  form: { ...initFormData },
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    deptId: undefined,
    userId: undefined,
    orderNum: undefined,
    testKey: undefined,
    value: undefined
  },
  rules: {
    id: [{ required: true, message: t('demo.testForm.primaryKeyRequired'), trigger: 'blur' }],
    deptId: [{ required: true, message: t('demo.testForm.deptIdRequired'), trigger: 'blur' }],
    userId: [{ required: true, message: t('demo.testForm.userIdRequired'), trigger: 'blur' }],
    orderNum: [{ required: true, message: t('demo.testForm.orderNumRequired'), trigger: 'blur' }],
    testKey: [{ required: true, message: t('demo.testForm.keyRequired'), trigger: 'blur' }],
    value: [{ required: true, message: t('demo.testForm.valueRequired'), trigger: 'blur' }]
  }
});

const { queryParams, form, rules } = toRefs(data);
const { ids, single, multiple, handleSelectionChange } = useTableSelection<DemoVO>(item => item.id);
const {
  dialog,
  resetForm: reset,
  openDialog,
  showDialog,
  closeDialog
} = useFormDialog({
  form,
  formRef: demoFormRef,
  initialFormData: initFormData
});

/** Query the test form list */
const getList = async () => {
  await withLoading(async () => {
    const res = await listDemo(queryParams.value);
    demoList.value = res.data?.rows;
    total.value = res.data?.total;
  });
};

/** Cancel button */
const cancel = () => {
  reset();
  closeDialog();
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
  openDialog(t('demo.testForm.addTestForm'));
};

/** Edit button action */
const handleUpdate = async (row?: Partial<DemoVO>) => {
  reset();
  const demoId = row?.id || ids.value[0];
  const res = await getDemo(demoId);
  Object.assign(form.value, res.data);
  showDialog(t('demo.testForm.editTestForm'));
};

/** Submit button */
const submitForm = () => {
  demoFormRef.value?.validate(async (valid: boolean) => {
    if (valid) {
      buttonLoading.value = true;
      if (form.value.id) {
        await updateDemo(form.value).finally(() => (buttonLoading.value = false));
      } else {
        await addDemo(form.value).finally(() => (buttonLoading.value = false));
      }
      modal.msgSuccess(t('action.editSuccess'));
      closeDialog();
      await getList();
    }
  });
};

/** Delete button action */
const handleDelete = async (row?: Partial<DemoVO>) => {
  const demoIds = row?.id || ids.value;
  await modal.confirm(t('demo.testForm.deleteConfirm', { id: demoIds }));
  await delDemo(demoIds);
  modal.msgSuccess(t('action.deleteSuccess'));
  await getList();
};

/** Export button action */
const handleExport = () => {
  requestDownload(
    'demo/demo/export',
    {
      ...queryParams.value
    },
    `demo_${new Date().getTime()}.xlsx`
  );
};

onMounted(() => {
  getList();
});
</script>
