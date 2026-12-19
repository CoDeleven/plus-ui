<template>
  <div class="p-2 app-container system-menu-page">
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
          <el-form-item :label="$t('system.menu.menuName')" prop="menuName">
            <el-input
              v-model="queryParams.menuName"
              :placeholder="$t('system.menu.menuNamePlaceholder')"
              clearable
              @keyup.enter="handleQuery"
            />
          </el-form-item>
          <el-form-item :label="$t('action.status')" prop="status">
            <el-select v-model="queryParams.status" :placeholder="$t('system.menu.menuStatus')" clearable>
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
            <span class="panel-kicker">Menu Dataset</span>
            <h3>{{ $t('system.menu.menuList') }}</h3>
            <p>{{ $t('system.menu.menuListDesc') }}</p>
          </div>
          <div class="toolbar-actions">
            <el-button v-hasPermi="['system:menu:add']" type="primary" plain icon="Plus" @click="handleAdd()">
              {{ $t('action.add') }}
            </el-button>
            <el-button
              v-hasPermi="['system:menu:remove']"
              type="danger"
              plain
              icon="Delete"
              @click="handleCascadeDelete"
              :loading="deleteLoading"
            >
              {{ $t('system.menu.cascadeDelete') }}
            </el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList"></right-toolbar>
          </div>
        </div>
      </template>

      <el-table
        ref="menuTableRef"
        v-loading="loading"
        class="data-table"
        :data="menuList"
        row-key="menuId"
        border
        :tree-props="{ children: 'children', hasChildren: 'hasChildren' }"
        :default-expand-all="false"
        lazy
        :load="getChildrenList"
        :expand-change="expandMenuHandle"
      >
        <el-table-column prop="menuName" :label="$t('system.menu.menuName')" :show-overflow-tooltip="true" width="220">
          <template #default="scope">
            <div class="menu-name-cell">
              <svg-icon v-if="scope.row.icon" :icon-class="scope.row.icon" />
              <span class="menu-name-text">{{ scope.row.menuName }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="$t('system.menu.type')" width="100" align="center">
          <template #default="scope">
            <el-tag :type="getMenuTypeMeta(scope.row).type" size="small">
              {{ getMenuTypeMeta(scope.row).label }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="orderNum" :label="$t('system.menu.sort')" width="60"></el-table-column>
        <el-table-column prop="perms" :label="$t('system.menu.permissionId')" :show-overflow-tooltip="true"></el-table-column>
        <el-table-column prop="component" :label="$t('system.menu.componentPath')" :show-overflow-tooltip="true"></el-table-column>
        <el-table-column prop="status" :label="$t('action.status')" width="80">
          <template #default="scope">
            <dict-tag :options="sys_normal_disable" :value="scope.row.status" />
          </template>
        </el-table-column>
        <el-table-column fixed="right" :label="$t('action.operation')" width="180">
          <template #default="scope">
            <el-tooltip :content="$t('action.edit')" placement="top">
              <el-button
                v-hasPermi="['system:menu:edit']"
                link
                type="primary"
                icon="Edit"
                @click="handleUpdate(scope.row)"
              />
            </el-tooltip>
            <el-tooltip :content="$t('action.add')" placement="top">
              <el-button
                v-hasPermi="['system:menu:add']"
                link
                type="primary"
                icon="Plus"
                @click="handleAdd(scope.row)"
              />
            </el-tooltip>
            <el-tooltip :content="$t('action.delete')" placement="top">
              <el-button
                v-hasPermi="['system:menu:remove']"
                link
                type="primary"
                icon="Delete"
                @click="handleDelete(scope.row)"
              />
            </el-tooltip>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialog.visible" :title="dialog.title" destroy-on-close append-to-bod width="750px">
      <el-form ref="menuFormRef" :model="form" :rules="rules" label-width="100px">
        <el-row>
          <el-col :span="24">
            <el-form-item :label="$t('system.menu.parentMenu')">
              <el-tree-select
                v-model="form.parentId"
                :data="menuOptions"
                :props="{ value: 'menuId', label: 'menuName', children: 'children' } as any"
                value-key="menuId"
                :placeholder="$t('system.menu.parentMenuPlaceholder')"
                check-strictly
              />
            </el-form-item>
          </el-col>
          <el-col :span="24">
            <el-form-item :label="$t('system.menu.menuType')" prop="menuType">
              <el-radio-group v-model="form.menuType">
                <el-radio value="M">{{ $t('system.menu.directory') }}</el-radio>
                <el-radio value="C">{{ $t('system.menu.menuWord') }}</el-radio>
                <el-radio value="F">{{ $t('system.menu.button') }}</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
          <el-col v-if="form.menuType !== 'F'" :span="24">
            <el-form-item :label="$t('system.menu.menuIcon')" prop="icon">
              <!-- Icon picker -->
              <icon-select v-model="form.icon" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item :label="$t('system.menu.menuName')" prop="menuName">
              <el-input v-model="form.menuName" :placeholder="$t('system.menu.menuNamePlaceholder')" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item :label="$t('action.sort')" prop="orderNum">
              <el-input-number v-model="form.orderNum" controls-position="right" :min="0" />
            </el-form-item>
          </el-col>
          <el-col v-if="form.menuType !== 'F'" :span="12">
            <el-form-item>
              <template #label>
                <span>
                  <el-tooltip :content="$t('system.menu.isExternalLinkHint')" placement="top">
                    <el-icon>
                      <question-filled />
                    </el-icon>
                  </el-tooltip>
                  {{ $t('system.menu.isExternalLink') }}
                </span>
              </template>
              <el-radio-group v-model="form.isFrame">
                <el-radio v-for="dict in sys_yes_no" :key="dict.value" :value="dict.value">
                  {{ dict.label }}
                </el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
          <el-col v-if="form.menuType !== 'F'" :span="12">
            <el-form-item prop="path">
              <template #label>
                <span>
                  <el-tooltip
                    :content="$t('system.menu.routePathHint')"
                    placement="top"
                  >
                    <el-icon>
                      <question-filled />
                    </el-icon>
                  </el-tooltip>
                  {{ $t('system.menu.routePath') }}
                </span>
              </template>
              <el-input v-model="form.path" :placeholder="$t('system.menu.routePathPlaceholder')" />
            </el-form-item>
          </el-col>
          <el-col v-if="form.menuType === 'C'" :span="12">
            <el-form-item prop="component">
              <template #label>
                <span>
                  <el-tooltip :content="$t('system.menu.componentPathHint')" placement="top">
                    <el-icon>
                      <question-filled />
                    </el-icon>
                  </el-tooltip>
                  {{ $t('system.menu.componentPath') }}
                </span>
              </template>
              <el-input v-model="form.component" :placeholder="$t('system.menu.componentPathPlaceholder')" />
            </el-form-item>
          </el-col>
          <el-col v-if="form.menuType !== 'M'" :span="12">
            <el-form-item>
              <el-input v-model="form.perms" :placeholder="$t('system.menu.permissionPlaceholder')" maxlength="100" />
              <template #label>
                <span>
                  <el-tooltip
                    :content="$t('system.menu.permissionHint')"
                    placement="top"
                  >
                    <el-icon>
                      <question-filled />
                    </el-icon>
                  </el-tooltip>
                  {{ $t('system.menu.permissionId') }}
                </span>
              </template>
            </el-form-item>
          </el-col>
          <el-col v-if="form.menuType === 'C'" :span="12">
            <el-form-item>
              <el-input v-model="form.queryParam" :placeholder="$t('system.menu.routeParamsPlaceholder')" maxlength="255" />
              <template #label>
                <span>
                  <el-tooltip :content="$t('system.menu.routeParamsHint')" placement="top">
                    <el-icon>
                      <question-filled />
                    </el-icon>
                  </el-tooltip>
                  {{ $t('system.menu.routeParams') }}
                </span>
              </template>
            </el-form-item>
          </el-col>
          <el-col v-if="form.menuType === 'C'" :span="12">
            <el-form-item>
              <template #label>
                <span>
                  <el-tooltip
                    :content="$t('system.menu.isCacheHint')"
                    placement="top"
                  >
                    <el-icon>
                      <question-filled />
                    </el-icon>
                  </el-tooltip>
                  {{ $t('system.menu.isCache') }}
                </span>
              </template>
              <el-radio-group v-model="form.isCache">
                <el-radio value="Y">{{ $t('system.menu.cacheYes') }}</el-radio>
                <el-radio value="N">{{ $t('system.menu.cacheNo') }}</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
          <el-col v-if="form.menuType !== 'F'" :span="12">
            <el-form-item>
              <template #label>
                <span>
                  <el-tooltip :content="$t('system.menu.displayStatusHint')" placement="top">
                    <el-icon>
                      <question-filled />
                    </el-icon>
                  </el-tooltip>
                  {{ $t('system.menu.displayStatus') }}
                </span>
              </template>
              <el-radio-group v-model="form.visible">
                <el-radio v-for="dict in sys_show_hide" :key="dict.value" :value="dict.value">
                  {{ dict.label }}
                </el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item>
              <template #label>
                <span>
                  <el-tooltip :content="$t('system.menu.menuStatusHint')" placement="top">
                    <el-icon>
                      <question-filled />
                    </el-icon>
                  </el-tooltip>
                  {{ $t('system.menu.menuStatus') }}
                </span>
              </template>
              <el-radio-group v-model="form.status">
                <el-radio v-for="dict in sys_normal_disable" :key="dict.value" :value="dict.value">
                  {{ dict.label }}
                </el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
          <el-col v-if="form.visible !== '0'" :span="12">
            <el-form-item :label="$t('system.menu.activePath')" prop="activeMenu">
              <template #label>
                <span>
                  <el-tooltip :content="$t('system.menu.activePathHint')" placement="top">
                    <el-icon>
                      <question-filled />
                    </el-icon>
                  </el-tooltip>
                  {{ $t('system.menu.activeRoute') }}
                </span>
              </template>
              <el-input v-model="form.activeMenu" :placeholder="$t('system.menu.activePathPlaceholder')" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item :label="$t('action.remark')" prop="remark">
              <el-input v-model="form.remark" :placeholder="$t('action.pleaseEnter')" maxlength="500" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button type="primary" @click="submitForm">{{ $t('action.confirm') }}</el-button>
          <el-button @click="cancel">{{ $t('action.cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>

    <el-dialog v-model="deleteDialog.visible" :title="deleteDialog.title" destroy-on-close append-to-bod width="750px">
      <el-tree
        ref="menuTreeRef"
        class="tree-border"
        :data="menuOptions"
        show-checkbox
        node-key="menuId"
        :check-strictly="false"
        :empty-text="$t('common.loadingWait')"
        :default-expanded-keys="[0]"
        :props="{ value: 'menuId', label: 'menuName', children: 'children' } as any"
      />
      <template #footer>
        <div class="dialog-footer">
          <el-button type="primary" @click="submitDeleteForm" :loading="deleteLoading">{{ $t('action.confirm') }}</el-button>
          <el-button @click="cancelCascade">{{ $t('action.cancel') }}</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="Menu" lang="ts">
import { addMenu, cascadeDelMenu, delMenu, getMenu, listMenu, updateMenu } from '@/api/system/menu';
import { MenuForm, MenuQuery, MenuVO } from '@/api/system/menu/types';
import { MenuTypeEnum } from '@/enums/MenuTypeEnum';
import { useLoading } from '@/hooks/async/useLoading';
import { useDialogState } from '@/hooks/dialog/useDialogState';
import { useSearchReset } from '@/hooks/form/useSearchReset';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import modal from '@/plugins/modal';
import { useDict } from '@/utils/dict';
import { handleTree } from '@/utils/ruoyi';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

interface MenuOptionsType {
  menuId: number;
  menuName: string;
  children: MenuOptionsType[] | undefined;
}

const { sys_show_hide, sys_normal_disable, sys_yes_no } = toRefs<any>(
  useDict('sys_show_hide', 'sys_normal_disable', 'sys_yes_no')
);

const menuList = ref<MenuVO[]>([]);
const menuChildrenListMap = ref({});
const menuExpandMap = ref({});
const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const menuOptions = ref<MenuOptionsType[]>([]);

const queryFormRef = ref<ElFormInstance>();
const menuFormRef = ref<ElFormInstance>();
const initFormData = {
  path: '',
  menuId: undefined,
  parentId: 0,
  menuName: '',
  icon: '',
  menuType: MenuTypeEnum.M,
  orderNum: 1,
  isFrame: 'N',
  isCache: 'Y',
  visible: '0',
  status: '0',
  activeMenu: '',
  remark: ''
};
const data = reactive<PageData<MenuForm, MenuQuery>>({
  form: { ...initFormData },
  queryParams: {
    menuName: undefined,
    status: undefined
  },
  rules: {
    menuName: [{ required: true, message: t('system.menu.menuNameRequired'), trigger: 'blur' }],
    orderNum: [{ required: true, message: t('system.menu.menuOrderRequired'), trigger: 'blur' }],
    path: [{ required: true, message: t('system.menu.routePathRequired'), trigger: 'blur' }]
  }
});

const menuTableRef = ref<ElTableInstance>();

const { queryParams, form, rules } = toRefs<PageData<MenuForm, MenuQuery>>(data);
const { dialog, openDialog, closeDialog, setTitle } = useDialogState();

type MenuTagType = 'warning' | 'primary' | 'success' | 'danger';

const getMenuTypeMeta = (menu: Partial<MenuVO>): { label: string; type: MenuTagType } => {
  if (menu.menuType === MenuTypeEnum.F) {
    return { label: t('system.menu.typeButton'), type: 'warning' };
  }
  if (menu.isFrame === 'Y') {
    return { label: t('system.menu.typeExternalLink'), type: 'danger' };
  }
  if (menu.menuType === MenuTypeEnum.M) {
    return { label: t('system.menu.typeDirectory'), type: 'primary' };
  }
  return { label: t('system.menu.typeMenu'), type: 'success' };
};

/** Get submenu list */
const getChildrenList = async (row: any, treeNode: unknown, resolve: (data: any[]) => void) => {
  menuExpandMap.value[row.menuId] = { row, treeNode, resolve };
  const children = menuChildrenListMap.value[row.menuId] || [];
  // collapse the row once its children are cleared
  if (children.length == 0) {
    // fix: when a menu's only child is deleted, close the parent's expanded state
    menuTableRef.value?.updateKeyChildren(row.menuId, children);
  }
  resolve(children);
};

/** Remove the menu id entry from menuExpandMap when collapsed */
const expandMenuHandle = async (row: any, expanded: boolean) => {
  if (!expanded) {
    menuExpandMap.value[row.menuId] = undefined;
  }
};

/** Refresh an expanded menu's data */
const refreshLoadTree = (parentId: string | number) => {
  if (menuExpandMap.value[parentId]) {
    const { row, treeNode, resolve } = menuExpandMap.value[parentId];
    if (row) {
      getChildrenList(row, treeNode, resolve);
      if (row.parentId) {
        const grandpaMenu = menuExpandMap.value[row.parentId];
        getChildrenList(grandpaMenu.row, grandpaMenu.treeNode, grandpaMenu.resolve);
      }
    }
  }
};

/** Reload data for all currently expanded menus */
const refreshAllExpandMenuData = () => {
  for (const menuId in menuExpandMap.value) {
    refreshLoadTree(menuId);
  }
};

/** Query menu list */
const getList = async () => {
  await withLoading(async () => {
    const res = await listMenu(queryParams.value);

    const tempMap = {};
    // store parentMenu:childMenuList
    for (const menu of res.data) {
      const parentId = menu.parentId;
      if (!tempMap[parentId]) {
        tempMap[parentId] = [];
      }
      tempMap[parentId].push(menu);
    }
    // a set of every menuId in the current dataset, to check whether a parent exists in it
    const menuIdSet = new Set();
    // flag whether each menu has children
    for (const menu of res.data) {
      menu['hasChildren'] = tempMap[menu.menuId]?.length > 0;
      menuIdSet.add(menu.menuId);
    }
    menuChildrenListMap.value = tempMap;
    // menus whose parent id is not in the current menu id set become the new top-level menus
    menuList.value = res.data.filter(menu => !menuIdSet.has(menu.parentId));
    // reload expanded submenu data against the new data
    refreshAllExpandMenuData();
  });
};
/** Query menu dropdown tree structure */
const getTreeselect = async () => {
  menuOptions.value = [];
  const response = await listMenu();
  const menu: MenuOptionsType = { menuId: 0, menuName: t('system.menu.topCategory'), children: [] };
  menu.children = handleTree<MenuOptionsType>(response.data, 'menuId');
  menuOptions.value.push(menu);
};
/** Cancel button */
const cancel = () => {
  reset();
  closeDialog();
};
/** Reset the form */
const reset = () => {
  form.value = { ...initFormData };
  menuFormRef.value?.resetFields();
};

/** Search button action */
const handleQuery = () => {
  getList();
};
const { resetQuery } = useSearchReset({
  queryFormRef,
  queryParams,
  afterReset: () => {
    handleQuery();
  }
});
/** Add button action */
const handleAdd = (row?: Partial<MenuVO>) => {
  reset();
  getTreeselect();
  row && row.menuId ? (form.value.parentId = row.menuId) : (form.value.parentId = 0);
  setTitle(t('system.menu.addMenu'));
  openDialog();
};
/** Edit button action */
const handleUpdate = async (row: Partial<MenuVO>) => {
  reset();
  await getTreeselect();
  if (row.menuId) {
    const { data } = await getMenu(row.menuId);
    form.value = data;
  }
  setTitle(t('system.menu.editMenu'));
  openDialog();
};
/** Submit button */
const submitForm = () => {
  menuFormRef.value?.validate(async (valid: boolean) => {
    if (valid) {
      form.value.menuId ? await updateMenu(form.value) : await addMenu(form.value);
      modal.msgSuccess(t('action.operationSuccess'));
      closeDialog();
      await getList();
    }
  });
};
/** Delete button action */
const handleDelete = async (row: Partial<MenuVO>) => {
  await modal.confirm(t('system.menu.deleteConfirm', { name: row.menuName }));
  await delMenu(row.menuId);
  await getList();
  modal.msgSuccess(t('action.deleteSuccess'));
};

const deleteLoading = ref<boolean>(false);
const menuTreeRef = ref<ElTreeInstance>();

const {
  dialog: deleteDialog,
  openDialog: openDeleteDialog,
  closeDialog: closeDeleteDialog
} = useDialogState(t('system.menu.cascadeDeleteMenuTitle'));

/** Cascade delete button action */
const handleCascadeDelete = () => {
  menuTreeRef.value?.setCheckedKeys([]);
  getTreeselect();
  openDeleteDialog();
};

/** Cancel button */
const cancelCascade = () => {
  menuTreeRef.value?.setCheckedKeys([]);
  closeDeleteDialog();
};

/** Delete submit button */
const submitDeleteForm = async () => {
  const menuIds = menuTreeRef.value?.getCheckedKeys();
  if (menuIds.length < 0) {
    modal.msgWarning(t('system.menu.pleaseSelectMenuToDelete'));
    return;
  }

  deleteLoading.value = true;
  await cascadeDelMenu(menuIds).finally(() => (deleteLoading.value = false));
  await getList();
  modal.msgSuccess(t('action.deleteSuccess'));
  closeDeleteDialog();
};

onMounted(() => {
  getList();
});
</script>

<style lang="scss" scoped>
@use '@/assets/styles/components/page-shell' as pageShell;

@include pageShell.table-crud-page;

.data-table {
  .menu-name-cell {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .menu-name-text {
    min-width: 0;
  }
}
</style>

<style scoped lang="scss">
.tree-border {
  height: 300px;
  overflow: auto;
}
</style>
