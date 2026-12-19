<template>
  <el-form ref="formRef" :model="infoForm" :rules="rules" label-width="150px">
    <el-row>
      <el-col :span="12">
        <el-form-item prop="tplCategory">
          <template #label>{{ $t('tool.gen.genTemplate') }}</template>
          <el-select v-model="infoForm.tplCategory">
            <el-option :label="$t('tool.gen.singleTable')" value="crud" />
            <el-option :label="$t('tool.gen.treeTable')" value="tree" />
          </el-select>
        </el-form-item>
      </el-col>

      <el-col :span="12">
        <el-form-item prop="packageName">
          <template #label>
            {{ $t('tool.gen.genPackagePath') }}
            <el-tooltip :content="$t('tool.gen.genPackagePathHint')" placement="top">
              <el-icon><question-filled /></el-icon>
            </el-tooltip>
          </template>
          <el-input v-model="infoForm.packageName" />
        </el-form-item>
      </el-col>

      <el-col :span="12">
        <el-form-item prop="moduleName">
          <template #label>
            {{ $t('tool.gen.genModuleName') }}
            <el-tooltip :content="$t('tool.gen.genModuleNameHint')" placement="top">
              <el-icon><question-filled /></el-icon>
            </el-tooltip>
          </template>
          <el-input v-model="infoForm.moduleName" />
        </el-form-item>
      </el-col>

      <el-col :span="12">
        <el-form-item prop="businessName">
          <template #label>
            {{ $t('tool.gen.genBusinessName') }}
            <el-tooltip :content="$t('tool.gen.genBusinessNameHint')" placement="top">
              <el-icon><question-filled /></el-icon>
            </el-tooltip>
          </template>
          <el-input v-model="infoForm.businessName" />
        </el-form-item>
      </el-col>

      <el-col :span="12">
        <el-form-item prop="functionName">
          <template #label>
            {{ $t('tool.gen.genFunctionName') }}
            <el-tooltip :content="$t('tool.gen.genFunctionNameHint')" placement="top">
              <el-icon><question-filled /></el-icon>
            </el-tooltip>
          </template>
          <el-input v-model="infoForm.functionName" />
        </el-form-item>
      </el-col>

      <el-col :span="12">
        <el-form-item>
          <template #label>
            {{ $t('tool.gen.parentMenu') }}
            <el-tooltip :content="$t('tool.gen.parentMenuHint')" placement="top">
              <el-icon><question-filled /></el-icon>
            </el-tooltip>
          </template>
          <el-tree-select
            v-model="infoForm.parentMenuId"
            :data="menuOptions"
            :props="{ value: 'menuId', label: 'menuName', children: 'children' } as any"
            value-key="menuId"
            node-key="menuId"
            :placeholder="$t('tool.gen.selectParentMenu')"
            check-strictly
            filterable
            clearable
            highlight-current
          />
        </el-form-item>
      </el-col>

      <el-col :span="12">
        <el-form-item prop="frontendType">
          <template #label>
            {{ $t('tool.gen.frontendTemplate') }}
            <el-tooltip :content="$t('tool.gen.frontendTemplateHint')" placement="top">
              <el-icon><question-filled /></el-icon>
            </el-tooltip>
          </template>
          <el-radio-group v-model="infoForm.frontendType">
            <el-radio v-for="item in frontendTypeOptions" :key="item.value" :value="item.value">
              {{ item.label }}
            </el-radio>
          </el-radio-group>
        </el-form-item>
      </el-col>

    </el-row>

    <h4 class="form-header">{{ $t('tool.gen.enhancedOptions') }}</h4>
    <el-row class="enhance-options" :gutter="20">
      <el-col :span="24">
        <el-row :gutter="20" class="enhance-option-row">
          <el-col :span="8">
            <el-form-item prop="enableExport" class="enhance-toggle-item">
              <template #label>
                {{ $t('tool.gen.exportCapability') }}
                <el-tooltip :content="$t('tool.gen.exportCapabilityHint')" placement="top">
                  <el-icon><question-filled /></el-icon>
                </el-tooltip>
              </template>
              <el-switch v-model="infoForm.enableExport" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-col>

      <el-col :span="24">
        <el-row :gutter="20" class="enhance-option-row">
          <el-col :span="8">
            <el-form-item prop="enableStatus" class="enhance-toggle-item">
              <template #label>
                {{ $t('tool.gen.statusToggle') }}
                <el-tooltip :content="$t('tool.gen.statusToggleHint')" placement="top">
                  <el-icon><question-filled /></el-icon>
                </el-tooltip>
              </template>
              <el-switch v-model="infoForm.enableStatus" />
            </el-form-item>
          </el-col>
          <el-col v-if="infoForm.enableStatus" :span="16">
            <el-form-item prop="statusField">
              <el-select v-model="infoForm.statusField" :placeholder="$t('tool.gen.pleaseSelectStatusField')">
                <el-option
                  v-for="column in availableColumns"
                  :key="column.columnName"
                  :label="column.columnName + '：' + column.columnComment"
                  :value="column.columnName"
                />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
      </el-col>

      <el-col :span="24">
        <el-row :gutter="20" class="enhance-option-row">
          <el-col :span="8">
            <el-form-item prop="enableUnique" class="enhance-toggle-item">
              <template #label>
                {{ $t('tool.gen.compositeUniqueCheck') }}
                <el-tooltip :content="$t('tool.gen.compositeUniqueCheckHint')" placement="top">
                  <el-icon><question-filled /></el-icon>
                </el-tooltip>
              </template>
              <el-switch v-model="infoForm.enableUnique" />
            </el-form-item>
          </el-col>
          <el-col v-if="infoForm.enableUnique" :span="16">
            <el-form-item prop="uniqueFields">
              <el-select v-model="infoForm.uniqueFields" multiple clearable filterable :placeholder="$t('tool.gen.pleaseSelectUniqueFields')">
                <el-option
                  v-for="column in availableColumns"
                  :key="column.columnName"
                  :label="column.columnName + '：' + column.columnComment"
                  :value="column.columnName"
                />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
      </el-col>

      <el-col :span="24">
        <el-row :gutter="20" class="enhance-option-row">
          <el-col :span="8">
            <el-form-item prop="enableSort" class="enhance-toggle-item">
              <template #label>
                {{ $t('tool.gen.sortAdjustment') }}
                <el-tooltip :content="$t('tool.gen.sortAdjustmentHint')" placement="top">
                  <el-icon><question-filled /></el-icon>
                </el-tooltip>
              </template>
              <el-switch v-model="infoForm.enableSort" />
            </el-form-item>
          </el-col>
          <el-col v-if="infoForm.enableSort" :span="16">
            <el-form-item prop="sortField">
              <el-select v-model="infoForm.sortField" :placeholder="$t('tool.gen.pleaseSelectSortField')">
                <el-option
                  v-for="column in sortableColumns"
                  :key="column.columnName"
                  :label="column.columnName + '：' + column.columnComment"
                  :value="column.columnName"
                />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
      </el-col>
    </el-row>

    <template v-if="info.tplCategory == 'tree'">
      <h4 class="form-header">{{ $t('tool.gen.otherInfo') }}</h4>
      <el-row v-show="info.tplCategory == 'tree'">
        <el-col :span="12">
          <el-form-item>
            <template #label>
              {{ $t('tool.gen.treeCodeField') }}
              <el-tooltip :content="$t('tool.gen.treeCodeFieldHint')" placement="top">
                <el-icon><question-filled /></el-icon>
              </el-tooltip>
            </template>
            <el-select v-model="infoForm.treeCode" :placeholder="$t('tool.gen.pleaseSelect')">
              <el-option
                v-for="(column, index) in availableColumns"
                :key="index"
                :label="column.columnName + '：' + column.columnComment"
                :value="column.columnName"
              ></el-option>
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item>
            <template #label>
              {{ $t('tool.gen.treeParentCodeField') }}
              <el-tooltip :content="$t('tool.gen.treeParentCodeFieldHint')" placement="top">
                <el-icon><question-filled /></el-icon>
              </el-tooltip>
            </template>
            <el-select v-model="infoForm.treeParentCode" :placeholder="$t('tool.gen.pleaseSelect')">
              <el-option
                v-for="(column, index) in availableColumns"
                :key="index"
                :label="column.columnName + '：' + column.columnComment"
                :value="column.columnName"
              ></el-option>
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item>
            <template #label>
              {{ $t('tool.gen.treeNameField') }}
              <el-tooltip :content="$t('tool.gen.treeNameFieldHint')" placement="top">
                <el-icon><question-filled /></el-icon>
              </el-tooltip>
            </template>
            <el-select v-model="infoForm.treeName" :placeholder="$t('tool.gen.pleaseSelect')">
              <el-option
                v-for="(column, index) in availableColumns"
                :key="index"
                :label="column.columnName + '：' + column.columnComment"
                :value="column.columnName"
              ></el-option>
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item prop="treeRootValue">
            <template #label>
              {{ $t('tool.gen.treeRootValue') }}
              <el-tooltip :content="$t('tool.gen.treeRootValueHint')" placement="top">
                <el-icon><question-filled /></el-icon>
              </el-tooltip>
            </template>
            <el-input v-model="infoForm.treeRootValue" :placeholder="$t('tool.gen.treeRootValuePlaceholder')" />
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item prop="treeAncestorsField">
            <template #label>
              {{ $t('tool.gen.treeAncestorsField') }}
              <el-tooltip :content="$t('tool.gen.treeAncestorsFieldHint')" placement="top">
                <el-icon><question-filled /></el-icon>
              </el-tooltip>
            </template>
            <el-select v-model="infoForm.treeAncestorsField" clearable :placeholder="$t('tool.gen.pleaseSelectAncestorsField')">
              <el-option
                v-for="column in availableColumns"
                :key="column.columnName"
                :label="column.columnName + '：' + column.columnComment"
                :value="column.columnName"
              />
            </el-select>
          </el-form-item>
        </el-col>
        <el-col :span="12">
          <el-form-item prop="treeOrderField">
            <template #label>
              {{ $t('tool.gen.treeOrderField') }}
              <el-tooltip :content="$t('tool.gen.treeOrderFieldHint')" placement="top">
                <el-icon><question-filled /></el-icon>
              </el-tooltip>
            </template>
            <el-select v-model="infoForm.treeOrderField" clearable :placeholder="$t('tool.gen.pleaseSelectTreeOrderField')">
              <el-option
                v-for="column in sortableColumns"
                :key="column.columnName"
                :label="column.columnName + '：' + column.columnComment"
                :value="column.columnName"
              />
            </el-select>
          </el-form-item>
        </el-col>
      </el-row>
    </template>

  </el-form>
</template>

<script setup lang="ts">
import type { FormInstance } from 'element-plus';
import { listMenu } from '@/api/system/menu';
import { propTypes } from '@/utils/propTypes';
import { handleTree } from '@/utils/ruoyi';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

interface MenuOptionsType {
  menuId: number | string;
  menuName: string;
  children?: MenuOptionsType[];
}

const menuOptions = ref<Array<MenuOptionsType>>([]);
const formRef = ref<FormInstance>();
const frontendTypeOptions = [
  { label: 'Vue', value: 'vue' },
  { label: 'React', value: 'react' }
];

const props = defineProps({
  info: propTypes.any.isRequired,
  columns: propTypes.any.isRequired
});

const infoForm = computed(() => props.info);
const availableColumns = computed(() => props.columns ?? []);
const sortableColumns = computed(() =>
  availableColumns.value.filter((column: any) =>
    ['Integer', 'Long', 'Double', 'BigDecimal', 'LocalDateTime'].includes(column.javaType)
  )
);

// form validation
const rules = ref({
  tplCategory: [{ required: true, message: t('tool.gen.pleaseSelectGenTemplate'), trigger: 'blur' }],
  frontendType: [
    { required: true, message: t('tool.gen.pleaseSelectFrontendTemplate'), trigger: 'change' },
    { pattern: /^[A-Za-z0-9_-]+$/, message: t('tool.gen.frontendTypePattern'), trigger: 'change' }
  ],
  packageName: [{ required: true, message: t('tool.gen.pleaseEnterGenPackagePath'), trigger: 'blur' }],
  moduleName: [{ required: true, message: t('tool.gen.pleaseEnterGenModuleName'), trigger: 'blur' }],
  businessName: [{ required: true, message: t('tool.gen.pleaseEnterGenBusinessName'), trigger: 'blur' }],
  functionName: [{ required: true, message: t('tool.gen.pleaseEnterGenFunctionName'), trigger: 'blur' }],
  statusField: [
    {
      validator: (_rule: any, value: string, callback: (error?: Error) => void) => {
        if (infoForm.value.enableStatus && !value) {
          callback(new Error(t('tool.gen.pleaseSelectStatusField')));
          return;
        }
        callback();
      },
      trigger: 'change'
    }
  ],
  uniqueFields: [
    {
      validator: (_rule: any, value: string[], callback: (error?: Error) => void) => {
        if (infoForm.value.enableUnique && (!value || value.length === 0)) {
          callback(new Error(t('tool.gen.pleaseSelectUniqueFields')));
          return;
        }
        callback();
      },
      trigger: 'change'
    }
  ],
  sortField: [
    {
      validator: (_rule: any, value: string, callback: (error?: Error) => void) => {
        if (infoForm.value.enableSort && !value) {
          callback(new Error(t('tool.gen.pleaseSelectSortField')));
          return;
        }
        callback();
      },
      trigger: 'change'
    }
  ],
  treeRootValue: [
    {
      validator: (_rule: any, value: string, callback: (error?: Error) => void) => {
        if (infoForm.value.tplCategory === 'tree' && !value) {
          callback(new Error(t('tool.gen.treeRootValuePlaceholder')));
          return;
        }
        callback();
      },
      trigger: 'blur'
    }
  ]
});
/** Query the menu dropdown tree structure */
const getMenuTreeselect = async () => {
  const res = await listMenu();
  const data = handleTree<MenuOptionsType>(res.data, 'menuId');

  if (data) {
    menuOptions.value = data;
  }
};

watch(
  () => infoForm.value.enableStatus,
  val => {
    if (!val) {
      infoForm.value.statusField = '';
    }
  }
);

watch(
  () => infoForm.value.enableUnique,
  val => {
    if (!val) {
      infoForm.value.uniqueFields = [];
    }
  }
);

watch(
  () => infoForm.value.enableSort,
  val => {
    if (!val) {
      infoForm.value.sortField = '';
    }
  }
);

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

onMounted(() => {
  getMenuTreeselect();
});
</script>

<style scoped>
.enhance-options {
  margin-top: 4px;
}

.enhance-option-row {
  min-height: 52px;
}

.enhance-toggle-item :deep(.el-form-item__content) {
  justify-content: flex-start;
}

@media (max-width: 992px) {
  .enhance-options :deep(.el-col) {
    max-width: 100%;
    flex: 0 0 100%;
  }

  .enhance-option-row {
    min-height: auto;
  }
}
</style>
