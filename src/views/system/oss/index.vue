<template>
  <div class="p-2 app-container system-oss-page">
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
          <el-form-item :label="$t('system.oss.fileName')" prop="fileName">
            <el-input v-model="queryParams.fileName" :placeholder="$t('system.oss.fileNamePlaceholder')" clearable @keyup.enter="handleQuery" />
          </el-form-item>
          <el-form-item :label="$t('system.oss.originalName')" prop="originalName">
            <el-input
              v-model="queryParams.originalName"
              :placeholder="$t('system.oss.originalNamePlaceholder')"
              clearable
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item :label="$t('system.oss.fileSuffix')" prop="fileSuffix">
            <el-input
              v-model="queryParams.fileSuffix"
              :placeholder="$t('system.oss.fileSuffixPlaceholder')"
              clearable
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item :label="$t('action.createTime')" style="width: 308px">
            <el-date-picker
              v-model="dateRangeCreateTime"
              value-format="YYYY-MM-DD HH:mm:ss"
              type="daterange"
              range-separator="-"
              :start-placeholder="$t('action.startDate')"
              :end-placeholder="$t('action.endDate')"
              :default-time="[new Date(2000, 1, 1, 0, 0, 0), new Date(2000, 1, 1, 23, 59, 59)]"
            ></el-date-picker>
          </el-form-item>
          <el-form-item :label="$t('system.oss.provider')" prop="service">
            <el-input v-model="queryParams.service" :placeholder="$t('system.oss.providerPlaceholder')" clearable @keyup.enter="handleQuery" />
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
            <span class="panel-kicker">Object Storage</span>
            <h3>{{ $t('system.oss.fileList') }}</h3>
            <p>{{ $t('system.oss.fileListDesc', { total }) }}</p>
          </div>
          <div class="toolbar-actions">
            <el-button v-hasPermi="['system:oss:upload']" type="primary" plain icon="Upload" @click="handleFile">
              {{ $t('system.oss.uploadFile') }}
            </el-button>
            <el-button v-hasPermi="['system:oss:upload']" type="primary" plain icon="Upload" @click="handleImage">
              {{ $t('system.oss.uploadImage') }}
            </el-button>
            <el-button
              v-hasPermi="['system:oss:remove']"
              type="danger"
              plain
              icon="Delete"
              :disabled="multiple"
              @click="handleDelete()"
            >
              {{ $t('action.delete') }}
            </el-button>
            <el-button
              v-hasPermi="['system:oss:edit']"
              :type="previewListResource ? 'danger' : 'warning'"
              plain
              @click="handlePreviewListResource(!previewListResource)"
            >
              {{ $t('system.oss.previewToggle') }} : {{ previewListResource ? $t('system.oss.disabled2') : $t('system.oss.enabled') }}
            </el-button>
            <el-button
              v-hasPermi="['system:ossConfig:list']"
              type="info"
              plain
              icon="Operation"
              @click="handleOssConfig"
            >
              {{ $t('system.oss.configManagement') }}
            </el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
          </div>
        </div>
      </template>

      <el-table
        v-if="showTable"
        v-loading="loading"
        :data="ossList"
        class="data-table"
        border
        :header-cell-class-name="handleHeaderClass"
        @selection-change="handleSelectionChange"
        @header-click="handleHeaderCLick"
      >
        <el-table-column type="selection" width="55" align="center" />
        <el-table-column v-if="false" :label="$t('system.oss.ossPrimaryKey')" align="center" prop="ossId" />
        <el-table-column :label="$t('system.oss.fileName')" align="center" prop="fileName" />
        <el-table-column :label="$t('system.oss.originalName')" align="center" prop="originalName" />
        <el-table-column :label="$t('system.oss.fileSuffix')" align="center" prop="fileSuffix" />
        <el-table-column :label="$t('system.oss.filePreview')" align="center" prop="url">
          <template #default="scope">
            <ImagePreview
              v-if="previewListResource && checkFileSuffix(scope.row.fileSuffix)"
              :width="100"
              :height="100"
              :src="scope.row.url"
              :preview-src-list="[scope.row.url]"
            />
            <span v-if="!checkFileSuffix(scope.row.fileSuffix) || !previewListResource" v-text="scope.row.url" />
          </template>
        </el-table-column>
        <el-table-column :label="$t('action.createTime')" align="center" prop="createTime" width="180" sortable="custom">
          <template #default="scope">
            <span>{{ parseTime(scope.row.createTime, '{y}-{m}-{d}') }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="$t('system.oss.uploader')" align="center" prop="createByName" />
        <el-table-column :label="$t('system.oss.provider')" align="center" prop="service" sortable="custom" />
        <el-table-column :label="$t('action.operation')" align="center" class-name="small-padding fixed-width">
          <template #default="scope">
            <el-tooltip :content="$t('system.oss.download')" placement="top">
              <el-button
                v-hasPermi="['system:oss:download']"
                link
                type="primary"
                icon="Download"
                @click="handleDownload(scope.row)"
              ></el-button>
            </el-tooltip>
            <el-tooltip :content="$t('action.delete')" placement="top">
              <el-button
                v-hasPermi="['system:oss:remove']"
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
    <!-- Add/edit OSS object dialog -->
    <el-dialog v-model="dialog.visible" :title="dialog.title" width="500px" append-to-body>
      <el-form ref="ossFormRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item :label="$t('system.oss.fileNameLabel')">
          <fileUpload v-if="type === 0" v-model="form.file" />
          <imageUpload v-if="type === 1" v-model="form.file" />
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

<script setup name="Oss" lang="ts">
import { useRouter } from 'vue-router';
import { getConfigKey, updateConfigByKey } from '@/api/system/config';
import { listOss, delOss } from '@/api/system/oss';
import { OssForm, OssQuery, OssVO } from '@/api/system/oss/types';
import ImagePreview from '@/components/ImagePreview/index.vue';
import { useLoading } from '@/hooks/async/useLoading';
import { useFormDialog } from '@/hooks/dialog/useFormDialog';
import { useDateRangeQuery } from '@/hooks/form/useDateRangeQuery';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import download from '@/plugins/download';
import modal from '@/plugins/modal';
import { parseTime } from '@/utils/ruoyi';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const router = useRouter();

const ossList = ref<OssVO[]>([]);
const showTable = ref(true);
const buttonLoading = ref(false);
const { loading, setLoading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const total = ref(0);
const type = ref(0);
const previewListResource = ref(true);
const {
  dateRange: dateRangeCreateTime,
  applyDateRange: applyCreateTimeDateRange,
  resetDateRange: resetCreateTimeDateRange
} = useDateRangeQuery('CreateTime');

// default sort
const defaultSort = ref({ prop: 'createTime', order: 'ascending' });

const ossFormRef = ref<ElFormInstance>();
const queryFormRef = ref<ElFormInstance>();

const initFormData = {
  file: undefined
};
const data = reactive<PageData<OssForm, OssQuery>>({
  form: { ...initFormData },
  // query parameters
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    fileName: '',
    originalName: '',
    fileSuffix: '',
    createTime: '',
    service: '',
    orderByColumn: defaultSort.value.prop,
    isAsc: defaultSort.value.order
  },
  rules: {
    file: [{ required: true, message: t('system.oss.fileRequired'), trigger: 'blur' }]
  }
});

const { queryParams, form, rules } = toRefs(data);
const { ids, single, multiple, handleSelectionChange } = useTableSelection<OssVO>(item => item.ossId);
const {
  dialog,
  resetForm: reset,
  openDialog,
  closeDialog
} = useFormDialog({
  form,
  formRef: ossFormRef,
  initialFormData: initFormData
});

/** Query OSS object list */
const getList = async () => {
  await withLoading(async () => {
    const res = await getConfigKey('sys.oss.previewListResource');
    previewListResource.value = res?.data === undefined ? true : res.data === 'true';
    const response = await listOss(applyCreateTimeDateRange(queryParams.value));
    ossList.value = response.data?.rows;
    total.value = response.data?.total;
    showTable.value = true;
  });
};
function checkFileSuffix(fileSuffix: string | string[]) {
  const arr = ['.png', '.jpg', '.jpeg'];
  const suffixArray = Array.isArray(fileSuffix) ? fileSuffix : [fileSuffix];
  return suffixArray.some(suffix => arr.includes(suffix.toLowerCase()));
}
/** Cancel button */
function cancel() {
  reset();
  closeDialog();
}
/** Search button action */
function handleQuery() {
  queryParams.value.pageNum = 1;
  getList();
}
const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  resetExtras: () => {
    showTable.value = false;
    resetCreateTimeDateRange();
    queryParams.value.orderByColumn = defaultSort.value.prop;
    queryParams.value.isAsc = defaultSort.value.order;
  },
  afterReset: () => {
    handleQuery();
  }
});
/** Set the column's sort state to our custom sort */
const handleHeaderClass = ({ column }: any): any => {
  column.order = column.multiOrder;
};
/** Sort when the header is clicked */
const handleHeaderCLick = (column: any) => {
  if (column.sortable !== 'custom') {
    return;
  }
  switch (column.multiOrder) {
    case 'descending':
      column.multiOrder = 'ascending';
      break;
    case 'ascending':
      column.multiOrder = '';
      break;
    default:
      column.multiOrder = 'descending';
      break;
  }
  handleOrderChange(column.property, column.multiOrder);
};
const handleOrderChange = (prop: string, order: string) => {
  const orderByArr = queryParams.value.orderByColumn ? queryParams.value.orderByColumn.split(',') : [];
  const isAscArr = queryParams.value.isAsc ? queryParams.value.isAsc.split(',') : [];
  const propIndex = orderByArr.indexOf(prop);
  if (propIndex !== -1) {
    if (order) {
      // already in the sort list, just update it
      isAscArr[propIndex] = order;
    } else {
      // if order is null, remove the sort field and property
      isAscArr.splice(propIndex, 1); // remove the sort direction
      orderByArr.splice(propIndex, 1); // remove the property
    }
  } else {
    // not in the sort list, add it
    orderByArr.push(prop);
    isAscArr.push(order);
  }
  // merge the sort
  queryParams.value.orderByColumn = orderByArr.join(',');
  queryParams.value.isAsc = isAscArr.join(',');
  getList();
};
/** Go to OSS config */
const handleOssConfig = () => {
  router.push('/system/oss-config/index');
};
/** File button action */
const handleFile = () => {
  type.value = 0;
  openDialog(t('system.oss.uploadFile'));
};
/** Image button action */
const handleImage = () => {
  type.value = 1;
  openDialog(t('system.oss.uploadImage'));
};
/** Submit button */
const submitForm = () => {
  closeDialog();
  getList();
};
/** Download button action */
const handleDownload = (row: Partial<OssVO>) => {
  download.oss(row.ossId);
};
/** Preview toggle button */
const handlePreviewListResource = async (preview: boolean) => {
  try {
    await updateConfigByKey('sys.oss.previewListResource', preview);
    await getList();
    modal.msgSuccess(t('action.operationSuccess'));
  } catch {
    return;
  }
};
/** Delete button action */
const handleDelete = async (row?: Partial<OssVO>) => {
  const ossIds = row?.ossId || ids.value;
  await modal.confirm(t('system.oss.deleteOssConfirm', { id: ossIds }));
  setLoading(true);
  await delOss(ossIds).finally(() => setLoading(false));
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
