<template>
  <div class="p-2 app-container system-post-page">
    <el-row :gutter="20" class="content-grid">
      <!-- Department tree -->
      <tree-panel
        ref="treePanelRef"
        v-model:collapsed="treeCollapsed"
        :title="$t('system.user.deptStructure')"
        :placeholder="$t('system.user.deptNamePlaceholder')"
        :data="deptOptions"
        :expanded-span="5"
        @node-click="handleNodeClick"
      />
      <el-col
        :lg="treeCollapsed ? 23 : 19"
        :xs="24"
        class="tree-content-col content-main"
        :class="{ 'is-tree-collapsed': treeCollapsed }"
      >
        <div class="search-wrap">
          <el-card shadow="hover" class="search-panel" :class="{ 'is-collapsed': !showSearch }">
            <template #header>
              <div class="panel-heading search-panel-toggle" @click.stop="showSearch = !showSearch">
                <div>
                  <span class="panel-kicker">Search Filters</span>
                  <h3>{{ $t('system.user.searchFilters') }}</h3>
                </div>
              </div>
            </template>
            <el-form ref="queryFormRef" :model="queryParams" :inline="true" class="query-form">
              <el-form-item :label="$t('system.post.postCode')" prop="postCode">
                <el-input
                  v-model="queryParams.postCode"
                  :placeholder="$t('system.post.postCodePlaceholder')"
                  clearable
                  @keyup.enter="handleQuery"
                />
              </el-form-item>
              <el-form-item :label="$t('system.post.postCategory')" prop="postCategory">
                <el-input
                  v-model="queryParams.postCategory"
                  :placeholder="$t('system.post.postCategoryPlaceholder')"
                  clearable
                  style="width: 200px"
                  @keyup.enter="handleQuery"
                />
              </el-form-item>
              <el-form-item :label="$t('system.post.postName')" prop="postName">
                <el-input
                  v-model="queryParams.postName"
                  :placeholder="$t('system.post.postNamePlaceholder')"
                  clearable
                  @keyup.enter="handleQuery"
                />
              </el-form-item>
              <el-form-item :label="$t('system.post.department')" prop="deptId">
                <el-tree-select
                  v-model="queryParams.deptId"
                  :data="deptOptions"
                  :props="{ value: 'id', label: 'label', children: 'children' } as any"
                  value-key="id"
                  :placeholder="$t('system.post.departmentPlaceholder')"
                  check-strictly
                />
              </el-form-item>
              <el-form-item :label="$t('action.status')" prop="status">
                <el-select v-model="queryParams.status" :placeholder="$t('system.post.postStatus')" clearable>
                  <el-option
                    v-for="dict in sys_normal_disable"
                    :key="dict.value"
                    :label="dict.label"
                    :value="dict.value"
                  />
                </el-select>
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
                <span class="panel-kicker">Post Dataset</span>
                <h3>{{ $t('system.post.postList') }}</h3>
                <p>{{ $t('system.post.postListDesc', { total }) }}</p>
              </div>
              <div class="toolbar-actions">
                <el-button v-hasPermi="['system:post:add']" type="primary" plain icon="Plus" @click="handleAdd">
                  {{ $t('action.add') }}
                </el-button>
                <el-button
                  v-hasPermi="['system:post:edit']"
                  type="success"
                  plain
                  icon="Edit"
                  :disabled="single"
                  @click="handleUpdate()"
                >
                  {{ $t('action.edit') }}
                </el-button>
                <el-button
                  v-hasPermi="['system:post:remove']"
                  type="danger"
                  plain
                  icon="Delete"
                  :disabled="multiple"
                  @click="handleDelete()"
                >
                  {{ $t('action.delete') }}
                </el-button>
                <el-button
                  v-hasPermi="['system:post:export']"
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
            :data="postList"
            @selection-change="handleSelectionChange"
          >
            <el-table-column type="selection" width="55" align="center" />
            <el-table-column v-if="false" :label="$t('system.post.postId')" align="center" prop="postId" />
            <el-table-column :label="$t('system.post.postCode')" align="center" prop="postCode" />
            <el-table-column :label="$t('system.post.postCategory')" align="center" prop="postCategory" />
            <el-table-column :label="$t('system.post.postName')" align="center" prop="postName" />
            <el-table-column :label="$t('system.post.department')" align="center" prop="deptName" />
            <el-table-column :label="$t('action.sort')" align="center" prop="postSort" />
            <el-table-column :label="$t('action.status')" align="center" prop="status">
              <template #default="scope">
                <dict-tag :options="sys_normal_disable" :value="scope.row.status" />
              </template>
            </el-table-column>
            <el-table-column :label="$t('action.createTime')" align="center" prop="createTime" width="180">
              <template #default="scope">
                <span>{{ parseTime(scope.row.createTime) }}</span>
              </template>
            </el-table-column>
            <el-table-column :label="$t('action.operation')" width="180" align="center" class-name="small-padding fixed-width">
              <template #default="scope">
                <el-tooltip :content="$t('action.edit')" placement="top">
                  <el-button
                    v-hasPermi="['system:post:edit']"
                    link
                    type="primary"
                    icon="Edit"
                    @click="handleUpdate(scope.row)"
                  ></el-button>
                </el-tooltip>
                <el-tooltip :content="$t('action.delete')" placement="top">
                  <el-button
                    v-hasPermi="['system:post:remove']"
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

        <!-- Add/edit post dialog -->
        <el-dialog v-model="dialog.visible" :title="dialog.title" width="500px" append-to-body>
          <el-form ref="postFormRef" :model="form" :rules="rules" label-width="80px">
            <el-form-item :label="$t('system.post.postName')" prop="postName">
              <el-input v-model="form.postName" :placeholder="$t('system.post.postNamePlaceholder')" />
            </el-form-item>
            <el-form-item :label="$t('system.post.department')" prop="deptId">
              <el-tree-select
                v-model="form.deptId"
                :data="deptOptions"
                :props="{ value: 'id', label: 'label', children: 'children' } as any"
                value-key="id"
                :placeholder="$t('system.post.departmentPlaceholder')"
                check-strictly
              />
            </el-form-item>
            <el-form-item :label="$t('system.post.postCode')" prop="postCode">
              <el-input v-model="form.postCode" :placeholder="$t('system.post.codeNamePlaceholder')" />
            </el-form-item>
            <el-form-item :label="$t('system.post.postCategory')" prop="postCategory">
              <el-input v-model="form.postCategory" :placeholder="$t('system.post.postCategoryPlaceholder')" />
            </el-form-item>
            <el-form-item :label="$t('system.post.postSort')" prop="postSort">
              <el-input-number v-model="form.postSort" controls-position="right" :min="0" />
            </el-form-item>
            <el-form-item :label="$t('system.post.postStatus')" prop="status">
              <el-radio-group v-model="form.status">
                <el-radio v-for="dict in sys_normal_disable" :key="dict.value" :value="dict.value">
                  {{ dict.label }}
                </el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item :label="$t('action.remark')" prop="remark">
              <el-input v-model="form.remark" type="textarea" :placeholder="$t('action.pleaseEnter')" />
            </el-form-item>
          </el-form>
          <template #footer>
            <div class="dialog-footer">
              <el-button type="primary" @click="submitForm">{{ $t('action.confirm') }}</el-button>
              <el-button @click="cancel">{{ $t('action.cancel') }}</el-button>
            </div>
          </template>
        </el-dialog>
      </el-col>
    </el-row>
  </div>
</template>

<script setup name="Post" lang="ts">
import { DeptTreeVO, DeptVO } from '@/api/system/dept/types';
import { listPost, addPost, delPost, getPost, updatePost, deptTreeSelect } from '@/api/system/post';
import { PostForm, PostQuery, PostVO } from '@/api/system/post/types';
import TreePanel from '@/components/TreePanel/index.vue';
import { useLoading } from '@/hooks/async/useLoading';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import { useTreeCollapsed } from '@/hooks/tree/useTreeCollapsed';
import modal from '@/plugins/modal';
import { useDict } from '@/utils/dict';
import { download as requestDownload } from '@/utils/request';
import { parseTime } from '@/utils/ruoyi';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const { sys_normal_disable } = toRefs<any>(useDict('sys_normal_disable'));

const postList = ref<PostVO[]>([]);
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const { ids, single, multiple, handleSelectionChange } = useTableSelection<PostVO>(item => item.postId);
const total = ref(0);
const { treeCollapsed } = useTreeCollapsed();
const deptOptions = ref<DeptTreeVO[]>([]);
const treePanelRef = ref<InstanceType<typeof TreePanel>>();
const postFormRef = ref<ElFormInstance>();
const queryFormRef = ref<ElFormInstance>();

const initFormData: PostForm = {
  postId: undefined,
  deptId: undefined,
  postCode: '',
  postName: '',
  postCategory: '',
  postSort: 0,
  status: '0',
  remark: ''
};

const data = reactive<PageData<PostForm, PostQuery>>({
  form: { ...initFormData },
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    deptId: undefined,
    belongDeptId: undefined,
    postCode: '',
    postName: '',
    postCategory: '',
    status: ''
  },
  rules: {
    postName: [{ required: true, message: t('system.post.postNameRequired'), trigger: 'blur' }],
    postCode: [{ required: true, message: t('system.post.postCodeRequired'), trigger: 'blur' }],
    deptId: [{ required: true, message: t('system.post.departmentRequired'), trigger: 'blur' }],
    postSort: [{ required: true, message: t('system.post.postSortRequired'), trigger: 'blur' }]
  }
});

const { queryParams, form, rules } = toRefs<PageData<PostForm, PostQuery>>(data);
const { dialog, resetForm, openDialog, showDialog, closeDialog } = useFormDialog({
  form,
  formRef: postFormRef,
  initialFormData: initFormData
});
const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  resetExtras: () => {
    queryParams.value.deptId = undefined;
    treePanelRef.value?.setCurrentKey(undefined);
    queryParams.value.belongDeptId = undefined;
  },
  afterReset: () => {
    handleQuery();
  }
});

/** Query department dropdown tree structure */
const getTreeSelect = async () => {
  const res = await deptTreeSelect();
  deptOptions.value = res.data;
};

/** Tree node click handler */
const handleNodeClick = (data: DeptVO) => {
  queryParams.value.belongDeptId = data.id;
  queryParams.value.deptId = undefined;
  handleQuery();
};

/** Query post list */
const getList = async () => {
  await withLoading(async () => {
    const res = await listPost(queryParams.value);
    postList.value = res.data?.rows;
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
  if (queryParams.value.deptId) {
    queryParams.value.belongDeptId = undefined;
  }
  getList();
};

/** Add button action */
const handleAdd = () => {
  openDialog(t('system.post.addPost'));
};

/** Edit button action */
const handleUpdate = async (row?: Partial<PostVO>) => {
  resetForm();
  const postId = row?.postId || ids.value[0];
  const res = await getPost(postId);
  Object.assign(form.value, res.data);
  showDialog(t('system.post.editPost'));
};

/** Submit button */
const submitForm = () => {
  postFormRef.value?.validate(async (valid: boolean) => {
    if (valid) {
      form.value.postId ? await updatePost(form.value) : await addPost(form.value);
      modal.msgSuccess(t('action.operationSuccess'));
      closeDialog();
      await getList();
    }
  });
};

/** Delete button action */
const handleDelete = async (row?: Partial<PostVO>) => {
  const postIds = row?.postId || ids.value;
  await modal.confirm(t('system.post.deleteConfirm', { id: postIds }));
  await delPost(postIds);
  await getList();
  modal.msgSuccess(t('action.deleteSuccess'));
};

/** Export button action */
const handleExport = () => {
  requestDownload(
    'system/post/export',
    {
      ...queryParams.value
    },
    `post_${new Date().getTime()}.xlsx`
  );
};

onMounted(() => {
  getTreeSelect(); // initialize department data
  getList();
});
</script>

<style lang="scss" scoped>
@use '@/assets/styles/components/page-shell' as pageShell;

@include pageShell.tree-table-crud-page;
</style>
