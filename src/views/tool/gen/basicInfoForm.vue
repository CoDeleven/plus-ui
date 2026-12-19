<template>
  <el-form ref="formRef" :model="infoForm" :rules="rules" label-width="150px">
    <el-row>
      <el-col :span="12">
        <el-form-item :label="$t('tool.gen.tableName')" prop="tableName">
          <el-input v-model="infoForm.tableName" :placeholder="$t('tool.gen.tableNamePlaceholder')" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item :label="$t('tool.gen.tableComment')" prop="tableComment">
          <el-input v-model="infoForm.tableComment" :placeholder="$t('action.pleaseEnter')" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item :label="$t('tool.gen.className')" prop="className">
          <el-input v-model="infoForm.className" :placeholder="$t('action.pleaseEnter')" />
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item :label="$t('tool.gen.functionAuthor')" prop="functionAuthor">
          <el-input v-model="infoForm.functionAuthor" :placeholder="$t('action.pleaseEnter')" />
        </el-form-item>
      </el-col>
      <el-col :span="24">
        <el-form-item :label="$t('action.remark')" prop="remark">
          <el-input v-model="infoForm.remark" type="textarea" :rows="3"></el-input>
        </el-form-item>
      </el-col>
    </el-row>
  </el-form>
</template>

<script setup lang="ts">
import type { FormInstance } from 'element-plus';
import { propTypes } from '@/utils/propTypes';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const prop = defineProps({
  info: propTypes.any.def({})
});

const infoForm = computed(() => prop.info);
const formRef = ref<FormInstance>();

// form validation
const rules = ref({
  tableName: [{ required: true, message: t('tool.gen.tableNamePlaceholder'), trigger: 'blur' }],
  tableComment: [{ required: true, message: t('tool.gen.tableCommentPlaceholder'), trigger: 'blur' }],
  className: [{ required: true, message: t('tool.gen.classNameRequired'), trigger: 'blur' }],
  functionAuthor: [{ required: true, message: t('tool.gen.authorRequired'), trigger: 'blur' }]
});

/** Element Plus recommended approach: validate via the validate() Promise */
async function validate(): Promise<boolean> {
  if (!formRef.value) return false;
  try {
    await formRef.value.validate();
    return true;
  } catch {
    return false;
  }
}

defineExpose({ validate });
</script>
