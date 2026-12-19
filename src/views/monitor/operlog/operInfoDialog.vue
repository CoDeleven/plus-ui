<template>
  <el-dialog
    v-model="open"
    :title="$t('monitor.operlog.operationLogDetail')"
    width="700px"
    append-to-body
    close-on-click-modal
    @closed="info = null"
  >
    <el-descriptions v-if="info" :column="1" border>
      <el-descriptions-item :label="$t('monitor.operlog.operationStatus')">
        <template #default>
          <el-tag v-if="info.status === 0" type="success">{{ $t('monitor.operlog.normal') }}</el-tag>
          <el-tag v-else-if="info.status === 1" type="danger">{{ $t('monitor.operlog.failed') }}</el-tag>
        </template>
      </el-descriptions-item>
      <el-descriptions-item :label="$t('monitor.operlog.loginInfo')">
        <template #default>
          {{ info.operName }} / {{ info.deptName }} / {{ info.clientKey || '-' }} /
          {{ deviceTypeFormat(info.deviceType) || '-' }} / {{ info.browser || '-' }} / {{ info.os || '-' }} /
          {{ info.operIp }} / {{ info.operLocation }}
        </template>
      </el-descriptions-item>
      <el-descriptions-item :label="$t('monitor.operlog.requestInfo')">
        <template #default>{{ info.requestMethod }} {{ info.operUrl }}</template>
      </el-descriptions-item>
      <el-descriptions-item :label="$t('monitor.operlog.operationModule')">
        <template #default>{{ info.title }} / {{ typeFormat(info) }}</template>
      </el-descriptions-item>
      <el-descriptions-item :label="$t('monitor.operlog.operationMethod')">
        <template #default>
          {{ info.method }}
        </template>
      </el-descriptions-item>
      <el-descriptions-item :label="$t('monitor.operlog.requestParams')">
        <template #default>
          <div class="max-h-300px overflow-y-auto">
            <VueJsonPretty :data="formatToJsonObject(info.operParam)" />
          </div>
        </template>
      </el-descriptions-item>
      <el-descriptions-item :label="$t('monitor.operlog.responseParams')">
        <template #default>
          <div class="max-h-300px overflow-y-auto">
            <VueJsonPretty :data="formatToJsonObject(info.jsonResult)" />
          </div>
        </template>
      </el-descriptions-item>
      <el-descriptions-item :label="$t('monitor.operlog.costTime')">
        <template #default>
          <span>{{ info.costTime }}ms</span>
        </template>
      </el-descriptions-item>
      <el-descriptions-item :label="$t('monitor.operlog.operationDate')">
        <template #default>{{ parseTime(info.operTime) }}</template>
      </el-descriptions-item>
      <el-descriptions-item v-if="info.status === 1" :label="$t('monitor.operlog.exceptionInfo')">
        <template #default>
          <span class="text-danger">{{ info.errorMsg }}</span>
        </template>
      </el-descriptions-item>
    </el-descriptions>
  </el-dialog>
</template>

<script setup lang="ts">
import VueJsonPretty from 'vue-json-pretty';
import type { OperLogForm } from '@/api/monitor/operlog/types';
import 'vue-json-pretty/lib/styles.css';
import { useDict } from '@/utils/dict';
import { parseTime, selectDictLabel } from '@/utils/ruoyi';

const open = ref(false);
const info = ref<OperLogForm | null>(null);
function openDialog(row: OperLogForm) {
  info.value = row;
  open.value = true;
}

function closeDialog() {
  open.value = false;
}

defineExpose({
  openDialog,
  closeDialog
});

/**
 * Convert JSON string to an object
 * @param data raw data
 */
function formatToJsonObject(data: string) {
  try {
    return JSON.parse(data);
  } catch (error) {
    return data;
  }
}

/**
 * Dictionary info
 */
const { sys_oper_type, sys_device_type } = toRefs<any>(useDict('sys_oper_type', 'sys_device_type'));
const typeFormat = (row: OperLogForm) => {
  return selectDictLabel(sys_oper_type.value, row.businessType);
};
const deviceTypeFormat = (deviceType: string) => {
  return selectDictLabel(sys_device_type.value, deviceType);
};
</script>

<style lang="scss" scoped>
/**
Fixed label width
*/
:deep(.el-descriptions__label) {
  min-width: 100px;
}
/**
Wrap text when it overflows
*/
:deep(.el-descriptions__content) {
  max-width: 300px;
}
</style>
