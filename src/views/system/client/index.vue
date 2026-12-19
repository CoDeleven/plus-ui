<template>
  <div class="p-2 app-container system-client-page">
    <div class="search-wrap">
      <el-card shadow="hover" class="search-panel" :class="{ 'is-collapsed': !showSearch }">
        <template #header>
          <div class="panel-heading search-panel-toggle" @click.stop="showSearch = !showSearch">
            <div><h3>{{ $t('system.user.searchFilters') }}</h3></div>
          </div>
        </template>
        <el-form ref="queryFormRef" :model="queryParams" :inline="true" label-width="85px" class="query-form">
          <el-form-item :label="$t('system.client.clientKey')" prop="clientKey">
            <el-input
              v-model="queryParams.clientKey"
              :placeholder="$t('system.client.clientKeyPlaceholder')"
              clearable
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item :label="$t('system.client.clientSecret')" prop="clientSecret">
            <el-input
              v-model="queryParams.clientSecret"
              :placeholder="$t('system.client.clientSecretPlaceholder')"
              clearable
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item :label="$t('action.status')" prop="status">
            <el-select v-model="queryParams.status" :placeholder="$t('system.client.pleaseSelectStatus')" clearable>
              <el-option v-for="dict in sys_normal_disable" :key="dict.value" :label="dict.label" :value="dict.value" />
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
            <h3>{{ $t('system.client.clientList') }}</h3>
          </div>
          <div class="toolbar-actions">
            <el-button v-hasPermi="['system:client:add']" type="primary" plain icon="Plus" @click="handleAdd">
              {{ $t('action.add') }}
            </el-button>
            <el-button
              v-hasPermi="['system:client:edit']"
              type="success"
              plain
              icon="Edit"
              :disabled="single"
              @click="handleUpdate()"
            >
              {{ $t('action.edit') }}
            </el-button>
            <el-button
              v-hasPermi="['system:client:remove']"
              type="danger"
              plain
              icon="Delete"
              :disabled="multiple"
              @click="handleDelete()"
            >
              {{ $t('action.delete') }}
            </el-button>
            <el-button v-hasPermi="['system:client:export']" type="warning" plain icon="Download" @click="handleExport">
              {{ $t('action.export') }}
            </el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
          </div>
        </div>
      </template>

      <el-table
        v-loading="loading"
        :data="clientList"
        border
        class="data-table"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="55" align="center" />
        <el-table-column v-if="false" label="id" align="center" prop="id" />
        <el-table-column :label="$t('system.client.clientId')" align="center" prop="clientId" />
        <el-table-column :label="$t('system.client.clientKey')" align="center" prop="clientKey" />
        <el-table-column :label="$t('system.client.clientSecret')" align="center" prop="clientSecret" />
        <el-table-column :label="$t('system.client.grantType')" align="center">
          <template #default="scope">
            <dict-tag class="grant-type-tag" :options="sys_grant_type" :value="scope.row.grantTypeList" />
          </template>
        </el-table-column>
        <el-table-column :label="$t('system.client.deviceType')" align="center">
          <template #default="scope">
            <dict-tag :options="sys_device_type" :value="scope.row.deviceType" />
          </template>
        </el-table-column>
        <el-table-column :label="$t('system.client.allowedPaths')" align="center">
          <template #default="scope">
            <div class="rule-tag-list">
              <el-tag
                v-for="path in getRuleList(scope.row.accessPathList, scope.row.accessPath)"
                :key="path"
                size="small"
                effect="plain"
              >
                {{ path }}
              </el-tag>
              <span v-if="!getRuleList(scope.row.accessPathList, scope.row.accessPath).length" class="rule-empty">
                {{ $t('system.client.allPaths') }}
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="$t('system.client.allowedIps')" align="center">
          <template #default="scope">
            <div class="rule-tag-list">
              <el-tag
                v-for="ip in getRuleList(scope.row.ipWhitelistList, scope.row.ipWhitelist)"
                :key="ip"
                size="small"
                type="success"
                effect="plain"
              >
                {{ ip }}
              </el-tag>
              <span v-if="!getRuleList(scope.row.ipWhitelistList, scope.row.ipWhitelist).length" class="rule-empty">
                {{ $t('system.client.allIps') }}
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="$t('system.client.activeTimeout')" align="center" prop="activeTimeout" />
        <el-table-column :label="$t('system.client.fixedTimeout')" align="center" prop="timeout" />
        <el-table-column key="status" :label="$t('action.status')" align="center">
          <template #default="scope">
            <el-switch
              v-model="scope.row.status"
              active-value="0"
              inactive-value="1"
              @change="handleStatusChange(scope.row)"
            ></el-switch>
          </template>
        </el-table-column>
        <el-table-column :label="$t('action.operation')" align="center" class-name="small-padding fixed-width">
          <template #default="scope">
            <el-tooltip :content="$t('action.edit')" placement="top">
              <el-button
                v-hasPermi="['system:client:edit']"
                link
                type="primary"
                icon="Edit"
                @click="handleUpdate(scope.row)"
              ></el-button>
            </el-tooltip>
            <el-tooltip :content="$t('action.delete')" placement="top">
              <el-button
                v-hasPermi="['system:client:remove']"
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
    <!-- Add/edit client dialog -->
    <el-dialog v-model="dialog.visible" :title="dialog.title" width="760px" append-to-body>
      <el-form ref="clientFormRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item :label="$t('system.client.clientKey')" prop="clientKey">
          <el-input v-model="form.clientKey" :disabled="form.id != null" :placeholder="$t('system.client.clientKeyPlaceholder')" />
        </el-form-item>
        <el-form-item :label="$t('system.client.clientSecret')" prop="clientSecret">
          <el-input v-model="form.clientSecret" :disabled="form.id != null" :placeholder="$t('system.client.clientSecretPlaceholder')" />
        </el-form-item>
        <el-form-item :label="$t('system.client.grantType')" prop="grantTypeList">
          <el-select v-model="form.grantTypeList" multiple :placeholder="$t('system.client.grantTypePlaceholder')">
            <el-option
              v-for="dict in sys_grant_type"
              :key="dict.value"
              :label="dict.label"
              :value="dict.value"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item :label="$t('system.client.deviceType')" prop="deviceType">
          <el-select v-model="form.deviceType" :placeholder="$t('system.client.devicePlaceholder')">
            <el-option
              v-for="dict in sys_device_type"
              :key="dict.value"
              :label="dict.label"
              :value="dict.value"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item prop="accessPath" label-width="auto">
          <template #label>
            <span>
              <el-tooltip :content="$t('system.client.allowedPathsHint')" placement="top">
                <el-icon><question-filled /></el-icon>
              </el-tooltip>
              {{ $t('system.client.allowedPathsLabel') }}
            </span>
          </template>
          <el-input v-model="form.accessPath" type="textarea" :rows="4" :placeholder="$t('system.client.allowedPathsExample')" />
        </el-form-item>
        <el-form-item prop="ipWhitelist" label-width="auto">
          <template #label>
            <span>
              <el-tooltip
                :content="$t('system.client.ipWhitelistHint')"
                placement="top"
              >
                <el-icon><question-filled /></el-icon>
              </el-tooltip>
              {{ $t('system.client.ipWhitelistLabel') }}
            </span>
          </template>
          <el-input
            v-model="form.ipWhitelist"
            type="textarea"
            :rows="4"
            placeholder="e.g.: 127.0.0.1&#10;192.168.*.*&#10;10.0.0.0/24"
          />
        </el-form-item>
        <el-form-item prop="activeTimeout" label-width="auto">
          <template #label>
            <span>
              <el-tooltip :content="$t('system.client.activeTimeoutHint')" placement="top">
                <el-icon><question-filled /></el-icon>
              </el-tooltip>
              {{ $t('system.client.activeTimeout') }}
            </span>
          </template>
          <el-input v-model="form.activeTimeout" :placeholder="$t('system.client.activeTimeoutPlaceholder')" />
        </el-form-item>
        <el-form-item prop="timeout" label-width="auto">
          <template #label>
            <span>
              <el-tooltip :content="$t('system.client.fixedTimeoutHint')" placement="top">
                <el-icon><question-filled /></el-icon>
              </el-tooltip>
              {{ $t('system.client.fixedTimeout') }}
            </span>
          </template>
          <el-input v-model="form.timeout" :placeholder="$t('system.client.fixedTimeoutPlaceholder')" />
        </el-form-item>
        <el-form-item :label="$t('action.status')">
          <el-radio-group v-model="form.status">
            <el-radio v-for="dict in sys_normal_disable" :key="dict.value" :value="dict.value">
              {{ dict.label }}
            </el-radio>
          </el-radio-group>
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

<script setup name="Client" lang="ts">
import { listClient, getClient, delClient, addClient, updateClient, changeStatus } from '@/api/system/client';
import { ClientVO, ClientQuery, ClientForm } from '@/api/system/client/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import modal from '@/plugins/modal';
import { useDict } from '@/utils/dict';
import { download as requestDownload } from '@/utils/request';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const { sys_normal_disable } = toRefs<any>(useDict('sys_normal_disable'));
const { sys_grant_type } = toRefs<any>(useDict('sys_grant_type'));
const { sys_device_type } = toRefs<any>(useDict('sys_device_type'));

const clientList = ref<ClientVO[]>([]);
const { loading, withLoading } = useLoading(true);
const { loading: buttonLoading, withLoading: withButtonLoading } = useLoading();
const { showSearch } = useSearchToggle();
const { ids, single, multiple, handleSelectionChange } = useTableSelection<ClientVO>(item => item.id);
const total = ref(0);

const queryFormRef = ref<ElFormInstance>();
const clientFormRef = ref<ElFormInstance>();

const initFormData: ClientForm = {
  id: undefined,
  clientId: undefined,
  clientKey: undefined,
  clientSecret: undefined,
  grantTypeList: undefined,
  deviceType: undefined,
  accessPath: undefined,
  accessPathList: undefined,
  ipWhitelist: undefined,
  ipWhitelistList: undefined,
  activeTimeout: undefined,
  timeout: undefined,
  status: '0'
};
const data = reactive<PageData<ClientForm, ClientQuery>>({
  form: { ...initFormData },
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    clientId: undefined,
    clientKey: undefined,
    clientSecret: undefined,
    grantType: undefined,
    deviceType: undefined,
    accessPath: undefined,
    ipWhitelist: undefined,
    activeTimeout: undefined,
    timeout: undefined,
    status: undefined
  },
  rules: {
    id: [{ required: true, message: t('system.client.idRequired'), trigger: 'blur' }],
    clientId: [{ required: true, message: t('system.client.clientIdRequired'), trigger: 'blur' }],
    clientKey: [{ required: true, message: t('system.client.clientKeyRequired'), trigger: 'blur' }],
    clientSecret: [{ required: true, message: t('system.client.clientSecretRequired'), trigger: 'blur' }],
    grantTypeList: [{ required: true, message: t('system.client.grantTypeRequired'), trigger: 'change' }],
    deviceType: [{ required: true, message: t('system.client.deviceTypeRequired'), trigger: 'change' }]
  }
});

const { queryParams, form, rules } = toRefs(data);
const { dialog, resetForm, openDialog, showDialog, closeDialog } = useFormDialog({
  form,
  formRef: clientFormRef,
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

const getRuleList = (ruleList?: string[], ruleValue?: string) => {
  if (Array.isArray(ruleList) && ruleList.length) {
    return ruleList;
  }
  if (!ruleValue) {
    return [];
  }
  return ruleValue
    .split(/[\n,;]+/)
    .map(item => item.trim())
    .filter(Boolean);
};

/** Query client list */
const getList = async () => {
  await withLoading(async () => {
    const res = await listClient(queryParams.value);
    clientList.value = res.data?.rows;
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
  openDialog(t('system.client.addClient'));
};

/** Edit button action */
const handleUpdate = async (row?: Partial<ClientVO>) => {
  resetForm();
  const clientId = row?.id || ids.value[0];
  const res = await getClient(clientId);
  Object.assign(form.value, res.data);
  showDialog(t('system.client.editClient'));
};

/** Submit button */
const submitForm = () => {
  clientFormRef.value?.validate(async (valid: boolean) => {
    if (valid) {
      await withButtonLoading(async () => {
        if (form.value.id) {
          await updateClient(form.value);
        } else {
          await addClient(form.value);
        }
      });
      modal.msgSuccess(t('action.editSuccess'));
      closeDialog();
      await getList();
    }
  });
};

/** Delete button action */
const handleDelete = async (row?: Partial<ClientVO>) => {
  const clientIds = row?.id || ids.value;
  await modal.confirm(t('system.client.deleteConfirm', { id: clientIds }));
  await delClient(clientIds);
  modal.msgSuccess(t('action.deleteSuccess'));
  await getList();
};

/** Export button action */
const handleExport = () => {
  requestDownload(
    'system/client/export',
    {
      ...queryParams.value
    },
    `client_${new Date().getTime()}.xlsx`
  );
};

/** Change status */
const handleStatusChange = async (row: Partial<ClientVO>) => {
  const text = row.status === '0' ? t('system.user.enableWord') : t('system.user.disableWord');
  try {
    await modal.confirm(t('system.client.statusChangeConfirm', { action: text }));
    await changeStatus(row.clientId, row.status);
    modal.msgSuccess(t('action.operationSuccess'));
  } catch (err) {
    row.status = row.status === '0' ? '1' : '0';
  }
};

onMounted(() => {
  getList();
});
</script>

<style lang="scss" scoped>
.system-client-page {
  :deep(.grant-type-tag) {
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    row-gap: 4px;
  }

  :deep(.grant-type-tag .el-tag) {
    margin-left: 0 !important;
    margin-right: 0 !important;
  }

  .rule-tag-list {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px;
  }

  .rule-empty {
    color: var(--el-text-color-secondary);
  }
}
</style>
