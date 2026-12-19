<template>
  <el-dialog v-model="visible" :title="$t('tool.gen.importTable')" width="1100px" top="5vh" append-to-body>
    <el-form ref="queryFormRef" :model="queryParams" :inline="true">
      <el-form-item :label="$t('tool.gen.dataSource')" prop="dataName">
        <el-select v-model="queryParams.dataName" filterable :placeholder="$t('tool.gen.dataSourcePlaceholder')">
          <el-option v-for="item in dataNameList" :key="item" :label="item" :value="item"></el-option>
        </el-select>
      </el-form-item>
      <el-form-item :label="$t('tool.gen.tableName')" prop="tableName">
        <el-input v-model="queryParams.tableName" :placeholder="$t('tool.gen.tableNamePlaceholder')" clearable @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item :label="$t('tool.gen.tableComment')" prop="tableComment">
        <el-input v-model="queryParams.tableComment" :placeholder="$t('tool.gen.tableCommentPlaceholder')" clearable @keyup.enter="handleQuery" />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="Search" @click="handleQuery">{{ $t('action.query') }}</el-button>
        <el-button icon="Refresh" @click="resetQuery">{{ $t('action.reset') }}</el-button>
      </el-form-item>
    </el-form>
    <el-row>
      <el-table
        ref="tableRef"
        border
        :data="dbTableList"
        height="260px"
        @row-click="clickRow"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="55"></el-table-column>
        <el-table-column prop="tableName" :label="$t('tool.gen.tableName')" :show-overflow-tooltip="true"></el-table-column>
        <el-table-column prop="tableComment" :label="$t('tool.gen.tableComment')" :show-overflow-tooltip="true"></el-table-column>
        <el-table-column prop="createTime" :label="$t('action.createTime')"></el-table-column>
        <el-table-column prop="updateTime" :label="$t('action.updateTime')"></el-table-column>
      </el-table>
      <pagination
        v-show="total > 0"
        v-model:page="queryParams.pageNum"
        v-model:limit="queryParams.pageSize"
        :total="total"
        @pagination="getList"
      />
    </el-row>
    <template #footer>
      <div class="dialog-footer">
        <el-button type="primary" @click="handleImportTable">{{ $t('action.confirm') }}</el-button>
        <el-button @click="visible = false">{{ $t('action.cancel') }}</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { listDbTable, importTable, getDataNames } from '@/api/tool/gen';
import { DbTableQuery, DbTableVO } from '@/api/tool/gen/types';
import modal from '@/plugins/modal';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const total = ref(0);
const visible = ref(false);
const tables = ref<Array<string>>([]);
const dbTableList = ref<Array<DbTableVO>>([]);

const tableRef = ref<ElTableInstance>();
const queryFormRef = ref<ElFormInstance>();

const queryParams = reactive<DbTableQuery>({
  pageNum: 1,
  pageSize: 10,
  dataName: '',
  tableName: '',
  tableComment: ''
});
const dataNameList = ref<Array<string>>([]);

const emit = defineEmits(['ok']);

/** Query parameter list */
const show = (dataName: string) => {
  getDataNames().then(res => {
    if (res.code == 200) {
      dataNameList.value = res.data;
      if (dataName) {
        queryParams.dataName = dataName;
      } else {
        queryParams.dataName = dataNameList.value[0];
      }
      getList();
      visible.value = true;
    }
  });
};
/** Click a row to select it */
const clickRow = (row: DbTableVO) => {
  // ele bug
  tableRef.value?.toggleRowSelection(row, false);
};
/** Checkbox selection change handler */
const handleSelectionChange = (selection: DbTableVO[]) => {
  tables.value = selection.map(item => item.tableName);
};
/** Query table data */
const getList = async () => {
  const res = await listDbTable(queryParams);
  dbTableList.value = res.data?.rows;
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
  handleQuery();
};
/** Import button action */
const handleImportTable = async () => {
  const tableNames = tables.value.join(',');
  if (tableNames == '') {
    modal.msgError(t('tool.gen.pleaseSelectTableToImport'));
    return;
  }
  const res = await importTable({
    tables: tableNames,
    dataName: queryParams.dataName
  });
  modal.msgSuccess(res.msg ?? '');
  if (res.code === 200) {
    visible.value = false;
    emit('ok');
  }
};

defineExpose({
  show
});
</script>
