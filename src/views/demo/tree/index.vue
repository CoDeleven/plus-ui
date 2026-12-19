<template>
  <div class="p-2 app-container demo-tree-page">
    <div class="search-wrap">
      <el-card shadow="hover" class="search-panel" :class="{ 'is-collapsed': !showSearch }">
        <template #header>
          <div class="panel-heading search-panel-toggle" @click.stop="showSearch = !showSearch">
            <div><h3>{{ $t('system.user.searchFilters') }}</h3></div>
          </div>
        </template>
        <el-form ref="queryFormRef" :model="queryParams" :inline="true" class="query-form">
          <el-form-item :label="$t('demo.testTree.treeNodeName')" prop="treeName">
            <el-input
              v-model="queryParams.treeName"
              :placeholder="$t('demo.testTree.treeNodeNamePlaceholder')"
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
            <h3>{{ $t('demo.testTree.testTreeList') }}</h3>
          </div>
          <div class="toolbar-actions">
            <el-button v-hasPermi="['demo:tree:add']" type="primary" plain icon="Plus" @click="handleAdd()">
              {{ $t('action.add') }}
            </el-button>
            <el-button type="info" plain icon="Sort" @click="handleToggleExpandAll">{{ $t('demo.testTree.expandCollapse') }}</el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
          </div>
        </div>
      </template>
      <el-table
        ref="treeTableRef"
        v-loading="loading"
        class="data-table"
        :data="treeList"
        row-key="id"
        border
        :default-expand-all="isExpandAll"
        :tree-props="{ children: 'children', hasChildren: 'hasChildren' }"
      >
        <el-table-column :label="$t('demo.testTree.parentId')" prop="parentId" />
        <el-table-column :label="$t('demo.testForm.deptId')" align="center" prop="deptId" />
        <el-table-column :label="$t('demo.testForm.userId')" align="center" prop="userId" />
        <el-table-column :label="$t('demo.testTree.treeNodeName')" align="center" prop="treeName" />
        <el-table-column :label="$t('action.operation')" align="center" class-name="small-padding fixed-width">
          <template #default="scope">
            <el-tooltip :content="$t('action.edit')" placement="top">
              <el-button
                v-hasPermi="['demo:tree:edit']"
                link
                type="primary"
                icon="Edit"
                @click="handleUpdate(scope.row)"
              />
            </el-tooltip>
            <el-tooltip :content="$t('action.add')" placement="top">
              <el-button v-hasPermi="['demo:tree:add']" link type="primary" icon="Plus" @click="handleAdd(scope.row)" />
            </el-tooltip>
            <el-tooltip :content="$t('action.delete')" placement="top">
              <el-button
                v-hasPermi="['demo:tree:remove']"
                link
                type="primary"
                icon="Delete"
                @click="handleDelete(scope.row)"
              />
            </el-tooltip>
          </template>
        </el-table-column>
      </el-table>
    </el-card>
    <!-- Add/edit test tree dialog -->
    <el-dialog v-model="dialog.visible" :title="dialog.title" width="500px" append-to-body>
      <el-form ref="treeFormRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item :label="$t('demo.testTree.parentId')" prop="parentId">
          <el-tree-select
            v-model="form.parentId"
            :data="treeOptions"
            :props="{ value: 'id', label: 'treeName', children: 'children' } as any"
            value-key="id"
            :placeholder="$t('demo.testTree.selectParentId')"
            check-strictly
          />
        </el-form-item>
        <el-form-item :label="$t('demo.testForm.deptId')" prop="deptId">
          <el-input v-model="form.deptId" :placeholder="$t('demo.testForm.deptIdPlaceholder')" />
        </el-form-item>
        <el-form-item :label="$t('demo.testForm.userId')" prop="userId">
          <el-input v-model="form.userId" :placeholder="$t('demo.testForm.userIdPlaceholder')" />
        </el-form-item>
        <el-form-item :label="$t('demo.testForm.value')" prop="treeName">
          <el-input v-model="form.treeName" :placeholder="$t('demo.testForm.valuePlaceholder')" />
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

<script setup name="Tree" lang="ts">
import { listTree, getTree, delTree, addTree, updateTree } from '@/api/demo/tree';
import { TreeVO, TreeQuery, TreeForm } from '@/api/demo/tree/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTreeTableExpand } from '@/hooks/tree/useTreeTableExpand';
import modal from '@/plugins/modal';
import { handleTree } from '@/utils/ruoyi';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

type TreeOption = {
  id: number;
  treeName: string;
  children?: TreeOption[];
};

const treeList = ref<TreeVO[]>([]);
const treeOptions = ref<TreeOption[]>([]);
const buttonLoading = ref(false);
const { showSearch } = useSearchToggle();
const { loading, setLoading, withLoading } = useLoading();

const queryFormRef = ref<ElFormInstance>();
const treeFormRef = ref<ElFormInstance>();
const treeTableRef = ref<ElTableInstance>();
const { isExpandAll, handleToggleExpandAll } = useTreeTableExpand<TreeVO>({
  tableRef: treeTableRef,
  data: treeList
});

const initFormData: TreeForm = {
  id: undefined,
  parentId: undefined,
  deptId: undefined,
  userId: undefined,
  treeName: undefined
};

const data = reactive<PageData<TreeForm, TreeQuery>>({
  form: { ...initFormData },
  queryParams: {
    parentId: undefined,
    deptId: undefined,
    userId: undefined,
    treeName: undefined
  },
  rules: {
    id: [{ required: true, message: t('demo.testForm.primaryKeyRequired'), trigger: 'blur' }],
    parentId: [{ required: true, message: t('demo.testTree.parentIdRequired'), trigger: 'blur' }],
    deptId: [{ required: true, message: t('demo.testForm.deptIdRequired'), trigger: 'blur' }],
    userId: [{ required: true, message: t('demo.testForm.userIdRequired'), trigger: 'blur' }],
    treeName: [{ required: true, message: t('demo.testForm.valueRequired'), trigger: 'blur' }]
  }
});

const { queryParams, form, rules } = toRefs(data);
const {
  dialog,
  resetForm: reset,
  openDialog,
  showDialog,
  closeDialog
} = useFormDialog({
  form,
  formRef: treeFormRef,
  initialFormData: initFormData
});

/** Query the test tree list */
const getList = async () => {
  await withLoading(async () => {
    const res = await listTree(queryParams.value);
    const data = handleTree<TreeVO>(res.data, 'id', 'parentId');
    if (data) {
      treeList.value = data;
    }
  });
};

/** Query the test tree's dropdown tree structure */
const getTreeselect = async () => {
  const res = await listTree();
  treeOptions.value = [];
  const data: TreeOption = { id: 0, treeName: t('demo.testTree.topLevelNode'), children: [] };
  data.children = handleTree<TreeOption>(res.data, 'id', 'parentId');
  treeOptions.value.push(data);
};

// Cancel button
const cancel = () => {
  reset();
  closeDialog();
};

/** Search button action */
const handleQuery = () => {
  getList();
};

const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  afterReset: () => {
    handleQuery();
  }
});

/** Add button action */
const handleAdd = (row?: Partial<TreeVO>) => {
  openDialog(t('demo.testTree.addTestTree'));
  getTreeselect();
  if (row && row.id) {
    form.value.parentId = row.id;
  } else {
    form.value.parentId = 0;
  }
};

/** Edit button action */
const handleUpdate = async (row: Partial<TreeVO>) => {
  reset();
  await getTreeselect();
  if (row) {
    form.value.parentId = row.id;
  }
  const res = await getTree(row.id);
  Object.assign(form.value, res.data);
  showDialog(t('demo.testTree.editTestTree'));
};

/** Submit button */
const submitForm = () => {
  treeFormRef.value?.validate(async (valid: boolean) => {
    if (valid) {
      buttonLoading.value = true;
      if (form.value.id) {
        await updateTree(form.value).finally(() => (buttonLoading.value = false));
      } else {
        await addTree(form.value).finally(() => (buttonLoading.value = false));
      }
      modal.msgSuccess(t('demo.testTree.operationSuccess'));
      closeDialog();
      await getList();
    }
  });
};

/** Delete button action */
const handleDelete = async (row: Partial<TreeVO>) => {
  await modal.confirm(t('demo.testTree.deleteConfirm', { id: row.id }));
  setLoading(true);
  await delTree(row.id).finally(() => setLoading(false));
  await getList();
  modal.msgSuccess(t('action.deleteSuccess'));
};

onMounted(() => {
  getList();
});
</script>
