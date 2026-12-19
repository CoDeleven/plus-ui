<template>
  <el-row>
    <el-dialog v-model="visible" :title="$t('system.authUser.selectUser')" width="800px" top="5vh" append-to-body class="select-user-dialog">
      <div class="p-2 select-user-shell">
        <el-card shadow="hover" class="search-panel select-user-card">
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

        <el-card shadow="hover" class="table-panel select-user-card">
          <el-table
            ref="tableRef"
            border
            class="data-table"
            :data="userList"
            height="260px"
            @row-click="clickRow"
            @selection-change="handleSelectionChange"
          >
            <el-table-column type="selection" width="55"></el-table-column>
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
                <span>{{ parseTime(scope.row.createTime) }}</span>
              </template>
            </el-table-column>
          </el-table>
          <pagination
            v-if="total > 0"
            v-model:page="queryParams.pageNum"
            v-model:limit="queryParams.pageSize"
            :total="total"
            @pagination="getList"
          />
        </el-card>
      </div>
      <template #footer>
        <div class="dialog-footer">
          <el-button type="primary" @click="handleSelectUser">{{ $t('action.confirm') }}</el-button>
          <el-button @click="visible = false">{{ $t('action.cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>
  </el-row>
</template>

<script setup name="SelectUser" lang="ts">
import { authUserSelectAll, unallocatedUserList } from '@/api/system/role';
import { UserVO } from '@/api/system/user/types';
import { UserQuery } from '@/api/system/user/types';
import modal from '@/plugins/modal';
import { useDict } from '@/utils/dict';
import { parseTime } from '@/utils/ruoyi';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const props = defineProps({
  roleId: {
    type: [Number, String],
    required: true
  }
});

const { sys_normal_disable } = toRefs<any>(useDict('sys_normal_disable'));

const userList = ref<UserVO[]>([]);
const visible = ref(false);
const total = ref(0);
const userIds = ref<Array<string | number>>([]);

const queryParams = reactive<UserQuery>({
  pageNum: 1,
  pageSize: 10,
  roleId: undefined,
  userName: undefined,
  phoneNumber: undefined
});

const tableRef = ref<ElTableInstance>();
const queryFormRef = ref<ElFormInstance>();

const show = () => {
  queryParams.roleId = props.roleId;
  getList();
  visible.value = true;
};

/**
 * Row click handler
 */
const clickRow = (row: any) => {
  // Element Plus bug workaround
  tableRef.value?.toggleRowSelection(row, false);
};
/** Checkbox selection change handler */
const handleSelectionChange = (selection: UserVO[]) => {
  userIds.value = selection.map((item: UserVO) => item.userId);
};

/** Query data */
const getList = async () => {
  const res = await unallocatedUserList(queryParams);
  userList.value = res.data?.rows;
  total.value = res.data?.total;
};
/** Search button action */
const handleQuery = () => {
  queryParams.pageNum = 1;
  getList();
};
/** Reset button action */
const resetQuery = () => {
  queryFormRef.value?.resetFields();
  getList();
};

const emit = defineEmits(['ok']);
/** Select and authorize users action */
const handleSelectUser = async () => {
  const roleId = queryParams.roleId;
  const ids = userIds.value.join(',');
  if (ids == '') {
    modal.msgError(t('system.authUser.pleaseSelectUserToAssign'));
    return;
  }
  await authUserSelectAll({ roleId, userIds: ids });
  modal.msgSuccess(t('system.authUser.assignSuccess'));
  emit('ok');
  visible.value = false;
};
// expose
defineExpose({
  show
});
</script>

<style lang="scss" scoped>
@use '@/assets/styles/components/selector-dialog' as selectorDialog;

@include selectorDialog.shell-gap('.select-user-shell');
@include selectorDialog.dialog-body-padding('select-user-dialog');

.select-user-card :deep(.el-card__body) {
  padding: 14px 16px !important;
}
</style>
