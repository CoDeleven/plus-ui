<template>
  <div class="p-2 app-container system-oss-config-page">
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
          <el-form-item :label="$t('system.oss.configKey')" prop="configKey">
            <el-input v-model="queryParams.configKey" :placeholder="$t('system.oss.configKey')" clearable @keyup.enter="handleQuery" />
          </el-form-item>
          <el-form-item :label="$t('system.oss.bucketName')" prop="bucketName">
            <el-input
              v-model="queryParams.bucketName"
              :placeholder="$t('system.oss.bucketNamePlaceholder')"
              clearable
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item :label="$t('system.oss.isDefault')" prop="status">
            <el-select v-model="queryParams.status" :placeholder="$t('system.oss.pleaseSelectStatus')" clearable>
              <el-option v-for="dict in sys_yes_no" :key="dict.value" :label="dict.label" :value="dict.value" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" icon="search" @click="handleQuery">{{ $t('action.query') }}</el-button>
            <el-button icon="Refresh" @click="resetQuery">{{ $t('action.reset') }}</el-button>
          </el-form-item>
        </el-form>
      </el-card>
    </div>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <span class="panel-kicker">Storage Config</span>
            <h3>{{ $t('system.oss.ossConfig') }}</h3>
            <p>{{ $t('system.oss.ossConfigListDesc', { total }) }}</p>
          </div>
          <div class="toolbar-actions">
            <el-button v-hasPermi="['system:ossConfig:add']" type="primary" plain icon="Plus" @click="handleAdd">
              {{ $t('action.add') }}
            </el-button>
            <el-button
              v-hasPermi="['system:ossConfig:edit']"
              type="success"
              plain
              icon="Edit"
              :disabled="single"
              @click="handleUpdate()"
            >
              {{ $t('action.edit') }}
            </el-button>
            <el-button
              v-hasPermi="['system:ossConfig:remove']"
              type="danger"
              plain
              icon="Delete"
              :disabled="multiple"
              @click="handleDelete()"
            >
              {{ $t('action.delete') }}
            </el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
          </div>
        </div>
      </template>

      <el-table
        v-loading="loading"
        border
        class="data-table"
        :data="ossConfigList"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="55" align="center" />
        <el-table-column v-if="columns[0].visible" :label="$t('system.oss.primaryKey')" align="center" prop="ossConfigId" />
        <el-table-column v-if="columns[1].visible" :label="$t('system.oss.configKey')" align="center" prop="configKey" />
        <el-table-column v-if="columns[2].visible" :label="$t('system.oss.endpoint')" align="center" prop="endpoint" width="200" />
        <el-table-column v-if="columns[3].visible" :label="$t('system.oss.customDomain')" align="center" prop="domainUrl" width="200" />
        <el-table-column v-if="columns[4].visible" :label="$t('system.oss.bucketName')" align="center" prop="bucketName" />
        <el-table-column v-if="columns[5].visible" :label="$t('system.oss.prefix')" align="center" prop="prefix" />
        <el-table-column v-if="columns[6].visible" :label="$t('system.oss.region')" align="center" prop="region" />
        <el-table-column v-if="columns[7].visible" :label="$t('system.oss.bucketAccessType')" align="center" prop="accessPolicy">
          <template #default="scope">
            <el-tag v-if="scope.row.accessPolicy === '0'" type="warning">private</el-tag>
            <el-tag v-if="scope.row.accessPolicy === '1'" type="success">public</el-tag>
            <el-tag v-if="scope.row.accessPolicy === '2'" type="info">custom</el-tag>
          </template>
        </el-table-column>
        <el-table-column v-if="columns[8].visible" :label="$t('system.oss.isDefault')" align="center" prop="status">
          <template #default="scope">
            <el-switch
              v-model="scope.row.status"
              active-value="Y"
              inactive-value="N"
              @change="handleStatusChange(scope.row)"
            ></el-switch>
          </template>
        </el-table-column>
        <el-table-column :label="$t('action.operation')" fixed="right" align="center" width="150" class-name="small-padding">
          <template #default="scope">
            <el-tooltip :content="$t('action.edit')" placement="top">
              <el-button
                v-hasPermi="['system:ossConfig:edit']"
                link
                type="primary"
                icon="Edit"
                @click="handleUpdate(scope.row)"
              ></el-button>
            </el-tooltip>
            <el-tooltip :content="$t('action.delete')" placement="top">
              <el-button
                v-hasPermi="['system:ossConfig:remove']"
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
    <!-- Add/edit object storage config dialog -->
    <el-dialog v-model="dialog.visible" :title="dialog.title" width="800px" append-to-body>
      <el-form ref="ossConfigFormRef" :model="form" :rules="rules" label-width="120px">
        <el-form-item :label="$t('system.oss.configKey')" prop="configKey">
          <el-input v-model="form.configKey" :placeholder="$t('action.pleaseEnter')" />
        </el-form-item>
        <el-form-item :label="$t('system.oss.endpoint')" prop="endpoint">
          <el-input v-model="form.endpoint" :placeholder="$t('action.pleaseEnter')">
            <template #prefix>
              <span style="color: #999">{{ protocol }}</span>
            </template>
          </el-input>
        </el-form-item>
        <el-form-item :label="$t('system.oss.customDomain')" prop="domainUrl">
          <el-input v-model="form.domainUrl" :placeholder="$t('action.pleaseEnter')">
            <template #prefix>
              <span style="color: #999">{{ protocol }}</span>
            </template>
          </el-input>
        </el-form-item>
        <el-form-item :label="$t('system.oss.accessKey')" prop="accessKey">
          <el-input v-model="form.accessKey" :placeholder="$t('action.pleaseEnter')" />
        </el-form-item>
        <el-form-item :label="$t('system.oss.secretKey')" prop="secretKey">
          <el-input v-model="form.secretKey" :placeholder="$t('system.oss.secretKeyPlaceholder')" show-password />
        </el-form-item>
        <el-form-item :label="$t('system.oss.bucketName')" prop="bucketName">
          <el-input v-model="form.bucketName" :placeholder="$t('system.oss.bucketNamePlaceholder')" />
        </el-form-item>
        <el-form-item :label="$t('system.oss.prefix')" prop="prefix">
          <el-input v-model="form.prefix" :placeholder="$t('action.pleaseEnter')" />
        </el-form-item>
        <el-form-item :label="$t('system.oss.isHttps')">
          <el-radio-group v-model="form.isHttps">
            <el-radio v-for="dict in sys_yes_no" :key="dict.value" :value="dict.value">{{ dict.label }}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="$t('system.oss.bucketAccessType')">
          <el-radio-group v-model="form.accessPolicy">
            <el-radio value="0">private</el-radio>
            <el-radio value="1">public</el-radio>
            <el-radio value="2">custom</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item :label="$t('system.oss.region')" prop="region">
          <el-input v-model="form.region" :placeholder="$t('action.pleaseEnter')" />
        </el-form-item>
        <el-form-item :label="$t('action.remark')" prop="remark">
          <el-input v-model="form.remark" type="textarea" :placeholder="$t('action.pleaseEnter')" />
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

<script setup name="OssConfig" lang="ts">
import {
  listOssConfig,
  getOssConfig,
  delOssConfig,
  addOssConfig,
  updateOssConfig,
  changeOssConfigStatus
} from '@/api/system/ossConfig';
import { OssConfigForm, OssConfigQuery, OssConfigVO } from '@/api/system/ossConfig/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import modal from '@/plugins/modal';
import { useDict } from '@/utils/dict';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const { sys_yes_no } = toRefs<any>(useDict('sys_yes_no'));
const ossConfigList = ref<OssConfigVO[]>([]);
const buttonLoading = ref(false);
const { loading, setLoading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const total = ref(0);

const queryFormRef = ref<ElFormInstance>();
const ossConfigFormRef = ref<ElFormInstance>();

// column show/hide info
const columns = ref<FieldOption[]>([
  { key: 0, label: t('system.oss.primaryKey'), visible: false },
  { key: 1, label: t('system.oss.configKey'), visible: true },
  { key: 2, label: t('system.oss.endpoint'), visible: true },
  { key: 3, label: t('system.oss.customDomain'), visible: true },
  { key: 4, label: t('system.oss.bucketName'), visible: true },
  { key: 5, label: t('system.oss.prefix'), visible: true },
  { key: 6, label: t('system.oss.region'), visible: true },
  { key: 7, label: t('system.oss.bucketAccessType'), visible: true },
  { key: 8, label: t('action.status'), visible: true }
]);

const initFormData: OssConfigForm = {
  ossConfigId: undefined,
  configKey: '',
  accessKey: '',
  secretKey: '',
  bucketName: '',
  prefix: '',
  endpoint: '',
  domainUrl: '',
  isHttps: 'N',
  accessPolicy: '1',
  region: '',
  status: 'N',
  remark: ''
};
const data = reactive<PageData<OssConfigForm, OssConfigQuery>>({
  form: { ...initFormData },
  // query parameters
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    configKey: '',
    bucketName: '',
    status: ''
  },
  rules: {
    configKey: [{ required: true, message: t('system.oss.configKeyRequired'), trigger: 'blur' }],
    accessKey: [
      { required: true, message: t('system.oss.accessKeyRequired'), trigger: 'blur' },
      {
        min: 2,
        max: 200,
        message: t('system.oss.accessKeyLength'),
        trigger: 'blur'
      }
    ],
    secretKey: [
      { required: true, message: t('system.oss.secretKeyRequired'), trigger: 'blur' },
      {
        min: 2,
        max: 100,
        message: t('system.oss.secretKeyLength'),
        trigger: 'blur'
      }
    ],
    bucketName: [
      { required: true, message: t('system.oss.bucketNameRequired'), trigger: 'blur' },
      {
        min: 2,
        max: 100,
        message: t('system.oss.bucketNameLength'),
        trigger: 'blur'
      }
    ],
    endpoint: [
      { required: true, message: t('system.oss.endpointRequired'), trigger: 'blur' },
      {
        min: 2,
        max: 100,
        message: t('system.oss.endpointLength'),
        trigger: 'blur'
      }
    ],
    accessPolicy: [{ required: true, message: t('system.oss.accessPolicyRequired'), trigger: 'blur' }]
  }
});

const { queryParams, form, rules } = toRefs(data);
const protocol = computed(() => (form.value.isHttps === 'Y' ? 'https://' : 'http://'));
const { ids, single, multiple, handleSelectionChange } = useTableSelection<OssConfigVO>(item => item.ossConfigId);
const {
  dialog,
  resetForm: reset,
  openDialog,
  showDialog,
  closeDialog
} = useFormDialog({
  form,
  formRef: ossConfigFormRef,
  initialFormData: initFormData
});

/** Query object storage config list */
const getList = async () => {
  await withLoading(async () => {
    const res = await listOssConfig(queryParams.value);
    ossConfigList.value = res.data?.rows;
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
  openDialog(t('system.oss.addOssConfig'));
};
/** Edit button action */
const handleUpdate = async (row?: Partial<OssConfigVO>) => {
  reset();
  const ossConfigId = row?.ossConfigId || ids.value[0];
  const res = await getOssConfig(ossConfigId);
  Object.assign(form.value, res.data);
  showDialog(t('system.oss.editOssConfig'));
};
/** Submit button */
const submitForm = () => {
  ossConfigFormRef.value?.validate(async (valid: boolean) => {
    if (valid) {
      buttonLoading.value = true;
      if (form.value.ossConfigId) {
        await updateOssConfig(form.value).finally(() => (buttonLoading.value = false));
      } else {
        await addOssConfig(form.value).finally(() => (buttonLoading.value = false));
      }
      modal.msgSuccess(t('system.oss.addSuccess'));
      closeDialog();
      await getList();
    }
  });
};
/** Change status */
const handleStatusChange = async (row: Partial<OssConfigVO>) => {
  const text = row.status === 'Y' ? t('system.user.enableWord') : t('system.user.disableWord');
  try {
    await modal.confirm(t('system.oss.statusChangeConfirm', { action: text, name: row.configKey }));
    await changeOssConfigStatus(row.ossConfigId, row.status, row.configKey);
    await getList();
    modal.msgSuccess(t('action.operationSuccess'));
  } catch {
    row.status = row.status === 'Y' ? 'N' : 'Y';
  }
};
/** Delete button action */
const handleDelete = async (row?: Partial<OssConfigVO>) => {
  const ossConfigIds = row?.ossConfigId || ids.value;
  await modal.confirm(t('system.oss.deleteConfirm', { id: ossConfigIds }));
  setLoading(true);
  await delOssConfig(ossConfigIds).finally(() => setLoading(false));
  await getList();
  modal.msgSuccess(t('action.deleteSuccess'));
};

onMounted(() => {
  getList();
});
</script>

<style lang="scss" scoped>
@use '@/assets/styles/components/page-shell' as pageShell;

@include pageShell.table-crud-page;
</style>
