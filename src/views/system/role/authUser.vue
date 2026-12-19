<template>
  <div class="p-2 app-container role-auth-user-page">
    <div class="search-wrap">
      <el-card shadow="hover" class="search-panel" :class="{ 'is-collapsed': !showSearch }">
        <template #header>
          <div class="panel-heading search-panel-toggle" @click.stop="showSearch = !showSearch">
            <div><h3>{{ $t('system.user.searchFilters') }}</h3></div>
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
          <el-form-item :label="$t('system.user.phoneNumber')" prop="phoneNumber">
            <el-input
              v-model="queryParams.phoneNumber"
              :placeholder="$t('system.user.phoneNumberPlaceholder')"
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
            <h3>{{ $t('system.authUser.authorizedUsers') }}</h3>
          </div>
          <div class="toolbar-actions">
            <el-button v-hasPermi="['system:role:add']" type="primary" plain icon="Plus" @click="openSelectUser">
              {{ $t('system.authUser.addUser') }}
            </el-button>
            <el-button
              v-hasPermi="['system:role:remove']"
              type="danger"
              plain
              icon="CircleClose"
              :disabled="multiple"
              @click="cancelAuthUserAll"
            >
              {{ $t('system.authUser.batchCancelAuth') }}
            </el-button>
            <el-button type="warning" plain icon="Close" @click="handleClose">{{ $t('system.authUser.close') }}</el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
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
        <el-table-column type="selection" width="55" align="center" />
        <el-table-column :label="$t('system.user.username')" prop="userName" :show-overflow-tooltip="true" />
        <el-table-column :label="$t('system.user.nickname')" prop="nickName" :show-overflow-tooltip="true" />
        <el-table-column :label="$t('system.user.email')" prop="email" :show-overflow-tooltip="true" />
        <el-table-column :label="$t('system.user.phoneNumber')" prop="phoneNumber" :show-overflow-tooltip="true" />
        <el-table-column :label="$t('action.status')" align="center" prop="status">
          <template #default="scope">
            <dict-tag :options="sys_normal_disable" :value="scope.row.status" />
          </template>
        </el-table-column>
        <el-table-column :label="$t('action.createTime')" align="center" prop="createTime" width="180">
          <template #default="scope">
            <span>{{ scope.row.createTime }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="$t('action.operation')" align="center" class-name="small-padding fixed-width">
          <template #default="scope">
            <el-tooltip :content="$t('system.authUser.cancelAuth')" placement="top">
              <el-button
                v-hasPermi="['system:role:remove']"
                link
                type="primary"
                icon="CircleClose"
                @click="cancelAuthUser(scope.row)"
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
      <select-user ref="selectRef" :role-id="queryParams.roleId" @ok="handleQuery" />
    </el-card>
  </div>
</template>

<script setup name="AuthUser" lang="ts">
import { RouteLocationNormalized } from 'vue-router';
import { allocatedUserList, authUserCancel, authUserCancelAll } from '@/api/system/role';
import { UserQuery } from '@/api/system/user/types';
import { UserVO } from '@/api/system/user/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import modal from '@/plugins/modal';
import tab from '@/plugins/tab';
import { useDict } from '@/utils/dict';
import { useI18n } from 'vue-i18n';
import SelectUser from './selectUser.vue';

const { t } = useI18n();
const route = useRoute();
const { sys_normal_disable } = toRefs<any>(useDict('sys_normal_disable'));

const userList = ref<UserVO[]>([]);
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const total = ref(0);

const queryFormRef = ref<ElFormInstance>();
const selectRef = ref<InstanceType<typeof SelectUser>>();

const queryParams = reactive<UserQuery>({
  pageNum: 1,
  pageSize: 10,
  roleId: route.params.roleId as string,
  userName: undefined,
  phoneNumber: undefined
});
const { ids: userIds, multiple, handleSelectionChange } = useTableSelection<UserVO>(item => item.userId);

/** Query authorized user list */
const getList = async () => {
  await withLoading(async () => {
    const res = await allocatedUserList(queryParams);
    userList.value = res.data?.rows;
    total.value = res.data?.total;
  });
};
// back button
const handleClose = () => {
  const obj: RouteLocationNormalized = {
    path: '/system/role',
    fullPath: '',
    hash: '',
    matched: [],
    meta: undefined,
    name: undefined,
    params: undefined,
    query: undefined,
    redirectedFrom: undefined
  };
  tab.closeOpenPage(obj as any);
};
/** Search button action */
const handleQuery = () => {
  queryParams.pageNum = 1;
  getList();
};
const { resetQuery } = useSearchReset({
  queryFormRef,
  afterReset: () => {
    handleQuery();
  }
});
/** Open the select-user dialog */
const openSelectUser = () => {
  selectRef.value?.show();
};
/** Cancel authorization button action */
const cancelAuthUser = async (row: Partial<UserVO>) => {
  await modal.confirm(t('system.authUser.cancelAuthConfirm', { name: row.userName }));
  await authUserCancel({ userId: row.userId, roleId: queryParams.roleId });
  await getList();
  modal.msgSuccess(t('system.authUser.cancelAuthSuccess'));
};
/** Batch cancel authorization button action */
const cancelAuthUserAll = async () => {
  const roleId = queryParams.roleId;
  const uIds = userIds.value.join(',');
  await modal.confirm(t('system.authUser.batchCancelAuthConfirm'));
  await authUserCancelAll({ roleId: roleId, userIds: uIds });
  await getList();
  modal.msgSuccess(t('system.authUser.cancelAuthSuccess'));
};

onMounted(() => {
  getList();
});
</script>
