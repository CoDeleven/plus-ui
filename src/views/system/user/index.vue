<template>
  <div class="p-2 system-user-page">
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
              <el-form-item :label="$t('system.user.username')" prop="userName">
                <el-input
                  v-model="queryParams.userName"
                  :placeholder="$t('system.user.usernamePlaceholder')"
                  clearable
                  @keyup.enter="handleQuery"
                />
              </el-form-item>
              <el-form-item :label="$t('system.user.nickname')" prop="nickName">
                <el-input
                  v-model="queryParams.nickName"
                  :placeholder="$t('system.user.nicknamePlaceholder')"
                  clearable
                  @keyup.enter="handleQuery"
                />
              </el-form-item>
              <el-form-item :label="$t('system.user.phoneNumber')" prop="phoneNumber">
                <el-input
                  v-model="queryParams.phoneNumber"
                  :placeholder="$t('system.user.phoneNumberPlaceholder')"
                  clearable
                  @keyup.enter="handleQuery"
                />
              </el-form-item>

              <el-form-item :label="$t('action.status')" prop="status">
                <el-select v-model="queryParams.status" :placeholder="$t('system.user.userStatus')" clearable>
                  <el-option
                    v-for="dict in sys_normal_disable"
                    :key="dict.value"
                    :label="dict.label"
                    :value="dict.value"
                  />
                </el-select>
              </el-form-item>
              <el-form-item :label="$t('action.createTime')" style="width: 308px">
                <el-date-picker
                  v-model="dateRange"
                  value-format="YYYY-MM-DD HH:mm:ss"
                  type="daterange"
                  range-separator="-"
                  :start-placeholder="$t('action.startDate')"
                  :end-placeholder="$t('action.endDate')"
                  :default-time="[new Date(2000, 1, 1, 0, 0, 0), new Date(2000, 1, 1, 23, 59, 59)]"
                ></el-date-picker>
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
                <span class="panel-kicker">User Dataset</span>
                <h3>{{ $t('system.user.userList') }}</h3>
                <p>{{ $t('system.user.userListDesc', { total }) }}</p>
              </div>
              <div class="toolbar-actions">
                <el-button v-has-permi="['system:user:add']" type="primary" plain icon="Plus" @click="handleAdd()">
                  {{ $t('action.add') }}
                </el-button>
                <el-button
                  v-has-permi="['system:user:edit']"
                  type="success"
                  plain
                  :disabled="single"
                  icon="Edit"
                  @click="handleUpdate()"
                >
                  {{ $t('action.edit') }}
                </el-button>
                <el-button
                  v-has-permi="['system:user:remove']"
                  type="danger"
                  plain
                  :disabled="multiple"
                  icon="Delete"
                  @click="handleDelete()"
                >
                  {{ $t('action.delete') }}
                </el-button>
                <el-button
                  v-hasPermi="['system:user:edit']"
                  type="warning"
                  plain
                  icon="Unlock"
                  :disabled="single"
                  @click="handleUnlock()"
                >
                  {{ $t('system.user.unlock') }}
                </el-button>
                <el-dropdown class="mt-[1px]">
                  <el-button plain type="info">
                    {{ $t('action.more') }}
                    <el-icon class="el-icon--right"><arrow-down /></el-icon>
                  </el-button>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item icon="Download" @click="importTemplate">{{ $t('system.user.downloadTemplate') }}</el-dropdown-item>
                      <!-- Note: el-dropdown-item is lazily rendered, so v-has-permi does not apply - use v-if calling the permission check instead -->
                      <el-dropdown-item v-if="checkPermi(['system:user:import'])" icon="Top" @click="handleImport">
                        {{ $t('system.user.importData') }}
                      </el-dropdown-item>
                      <el-dropdown-item v-if="checkPermi(['system:user:export'])" icon="Download" @click="handleExport">
                        {{ $t('system.user.exportData') }}
                      </el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
                <right-toolbar
                  v-model:show-search="showSearch"
                  :columns="columns"
                  :search="false"
                  storage-key="sys_user_column_visible"
                  @query-table="getList"
                ></right-toolbar>
              </div>
            </div>
          </template>

          <el-table
            v-loading="loading"
            border
            class="data-table"
            :data="userList"
            @selection-change="handleSelectionChange"
          >
            <el-table-column type="selection" width="50" align="center" />
            <el-table-column v-if="columns[0].visible" key="userId" :label="$t('system.user.userId')" align="center" prop="userId" />
            <el-table-column
              v-if="columns[1].visible"
              key="userName"
              :label="$t('system.user.username')"
              align="center"
              :show-overflow-tooltip="true"
            >
              <template #default="scope">
                <el-link type="primary" underline="never" @click="handleViewDetail(scope.row)">
                  {{ scope.row.userName }}
                </el-link>
              </template>
            </el-table-column>
            <el-table-column
              v-if="columns[2].visible"
              key="nickName"
              :label="$t('system.user.nickname')"
              align="center"
              prop="nickName"
              :show-overflow-tooltip="true"
            />
            <el-table-column
              v-if="columns[3].visible"
              key="deptName"
              :label="$t('system.user.deptName')"
              align="center"
              prop="deptName"
              :show-overflow-tooltip="true"
            />
            <el-table-column
              v-if="columns[4].visible"
              key="phoneNumber"
              :label="$t('system.user.phoneNumber')"
              align="center"
              prop="phoneNumber"
              width="120"
            />
            <el-table-column v-if="columns[5].visible" key="status" :label="$t('action.status')" align="center">
              <template #default="scope">
                <el-switch
                  v-model="scope.row.status"
                  active-value="0"
                  inactive-value="1"
                  @change="handleStatusChange(scope.row)"
                ></el-switch>
              </template>
            </el-table-column>

            <el-table-column v-if="columns[6].visible" :label="$t('action.createTime')" align="center" prop="createTime" width="160">
              <template #default="scope">
                <span>{{ scope.row.createTime }}</span>
              </template>
            </el-table-column>

            <el-table-column :label="$t('action.operation')" fixed="right" width="180" class-name="small-padding fixed-width">
              <template #default="scope">
                <el-tooltip v-if="scope.row.userId !== '1761100000000000001'" :content="$t('action.edit')" placement="top">
                  <el-button
                    v-hasPermi="['system:user:edit']"
                    link
                    type="primary"
                    icon="Edit"
                    @click="handleUpdate(scope.row)"
                  ></el-button>
                </el-tooltip>
                <el-tooltip v-if="scope.row.userId !== '1761100000000000001'" :content="$t('action.delete')" placement="top">
                  <el-button
                    v-hasPermi="['system:user:remove']"
                    link
                    type="primary"
                    icon="Delete"
                    @click="handleDelete(scope.row)"
                  ></el-button>
                </el-tooltip>

                <el-tooltip v-if="scope.row.userId !== '1761100000000000001'" :content="$t('system.user.resetPassword')" placement="top">
                  <el-button
                    v-hasPermi="['system:user:resetPwd']"
                    link
                    type="primary"
                    icon="Key"
                    @click="handleResetPwd(scope.row)"
                  ></el-button>
                </el-tooltip>

                <el-tooltip v-if="scope.row.userId !== '1761100000000000001'" :content="$t('system.user.assignRole')" placement="top">
                  <el-button
                    v-hasPermi="['system:user:edit']"
                    link
                    type="primary"
                    icon="CircleCheck"
                    @click="handleAuthRole(scope.row)"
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
      </el-col>
    </el-row>

    <!-- Add/edit user dialog -->
    <el-dialog
      ref="formDialogRef"
      v-model="dialog.visible"
      :title="dialog.title"
      width="600px"
      append-to-body
      @close="closeDialog"
    >
      <el-form ref="userFormRef" :model="form" :rules="rules" label-width="80px">
        <el-row>
          <el-col :span="12">
            <el-form-item :label="$t('system.user.nickname')" prop="nickName">
              <el-input v-model="form.nickName" :placeholder="$t('system.user.nicknamePlaceholder')" maxlength="30" />
            </el-form-item>
          </el-col>
          <el-col :span="12" v-if="form.userId == null || form.userId != useUserStore().userId">
            <el-form-item :label="$t('system.user.belongDept')" prop="deptId">
              <el-tree-select
                v-model="form.deptId"
                :data="enabledDeptOptions"
                :props="{ value: 'id', label: 'label', children: 'children' } as any"
                value-key="id"
                :placeholder="$t('system.user.belongDeptPlaceholder')"
                check-strictly
                @change="handleDeptChange"
              />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row>
          <el-col :span="12">
            <el-form-item :label="$t('system.user.phoneNumber')" prop="phoneNumber">
              <el-input v-model="form.phoneNumber" :placeholder="$t('system.user.phoneNumberPlaceholder')" maxlength="11" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item :label="$t('system.user.email')" prop="email">
              <el-input v-model="form.email" :placeholder="$t('system.user.emailPlaceholder')" maxlength="50" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row>
          <el-col :span="12">
            <el-form-item v-if="form.userId == undefined" :label="$t('system.user.username')" prop="userName">
              <el-input v-model="form.userName" :placeholder="$t('system.user.usernamePlaceholder')" maxlength="30" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item v-if="form.userId == undefined" :label="$t('system.user.password')" prop="password">
              <el-input
                v-model="form.password"
                :placeholder="$t('system.user.passwordPlaceholder')"
                type="password"
                maxlength="20"
                show-password
              />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row>
          <el-col :span="12">
            <el-form-item :label="$t('system.user.gender')">
              <el-select v-model="form.gender" :placeholder="$t('action.pleaseSelect')">
                <el-option
                  v-for="dict in sys_user_gender"
                  :key="dict.value"
                  :label="dict.label"
                  :value="dict.value"
                ></el-option>
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item :label="$t('action.status')">
              <el-radio-group v-model="form.status">
                <el-radio v-for="dict in sys_normal_disable" :key="dict.value" :value="dict.value">
                  {{ dict.label }}
                </el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row>
          <el-col :span="12" v-if="form.userId == null || form.userId != useUserStore().userId">
            <el-form-item :label="$t('system.user.post')">
              <el-select v-model="form.postIds" multiple :placeholder="$t('action.pleaseSelect')">
                <el-option
                  v-for="item in postOptions"
                  :key="item.postId"
                  :label="item.postName"
                  :value="item.postId"
                  :disabled="item.status == '1'"
                ></el-option>
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12" v-if="form.userId == null || form.userId != useUserStore().userId">
            <el-form-item :label="$t('system.user.role')" prop="roleIds">
              <el-select v-model="form.roleIds" filterable multiple :placeholder="$t('action.pleaseSelect')">
                <el-option
                  v-for="item in roleOptions"
                  :key="item.roleId"
                  :label="item.roleName"
                  :value="item.roleId"
                  :disabled="item.status == '1'"
                ></el-option>
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row>
          <el-col :span="24">
            <el-form-item :label="$t('action.remark')">
              <el-input v-model="form.remark" type="textarea" :placeholder="$t('system.user.remarkPlaceholder')"></el-input>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button type="primary" @click="submitForm">{{ $t('action.confirm') }}</el-button>
          <el-button @click="cancel()">{{ $t('action.cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- User import dialog -->
    <el-dialog v-model="upload.open" :title="upload.title" width="400px" append-to-body>
      <el-upload
        ref="uploadRef"
        :limit="1"
        accept=".xlsx, .xls"
        :headers="upload.headers"
        :action="upload.url + '?updateSupport=' + upload.updateSupport"
        :disabled="upload.isUploading"
        :on-progress="handleFileUploadProgress"
        :on-success="handleFileSuccess"
        :auto-upload="false"
        drag
      >
        <el-icon class="el-icon--upload">
          <UploadFilled />
        </el-icon>
        <div class="el-upload__text">
          {{ $t('system.user.dropFileHere') }}
          <em>{{ $t('system.user.clickToUpload') }}</em>
        </div>
        <template #tip>
          <div class="text-center el-upload__tip">
            <div class="el-upload__tip">
              <el-checkbox v-model="upload.updateSupport" />
              {{ $t('system.user.updateExistingUsers') }}
            </div>
            <span>{{ $t('system.user.onlyXlsXlsx') }}</span>
            <el-link
              type="primary"
              underline="never"
              style="font-size: 12px; vertical-align: baseline"
              @click="importTemplate"
            >
              {{ $t('system.user.downloadTemplate') }}
            </el-link>
          </div>
        </template>
      </el-upload>
      <template #footer>
        <div class="dialog-footer">
          <el-button type="primary" @click="submitFileForm">{{ $t('action.confirm') }}</el-button>
          <el-button @click="upload.open = false">{{ $t('action.cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- User detail drawer -->
    <user-view-drawer ref="userViewRef" />
  </div>
</template>

<script setup name="User" lang="ts">
import { to } from 'await-to-js';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { getConfigKey } from '@/api/system/config';
import { DeptTreeVO, DeptVO } from '@/api/system/dept/types';
import { optionselect } from '@/api/system/post';
import { PostVO } from '@/api/system/post/types';
import { RoleVO } from '@/api/system/role/types';
import api from '@/api/system/user';
import { UserForm, UserQuery, UserVO } from '@/api/system/user/types';
import TreePanel from '@/components/TreePanel/index.vue';
import { useLoading } from '@/hooks/async/useLoading';
import { useDialogState } from '@/hooks/dialog/useDialogState';
import { useDateRangeQuery } from '@/hooks/form/useDateRangeQuery';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import { useTreeCollapsed } from '@/hooks/tree/useTreeCollapsed';
import modal from '@/plugins/modal';
import { useUserStore } from '@/store/modules/user';
import { useDict } from '@/utils/dict';
import { checkPermi } from '@/utils/permission';
import { globalHeaders } from '@/utils/request';
import { download as requestDownload } from '@/utils/request';
import UserViewDrawer from './view.vue';

const router = useRouter();
const { t } = useI18n();
const { sys_normal_disable, sys_user_gender } = toRefs<any>(useDict('sys_normal_disable', 'sys_user_gender'));
const userList = ref<UserVO[]>();
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const total = ref(0);
const { dateRange, applyDateRange, resetDateRange } = useDateRangeQuery();
const { treeCollapsed } = useTreeCollapsed();
const deptOptions = ref<DeptTreeVO[]>([]);
const enabledDeptOptions = ref<DeptTreeVO[]>([]);
const initPassword = ref<string>('');
const postOptions = ref<PostVO[]>([]);
const roleOptions = ref<RoleVO[]>([]);
/*** User import parameters */
const upload = reactive<ImportOption>({
  // whether the import dialog is shown
  open: false,
  // import dialog title
  title: '',
  // whether upload is disabled
  isUploading: false,
  // whether to overwrite existing users
  updateSupport: 0,
  // request headers
  headers: globalHeaders(),
  // upload url
  url: import.meta.env.VITE_APP_BASE_API + '/system/user/importData'
});
// column show/hide info
const columns = ref<FieldOption[]>([
  { key: 0, label: t('system.user.userId'), visible: false, children: [] },
  { key: 1, label: t('system.user.username'), visible: true, children: [] },
  { key: 2, label: t('system.user.nickname'), visible: true, children: [] },
  { key: 3, label: t('system.user.deptName'), visible: true, children: [] },
  { key: 4, label: t('system.user.phoneNumber'), visible: true, children: [] },
  { key: 5, label: t('action.status'), visible: true, children: [] },
  { key: 6, label: t('action.createTime'), visible: true, children: [] }
]);

const treePanelRef = ref<InstanceType<typeof TreePanel>>();
const queryFormRef = ref<ElFormInstance>();
const userFormRef = ref<ElFormInstance>();
const uploadRef = ref<ElUploadInstance>();
const formDialogRef = ref<ElDialogInstance>();
const userViewRef = ref<InstanceType<typeof UserViewDrawer>>();

const initFormData: UserForm = {
  userId: undefined,
  deptId: undefined,
  userName: '',
  nickName: undefined,
  password: '',
  phoneNumber: undefined,
  email: undefined,
  gender: undefined,
  status: '0',
  remark: '',
  postIds: [],
  roleIds: []
};

const initData: PageData<UserForm, UserQuery> = {
  form: { ...initFormData },
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    userName: '',
    phoneNumber: '',
    status: '',
    deptId: '',
    roleId: ''
  },
  rules: {
    userName: [
      { required: true, message: t('system.user.usernameRequired'), trigger: 'blur' },
      {
        min: 2,
        max: 20,
        message: t('system.user.usernameLength'),
        trigger: 'blur'
      }
    ],
    nickName: [{ required: true, message: t('system.user.nicknameRequired'), trigger: 'blur' }],
    password: [
      { required: true, message: t('system.user.passwordRequired'), trigger: 'blur' },
      {
        min: 5,
        max: 20,
        message: t('system.user.passwordLength'),
        trigger: 'blur'
      },
      {
        pattern: /^[^<>"'|\\]+$/,
        message: t('system.user.illegalChars'),
        trigger: 'blur'
      }
    ],
    email: [
      {
        type: 'email',
        message: t('system.user.emailInvalid'),
        trigger: ['blur', 'change']
      }
    ],
    phoneNumber: [
      {
        pattern: /^1[3456789][0-9]\d{8}$/,
        message: t('system.user.phoneInvalid'),
        trigger: 'blur'
      }
    ],
    roleIds: [{ required: true, message: t('system.user.roleRequired'), trigger: 'blur' }]
  }
};
const data = reactive<PageData<UserForm, UserQuery>>(initData);

const { queryParams, form, rules } = toRefs<PageData<UserForm, UserQuery>>(data);
const { ids, single, multiple, handleSelectionChange } = useTableSelection<UserVO>(item => item.userId);
const { dialog, openDialog: openUserDialog, closeDialog: closeUserDialog, setTitle: setDialogTitle } = useDialogState();

/** Query user list */
const getList = async () => {
  await withLoading(async () => {
    const res = await api.listUser(applyDateRange(queryParams.value));
    userList.value = res.data?.rows;
    total.value = res.data?.total;
  });
};

/** Query department tree */
const getDeptTree = async () => {
  const res = await api.deptTreeSelect();
  deptOptions.value = res.data;
  enabledDeptOptions.value = filterDisabledDept(res.data);
};

/** Filter out disabled departments, returning a separate tree so the left-side full tree isn't mutated */
const filterDisabledDept = (deptList: DeptTreeVO[]): DeptTreeVO[] => {
  return deptList.reduce<DeptTreeVO[]>((result, dept) => {
    if (dept.disabled) {
      return result;
    }
    result.push({
      ...dept,
      children: dept.children?.length ? filterDisabledDept(dept.children) : []
    });
    return result;
  }, []);
};

/** Tree node click handler */
const handleNodeClick = (data: DeptVO) => {
  queryParams.value.deptId = data.id;
  handleQuery();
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
  resetExtras: () => {
    resetDateRange();
    queryParams.value.deptId = undefined;
    treePanelRef.value?.setCurrentKey(undefined);
  },
  afterReset: () => {
    handleQuery();
  }
});

/** Delete button action */
const handleDelete = async (row?: Partial<UserVO>) => {
  const userIds = row?.userId || ids.value;
  const [err] = await to(modal.confirm(t('system.user.deleteConfirm', { id: userIds })) as any);
  if (!err) {
    await api.delUser(userIds);
    await getList();
    modal.msgSuccess(t('action.deleteSuccess'));
  }
};

/** Unlock button action */
const handleUnlock = async () => {
  const userId = ids.value[0];
  const [err] = await to(modal.confirm(t('system.user.unlockConfirm', { id: userId })) as any);
  if (!err) {
    await api.unlockUser(userId);
    modal.msgSuccess(t('system.user.unlockSuccess', { id: userId }));
  }
};

/** Change user status */
const handleStatusChange = async (row: Partial<UserVO>) => {
  const text = row.status === '0' ? t('system.user.enableWord') : t('system.user.disableWord');
  try {
    await modal.confirm(t('system.user.statusChangeConfirm', { action: text, name: row.userName }));
    await api.changeUserStatus(row.userId, row.status);
    modal.msgSuccess(t('action.operationSuccess'));
  } catch (err) {
    row.status = row.status === '0' ? '1' : '0';
  }
};
/** Go to role assignment */
const handleAuthRole = (row: Partial<UserVO>) => {
  const userId = row.userId;
  router.push('/system/user-auth/role/' + userId);
};

/** Reset password button action */
const handleResetPwd = async (row: Partial<UserVO>) => {
  const [err, res] = await to(
    ElMessageBox.prompt(t('system.user.resetPwdPrompt', { name: row.userName }), t('common.systemPrompt'), {
      confirmButtonText: t('action.confirm'),
      cancelButtonText: t('action.cancel'),
      closeOnClickModal: false,
      inputPattern: /^.{5,20}$/,
      inputErrorMessage: t('system.user.passwordLength'),
      inputValidator: value => {
        if (/<|>|"|'|\||\\/.test(value)) {
          return t('system.user.illegalChars');
        }
      }
    })
  );
  if (!err && res) {
    await api.resetUserPwd(row.userId, res.value);
    modal.msgSuccess(t('system.user.resetPwdSuccess', { password: res.value }));
  }
};

/** Detail button action */
const handleViewDetail = (row: Partial<UserVO>) => {
  userViewRef.value?.openDrawer(row.userId);
};

/** Import button action */
const handleImport = () => {
  upload.title = t('system.user.importUsersTitle');
  upload.open = true;
};
/** Export button action */
const handleExport = () => {
  requestDownload(
    'system/user/export',
    {
      ...queryParams.value
    },
    `user_${new Date().getTime()}.xlsx`
  );
};
/** Download template action */
const importTemplate = () => {
  requestDownload('system/user/importTemplate', {}, `user_template_${new Date().getTime()}.xlsx`);
};

/** File upload in progress handler */
const handleFileUploadProgress = () => {
  upload.isUploading = true;
};

const formatImportResultMessage = (message: unknown) => {
  return String(message ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/&nbsp;/gi, ' ')
    .replace(/<[^>]+>/g, '');
};

/** File upload success handler */
const handleFileSuccess = (response: any, file: UploadFile) => {
  upload.open = false;
  upload.isUploading = false;
  uploadRef.value?.handleRemove(file);
  ElMessageBox.alert(formatImportResultMessage(response.msg), t('system.importResult'), {
    customClass: 'import-result-box'
  });
  getList();
};

/** Submit uploaded file */
function submitFileForm() {
  uploadRef.value?.submit();
}

/** Reset form */
const reset = () => {
  form.value = { ...initFormData };
  userFormRef.value?.resetFields();
};
/** Cancel button */
const cancel = () => {
  closeUserDialog();
  reset();
};

/** Add button action */
const handleAdd = async () => {
  reset();
  const { data } = await api.getUser();
  setDialogTitle(t('system.user.addUser'));
  openUserDialog();
  postOptions.value = data.posts;
  roleOptions.value = data.roles;
  form.value.password = initPassword.value.toString();
};

/** Edit button action */
const handleUpdate = async (row?: Partial<UserForm>) => {
  reset();
  const userId = row?.userId || ids.value[0];
  const { data } = await api.getUser(userId);
  setDialogTitle(t('system.user.editUser'));
  openUserDialog();
  Object.assign(form.value, data.user);
  postOptions.value = data.posts;
  roleOptions.value = Array.from(
    new Map([...data.roles, ...data.user.roles].map(role => [role.roleId, role])).values()
  );
  form.value.postIds = data.postIds;
  form.value.roleIds = data.roleIds;
  form.value.password = '';
};

/** Submit button */
const submitForm = () => {
  userFormRef.value?.validate(async (valid: boolean) => {
    if (valid) {
      if (form.value.userId) {
        // Not allowed to edit own role/department/post when editing yourself
        if (form.value.userId == useUserStore().userId) {
          form.value.roleIds = null;
          form.value.deptId = null;
          form.value.postIds = null;
        }
        await api.updateUser(form.value);
      } else {
        await api.addUser(form.value);
      }
      modal.msgSuccess(t('action.operationSuccess'));
      closeUserDialog();
      await getList();
    }
  });
};

/**
 * Close the user dialog
 */
const closeDialog = () => {
  closeUserDialog();
  resetForm();
};

/**
 * Reset the form
 */
const resetForm = () => {
  userFormRef.value?.resetFields();
  userFormRef.value?.clearValidate();

  form.value.id = undefined;
  form.value.status = '1';
};
onMounted(() => {
  getDeptTree(); // initialize department data
  getList(); // initialize list data
  getConfigKey('sys.user.initPassword').then(response => {
    initPassword.value = response.data;
  });
});

async function handleDeptChange(value: number | string) {
  const response = await optionselect(value);
  postOptions.value = response.data;
  form.value.postIds = [];
}
</script>

<style lang="scss" scoped>
@use '@/assets/styles/components/page-shell' as pageShell;

@include pageShell.tree-table-crud-page;

:global(.import-result-box .el-message-box__message) {
  max-height: 70vh;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px 20px 0;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
