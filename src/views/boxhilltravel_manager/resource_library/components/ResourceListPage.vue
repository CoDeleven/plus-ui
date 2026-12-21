<!--
  One library list (Hotels, Sights or Experiences). Same layout as Tours > Tour List: filter card,
  table card with toolbar, picture + name cell, status switch for staff who may edit (a status label
  for everyone else), Edit / Delete links.
-->
<template>
  <div class="p-2 page-shell resource-library-page">
    <el-alert v-if="mockOn" type="warning" :closable="false" show-icon class="rl-mock-banner" :title="bt('rlMockBanner')" />
    <bht-filter-panel ref="queryFormRef" v-model:show="showSearch" :model="queryParams" @search="handleQuery" @reset="resetQuery">
      <el-form-item :label="bt('rlName')" prop="keyword">
        <el-input v-model="queryParams.keyword" :placeholder="bt('rlSearchName')" clearable />
      </el-form-item>
      <el-form-item :label="bt('rlCountryCity')" prop="destinationId">
        <destination-select v-model="queryParams.destinationId" :placeholder="bt('rlAnyPlace')" @update:model-value="handleQuery" />
      </el-form-item>
      <el-form-item v-if="type === 'HOTEL'" :label="bt('rlHotelLevel')" prop="hotelLevel">
        <el-select v-model="queryParams.hotelLevel" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
          <el-option v-for="level in HOTEL_ONLY_LEVELS" :key="level" :label="hotelLevelLabel(level)" :value="level" />
        </el-select>
      </el-form-item>
      <el-form-item :label="bt('status')" prop="status">
        <el-select v-model="queryParams.status" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
          <el-option :label="bt('rlActive')" :value="1" />
          <el-option :label="bt('rlInactive')" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item :label="bt('rlReview')" prop="needsReview">
        <el-select v-model="queryParams.needsReview" :placeholder="bt('anyStatus')" clearable @change="handleQuery">
          <el-option :label="bt('rlNeedsReview')" :value="true" />
        </el-select>
      </el-form-item>
    </bht-filter-panel>

    <el-card shadow="hover" class="table-panel">
      <template #header>
        <div class="toolbar-shell">
          <div class="table-heading">
            <h3>{{ bt(labels.list) }}</h3>
            <span class="bht-cell-sub">{{ bt(labels.hint) }}</span>
          </div>
          <div class="toolbar-actions">
            <el-button v-if="canAdd" type="primary" plain icon="Plus" @click="openEdit()">{{ bt(labels.add) }}</el-button>
            <el-button v-if="canRemove && ids.length" type="danger" plain icon="Delete" @click="handleDelete()">{{ bt('delete') }} ({{ ids.length }})</el-button>
            <right-toolbar v-model:show-search="showSearch" :search="false" @query-table="getList" />
          </div>
        </div>
      </template>

      <el-table v-loading="loading" border class="data-table" :data="rows" @selection-change="handleSelectionChange">
        <template #empty>
          <bht-empty :filtered="filtersInUse" :text="bt('rlEmpty')" @clear="resetQuery" />
        </template>
        <el-table-column v-if="canRemove" type="selection" width="44" align="center" fixed="left" />
        <el-table-column :label="bt('rlName')" prop="name" min-width="260">
          <template #default="{ row }">
            <div class="rl-cell">
              <el-image v-if="row.imageUrls?.length" class="rl-thumb" :src="row.imageUrls[0]" fit="cover" lazy>
                <template #error>
                  <div class="rl-thumb rl-thumb--empty"><el-icon><PictureFilled /></el-icon></div>
                </template>
              </el-image>
              <div v-else class="rl-thumb rl-thumb--empty"><el-icon><component :is="labels.icon" /></el-icon></div>
              <div class="bht-cell-stack">
                <a class="bht-cell-main" :title="row.name" @click.prevent="openEdit(row as ResourceVO)">{{ row.name }}</a>
                <span v-if="row.nameLocal" class="bht-cell-sub">{{ row.nameLocal }}</span>
                <el-tag v-if="row.needsReview" size="small" type="warning" effect="plain" class="rl-review-tag" disable-transitions>{{ bt('rlNeedsReview') }}</el-tag>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="type === 'TRANSPORT' ? bt('rlRoute') : bt('rlCountryCity')" min-width="150">
          <template #default="{ row }">
            <span class="bht-cell-main">{{ type === 'TRANSPORT' ? `${row.cityName || '-'} → ${row.toCityName || '-'}` : row.cityName || bt('rlWholeCountry') }}</span>
            <span class="bht-cell-sub">{{ row.countryName || '-' }}</span>
          </template>
        </el-table-column>
        <el-table-column v-for="col in columns" :key="col.key" :label="bt(col.label)" :min-width="col.width || 140" :align="col.align || 'left'">
          <template #default="{ row }">
            <template v-for="cell in [col.cell(row as ResourceVO)]" :key="col.key">
              <el-tag v-if="cell.tag" size="small" :type="cell.tagType || 'info'" disable-transitions>{{ cell.tag }}</el-tag>
              <span v-if="cell.main" class="bht-cell-main">{{ cell.main }}</span>
              <span v-if="cell.sub" class="bht-cell-sub" :title="cell.sub">{{ cell.sub }}</span>
              <span v-if="!cell.tag && !cell.main && !cell.sub" class="bht-cell-sub">-</span>
            </template>
          </template>
        </el-table-column>

        <el-table-column :label="bt('rlUsedInQuotes')" align="center" prop="useCount" width="96" />
        <el-table-column :label="bt('status')" align="center" prop="status" :width="canEdit ? 80 : 100">
          <template #default="{ row }">
            <el-tooltip v-if="canEdit" :content="row.status === 1 ? bt('rlActiveHint') : bt('rlInactiveHint')" placement="top" :show-after="300">
              <el-switch v-model="row.status" size="small" :active-value="1" :inactive-value="0" :aria-label="statusLabel(row.status)" @change="changeStatus(row as ResourceVO)" />
            </el-tooltip>
            <el-tag v-else size="small" :type="row.status === 1 ? 'success' : 'info'" disable-transitions>{{ statusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="bt('rlUpdated')" width="150">
          <template #default="{ row }">
            <span class="bht-cell-main">{{ row.updateTime ? row.updateTime.slice(0, 10) : '-' }}</span>
            <span v-if="row.updateByName" class="bht-cell-sub">{{ row.updateByName }}</span>
          </template>
        </el-table-column>
        <el-table-column :label="bt('actions')" align="center" fixed="right" width="130">
          <template #default="{ row }">
            <div class="bht-row-actions">
              <el-button link type="primary" @click="openEdit(row as ResourceVO)">{{ canEdit ? bt('edit') : bt('details') }}</el-button>
              <el-button v-if="canRemove" link type="danger" @click="handleDelete(row as ResourceVO)">{{ bt('delete') }}</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>

      <pagination v-show="total > 0" v-model:page="queryParams.pageNum" v-model:limit="queryParams.pageSize" :total="total" @pagination="getList" />
    </el-card>

    <resource-edit-dialog ref="editRef" @saved="getList" />
  </div>
</template>

<script setup lang="ts">
import { activeFilterCount } from '@/components/BhtFilterPanel/activeFilters';
import { changeResourceStatus, delResource, listResource } from '@/api/boxhilltravel_manager/resource';
import { resourceMockOn } from '@/api/boxhilltravel_manager/resource/mock/resRequest';
import type { ResourceQuery, ResourceType, ResourceVO } from '@/api/boxhilltravel_manager/resource/types';
import { useLoading } from '@/hooks/async/useLoading';
import { useSearchToggle } from '@/hooks/form/useSearchToggle';
import { useTableSelection } from '@/hooks/table/useTableSelection';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import DestinationSelect from '../../tour_editor/components/DestinationSelect.vue';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { HOTEL_ONLY_LEVELS, TYPE_META, perm } from '../config';
import { useResourceColumns } from '../useResourceColumns';
import { useResourceLabels } from '../useResourceLabels';
import ResourceEditDialog from './ResourceEditDialog.vue';

const props = defineProps<{ type: ResourceType }>();

const { bt } = useBoxhillI18n();
const { hotelLevelLabel, statusLabel } = useResourceLabels();
const labels = computed(() => TYPE_META[props.type]);
const columns = computed(() => useResourceColumns().columnsFor(props.type));
const mockOn = resourceMockOn();

const canAdd = checkPermi([perm(props.type, 'add')]);
const canEdit = checkPermi([perm(props.type, 'edit')]);
const canRemove = checkPermi([perm(props.type, 'remove')]);

const { loading, withLoading } = useLoading(true);
const { showSearch } = useSearchToggle();
const queryFormRef = ref();
const editRef = ref<InstanceType<typeof ResourceEditDialog>>();
const rows = ref<ResourceVO[]>([]);
const total = ref(0);
const emptyQuery = (): ResourceQuery => ({ pageNum: 1, pageSize: 10, keyword: undefined, destinationId: undefined, status: undefined, hotelLevel: undefined, needsReview: undefined });
const queryParams = ref<ResourceQuery>(emptyQuery());
const { ids, handleSelectionChange } = useTableSelection<ResourceVO>(item => item.id);

const filtersInUse = computed(() => activeFilterCount(queryParams.value as unknown as Record<string, unknown>) > 0);

const getList = async () => {
  await withLoading(async () => {
    const res = await listResource(props.type, queryParams.value);
    rows.value = res.data?.rows || [];
    total.value = res.data?.total || 0;
  });
};

const handleQuery = () => {
  queryParams.value.pageNum = 1;
  getList();
};

const resetQuery = () => {
  queryFormRef.value?.resetFields?.();
  queryParams.value = emptyQuery();
  getList();
};

const openEdit = (row?: ResourceVO) => editRef.value?.open(props.type, row?.id);

const changeStatus = async (row: ResourceVO) => {
  const next = row.status;
  try {
    await changeResourceStatus(props.type, row.id, next);
    modal.msgSuccess(next === 1 ? bt('rlActivated') : bt('rlDeactivated'));
  } catch {
    row.status = next === 1 ? 0 : 1;
  }
};

const handleDelete = async (row?: ResourceVO) => {
  const targets = row ? [row.id] : ids.value;
  if (!targets.length) return;
  await modal.confirm(row ? bt('rlConfirmDeleteOne', { name: row.name }) : bt('rlConfirmDeleteMany', { n: targets.length }));
  await delResource(props.type, targets);
  modal.msgSuccess(bt('rlDeleted'));
  getList();
};

onMounted(getList);
</script>

<style scoped>
.rl-mock-banner {
  margin-bottom: 10px;
}

.rl-cell {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.rl-thumb {
  flex: 0 0 48px;
  width: 48px;
  height: 36px;
  border-radius: 4px;
  overflow: hidden;
}

.rl-review-tag {
  align-self: flex-start;
  margin-top: 2px;
}

.rl-thumb--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-placeholder);
  font-size: 16px;
}

.table-heading {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}
</style>
