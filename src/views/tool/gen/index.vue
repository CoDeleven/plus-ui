<template>
  <div class="p-2 app-container tool-gen-page">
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
          <el-form-item :label="$t('tool.gen.dataSource')" prop="dataName">
            <el-select v-model="queryParams.dataName" filterable clearable :placeholder="$t('tool.gen.dataSourcePlaceholder')">
              <el-option key="" :label="$t('tool.gen.all')" value="" />
              <el-option v-for="item in dataNameList" :key="item" :label="item" :value="item"></el-option>
            </el-select>
          </el-form-item>
          <el-form-item :label="$t('tool.gen.tableName')" prop="tableName">
            <el-input v-model="queryParams.tableName" :placeholder="$t('tool.gen.tableNamePlaceholder')" clearable @keyup.enter="handleQuery" />
          </el-form-item>
          <el-form-item :label="$t('tool.gen.tableComment')" prop="tableComment">
            <el-input
              v-model="queryParams.tableComment"
              :placeholder="$t('tool.gen.tableCommentPlaceholder')"
              clearable
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item :label="$t('action.createTime')" style="width: 308px">
            <el-date-picker
              v-model="dateRange"
              value-format="YYYY-MM-DD"
              type="daterange"
              range-separator="-"
              :start-placeholder="$t('action.startDate')"
              :end-placeholder="$t('action.endDate')"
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
            <span class="panel-kicker">Code Generator</span>
            <h3>{{ $t('tool.gen.tableList') }}</h3>
            <p>{{ $t('tool.gen.tableListDesc', { total }) }}</p>
          </div>
          <div class="toolbar-actions">
            <el-button v-hasPermi="['tool:gen:code']" type="primary" plain icon="Download" @click="handleGenTable()">
              {{ $t('tool.gen.generate') }}
            </el-button>
            <el-button v-hasPermi="['tool:gen:import']" type="info" plain icon="Upload" @click="openImportTable">
              {{ $t('tool.gen.import') }}
            </el-button>
            <el-button
              v-hasPermi="['tool:gen:edit']"
              type="success"
              plain
              icon="Edit"
              :disabled="single"
              @click="handleEditTable()"
            >
              {{ $t('tool.gen.edit') }}
            </el-button>
            <el-button
              v-hasPermi="['tool:gen:remove']"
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
        :data="tableList"
        @selection-change="handleTableSelectionChange"
      >
        <el-table-column type="selection" align="center" width="55"></el-table-column>
        <el-table-column label="#" type="index" width="50" align="center">
          <template #default="scope">
            <span>{{ (queryParams.pageNum - 1) * queryParams.pageSize + scope.$index + 1 }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="$t('tool.gen.dataSource')" align="center" prop="dataName" :show-overflow-tooltip="true" />
        <el-table-column :label="$t('tool.gen.tableName')" align="center" prop="tableName" :show-overflow-tooltip="true" />
        <el-table-column :label="$t('tool.gen.tableComment')" align="center" prop="tableComment" :show-overflow-tooltip="true" />
        <el-table-column :label="$t('tool.gen.entity')" align="center" prop="className" :show-overflow-tooltip="true" />
        <el-table-column :label="$t('action.createTime')" align="center" prop="createTime" width="160" />
        <el-table-column :label="$t('action.updateTime')" align="center" prop="updateTime" width="160" />
        <el-table-column :label="$t('action.operation')" align="center" width="330" class-name="small-padding fixed-width">
          <template #default="scope">
            <el-tooltip :content="$t('tool.gen.preview')" placement="top">
              <el-button
                v-hasPermi="['tool:gen:preview']"
                link
                type="primary"
                icon="View"
                @click="handlePreview(scope.row)"
              ></el-button>
            </el-tooltip>
            <el-tooltip :content="$t('tool.gen.edit')" placement="top">
              <el-button
                v-hasPermi="['tool:gen:edit']"
                link
                type="primary"
                icon="Edit"
                @click="handleEditTable(scope.row)"
              ></el-button>
            </el-tooltip>
            <el-tooltip :content="$t('action.delete')" placement="top">
              <el-button
                v-hasPermi="['tool:gen:remove']"
                link
                type="primary"
                icon="Delete"
                @click="handleDelete(scope.row)"
              ></el-button>
            </el-tooltip>
            <el-tooltip :content="$t('tool.gen.sync')" placement="top">
              <el-button
                v-hasPermi="['tool:gen:edit']"
                link
                type="primary"
                icon="Refresh"
                @click="handleSynchDb(scope.row)"
              ></el-button>
            </el-tooltip>
            <el-tooltip :content="$t('tool.gen.generateCode')" placement="top">
              <el-button
                v-hasPermi="['tool:gen:code']"
                link
                type="primary"
                icon="Download"
                @click="handleGenTable(scope.row)"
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

    <!-- Preview panel -->
    <el-dialog v-model="dialog.visible" :title="dialog.title" width="80%" top="5vh" append-to-body class="scrollbar">
      <el-tabs v-model="preview.activeName">
        <el-tab-pane
          v-for="(value, key) in preview.data"
          :key="value"
          :label="key.substring(key.lastIndexOf('/') + 1, key.indexOf('.ftl'))"
          :name="key.substring(key.lastIndexOf('/') + 1, key.indexOf('.ftl'))"
        >
          <el-link
            v-copyText="value"
            v-copyText:callback="copyTextSuccess"
            underline="never"
            icon="DocumentCopy"
            style="float: right"
          >
            &nbsp;{{ $t('tool.gen.copy') }}
          </el-link>
          <highlightjs :code="value" />
        </el-tab-pane>
      </el-tabs>
    </el-dialog>
    <import-table ref="importRef" @ok="handleQuery" />
  </div>
</template>

<script setup name="Gen" lang="ts">
import { useRoute } from 'vue-router';
import { delTable, getDataNames, listTable, previewTable, synchDb } from '@/api/tool/gen';
import { TableQuery, TableVO } from '@/api/tool/gen/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useDialogState } from '@/hooks/dialog/useDialogState';
import { useDateRangeQuery } from '@/hooks/form/useDateRangeQuery';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import download from '@/plugins/download';
import modal from '@/plugins/modal';
import router from '@/router';
import { useI18n } from 'vue-i18n';
import ImportTable from './importTable.vue';

const { t } = useI18n();
const route = useRoute();

const tableList = ref<TableVO[]>([]);
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const total = ref(0);
const { dateRange, applyDateRange, resetDateRange } = useDateRangeQuery();
const uniqueId = ref('');
const dataNameList = ref<Array<string>>([]);

const queryFormRef = ref<ElFormInstance>();
const importRef = ref<InstanceType<typeof ImportTable>>();
const selectedRows = ref<TableVO[]>([]);

const queryParams = ref<TableQuery>({
  pageNum: 1,
  pageSize: 10,
  tableName: '',
  tableComment: '',
  dataName: ''
});

const preview = ref<{
  data: Record<string, string>;
  activeName: string;
}>({
  data: {},
  activeName: 'domain.java'
});
const {
  ids,
  single,
  multiple,
  handleSelectionChange: updateSelection
} = useTableSelection<TableVO>(item => item.tableId);
const { dialog, openDialog: openPreviewDialog } = useDialogState(t('tool.gen.codePreview'));

const handleTableSelectionChange = (selection: TableVO[]) => {
  selectedRows.value = selection;
  updateSelection(selection);
};

/** Query the list of multi-data-source names */
const getDataNameList = async () => {
  const res = await getDataNames();
  dataNameList.value = res.data;
};

/** Query the table list */
const getList = async () => {
  await withLoading(async () => {
    const res = await listTable(applyDateRange(queryParams.value));
    tableList.value = res.data?.rows;
    total.value = res.data?.total;
  });
};
/** Search button action */
const handleQuery = () => {
  queryParams.value.pageNum = 1;
  getList();
};
/** Generate code action */
const handleGenTable = async (row?: Partial<TableVO>) => {
  const currentRows = row ? [row] : selectedRows.value;
  if (!currentRows.length) {
    modal.msgError(t('tool.gen.pleaseSelectDataToGenerate'));
    return;
  }

  const zipIds = currentRows.map(item => item.tableId).join(',');
  download.zip('/tool/gen/batchGenCode?tableIdStr=' + zipIds, 'ruoyi.zip');
};
/** Sync database action */
const handleSynchDb = async (row: Partial<TableVO>) => {
  const tableId = row.tableId;
  await modal.confirm(t('tool.gen.syncConfirm', { name: row.tableName }));
  await synchDb(tableId);
  modal.msgSuccess(t('tool.gen.syncSuccess'));
};
/** Open the import-table dialog */
const openImportTable = () => {
  importRef.value?.show(queryParams.value.dataName);
};
const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  pageNumKey: 'pageNum',
  resetExtras: () => {
    resetDateRange();
  },
  afterReset: () => {
    handleQuery();
  }
});
/** Preview button */
const handlePreview = async (row: Partial<TableVO>) => {
  const res = await previewTable(row.tableId);
  preview.value.data = res.data;
  openPreviewDialog();
  preview.value.activeName = 'domain.java';
};
/** Copy code success */
const copyTextSuccess = () => {
  modal.msgSuccess(t('tool.gen.copySuccess'));
};
/** Edit button action */
const handleEditTable = (row?: Partial<TableVO>) => {
  const tableId = row?.tableId || ids.value[0];
  router.push({
    path: '/tool/gen-edit/index/' + tableId,
    query: { pageNum: queryParams.value.pageNum }
  });
};
/** Delete button action */
const handleDelete = async (row?: Partial<TableVO>) => {
  const tableIds = row?.tableId || ids.value;
  await modal.confirm(t('tool.gen.deleteConfirm', { id: tableIds }));
  await delTable(tableIds);
  await getList();
  modal.msgSuccess(t('action.deleteSuccess'));
};

onMounted(() => {
  const time = route.query.t;
  if (time != null && time != uniqueId.value) {
    uniqueId.value = time as string;
    queryParams.value.pageNum = Number(route.query.pageNum);
    resetDateRange();
    queryFormRef.value?.resetFields();
  }
  getList();
  getDataNameList();
});
</script>

<style lang="scss" scoped>
@use '@/assets/styles/components/page-shell' as pageShell;

@include pageShell.table-crud-page;

.el-tab-pane {
  background-color: #282c34;
  .el-link {
    color: #fff;
  }
}
</style>
