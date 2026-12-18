<template>
  <div v-loading="loading">
    <div class="te-list-toolbar">
      <span class="te-list-summary">{{ bt('deCitiesSummary', { n: cities.length, shown: shownCount }) }}</span>
      <div class="te-list-actions">
        <el-select v-model="typeFilter" :placeholder="bt('deAllTypes')" clearable style="width: 160px">
          <el-option v-for="t in typesInUse" :key="t" :label="t" :value="t" />
        </el-select>
        <el-input v-model="filter" :placeholder="bt('deSearchCity')" clearable prefix-icon="Search" style="width: 220px" />
        <el-button v-if="canAdd" type="primary" plain icon="Plus" @click="openDialog()">{{ bt('deAddCity') }}</el-button>
      </div>
    </div>
    <p class="te-hint">{{ bt('deCitiesHint') }}</p>

    <el-table :data="pagedCities" size="small" border :empty-text="bt('deNoCities')">
      <el-table-column :label="bt('englishName')" prop="nameEn" min-width="160" show-overflow-tooltip />
      <el-table-column :label="bt('destinationName')" prop="name" min-width="140" show-overflow-tooltip />
      <el-table-column :label="bt('deType')" prop="placeType" width="140" show-overflow-tooltip>
        <template #default="{ row }">
          <span v-if="row.placeType">{{ row.placeType }}</span>
          <span v-else class="te-muted">-</span>
        </template>
      </el-table-column>
      <el-table-column :label="bt('deInProvince')" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">
          <span v-if="row.adminParentId">{{ provinceName(row.adminParentId) }}</span>
          <span v-else class="te-muted">-</span>
        </template>
      </el-table-column>
      <el-table-column :label="bt('coverImage')" width="80" align="center">
        <template #default="{ row }">
          <image-preview v-if="row.imageUrl" :src="row.imageUrl" :width="36" :height="36" />
          <span v-else class="te-muted">-</span>
        </template>
      </el-table-column>
      <el-table-column :label="bt('sortOrder')" prop="sort" width="80" align="center" />
      <el-table-column :label="bt('status')" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="Number(row.status) === 1 ? 'success' : 'info'" size="small" disable-transitions>
            {{ Number(row.status) === 1 ? bt('deShown') : bt('deHidden') }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column :label="bt('actions')" width="130" align="center">
        <template #default="{ row }">
          <el-button v-if="canEdit" link type="primary" @click="openDialog(row)">{{ bt('edit') }}</el-button>
          <el-button v-if="canRemove" link type="danger" @click="remove(row)">{{ bt('delete') }}</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-pagination
      v-if="filtered.length > pageSize"
      v-model:current-page="page"
      class="de-pager"
      layout="prev, pager, next, total"
      :page-size="pageSize"
      :total="filtered.length"
      small
    />

    <el-dialog v-model="dialogOpen" :title="form.id ? bt('deEditCity') : bt('deAddCity')" width="560px" append-to-body>
      <el-form ref="formRef" :model="form" :rules="rules" label-position="top">
        <div class="te-grid te-grid--2">
          <el-form-item :label="bt('englishName')" prop="nameEn">
            <el-input v-model="form.nameEn" />
          </el-form-item>
          <el-form-item :label="bt('destinationName')" prop="name">
            <el-input v-model="form.name" />
          </el-form-item>
          <el-form-item :label="bt('deType')" prop="placeType">
            <el-select v-model="form.placeType" clearable filterable style="width: 100%" @change="onTypeChange">
              <el-option v-for="t in placeTypes" :key="t" :label="t" :value="t" />
            </el-select>
          </el-form-item>
          <el-form-item :label="bt('deInProvince')" prop="adminParentId">
            <el-select
              v-model="form.adminParentId"
              clearable
              filterable
              :filter-method="(q: string) => (provinceQuery = q)"
              :disabled="!isTouristPlace"
              :placeholder="isTouristPlace ? bt('deNoProvince') : bt('deInProvinceOnlyCities')"
              style="width: 100%"
              @visible-change="(open: boolean) => open && (provinceQuery = '')"
            >
              <el-option v-for="p in provinceOptions" :key="p.id" :label="provinceLabel(p)" :value="p.id" />
            </el-select>
          </el-form-item>
          <p class="te-hint te-span-3">{{ bt('deInProvinceHint') }}</p>
          <el-form-item :label="bt('description')" prop="description" class="te-span-3">
            <el-input v-model="form.description" type="textarea" :autosize="{ minRows: 2, maxRows: 6 }" />
          </el-form-item>
          <el-form-item :label="bt('coverImage')" prop="image" class="te-span-3">
            <image-upload v-model="form.image" :limit="1" />
          </el-form-item>
          <el-form-item :label="bt('sortOrder')" prop="sort">
            <el-input-number v-model="form.sort" controls-position="right" style="width: 100%" />
          </el-form-item>
          <el-form-item :label="bt('status')" prop="status">
            <el-radio-group v-model="form.status">
              <el-radio :value="1">{{ bt('deShown') }}</el-radio>
              <el-radio :value="0">{{ bt('deHidden') }}</el-radio>
            </el-radio-group>
          </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="dialogOpen = false">{{ bt('cancel') }}</el-button>
        <el-button v-if="form.id ? canEdit : canAdd" type="primary" :loading="saving" @click="save">{{ bt('teSave') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useBoxhillI18n } from '../../useBoxhillI18n';
import {
  addDestination,
  delDestination,
  getDestination,
  listDestination,
  listPlaceTypes,
  TOURIST_PLACE_TYPES,
  updateDestination
} from '@/api/boxhilltravel_manager/destination';
import { isHandledRequestError } from '@/utils/request';
import { matchesText } from '@/utils/plainText';
import type { DestinationForm, DestinationVO } from '@/api/boxhilltravel_manager/destination/types';
import { checkPermi } from '@/utils/permission';
import modal from '@/plugins/modal';

const props = defineProps<{ destinationId: string | number }>();
const emit = defineEmits<{ (e: 'count', value: number): void }>();
const { bt } = useBoxhillI18n();

const canAdd = checkPermi(['boxhilltravel_manager:destination:add']);
const canEdit = checkPermi(['boxhilltravel_manager:destination:edit']);
const canRemove = checkPermi(['boxhilltravel_manager:destination:remove']);

const loading = ref(false);
const saving = ref(false);
const cities = ref<DestinationVO[]>([]);
const filter = ref('');
const typeFilter = ref<string>();
const placeTypes = ref<string[]>([]);
const provinceQuery = ref('');
const page = ref(1);
const pageSize = 20;
const dialogOpen = ref(false);
const formRef = ref<ElFormInstance>();
const emptyForm = (): DestinationForm => ({
  id: undefined,
  name: '',
  nameEn: '',
  parentId: props.destinationId,
  level: 3,
  placeType: undefined,
  adminParentId: undefined,
  image: undefined,
  description: '',
  sort: 0,
  status: 1
});
const form = ref<DestinationForm>(emptyForm());
const rules = { name: [{ required: true, message: bt('destinationNameRequired'), trigger: 'blur' }] };

const shownCount = computed(() => cities.value.filter((c) => Number(c.status) === 1).length);
const filtered = computed(() =>
  cities.value.filter(
    (c) => (!typeFilter.value || c.placeType === typeFilter.value) && matchesText(filter.value, c.nameEn, c.name, c.placeType, provinceName(c.adminParentId))
  )
);
const typesInUse = computed(() => [...new Set(cities.value.map((c) => c.placeType).filter((t): t is string => !!t))].sort());

/** "In province" choices: the country's provinces / states / regions (not cities or areas, not itself) */
const isTouristPlace = computed(() => TOURIST_PLACE_TYPES.includes(String(form.value.placeType || '')));
const provinceOptions = computed(() =>
  cities.value.filter(
    (c) =>
      !TOURIST_PLACE_TYPES.includes(String(c.placeType || '')) &&
      String(c.id) !== String(form.value.id ?? '') &&
      (Number(c.status) === 1 || String(c.id) === String(form.value.adminParentId ?? '')) &&
      matchesText(provinceQuery.value, c.nameEn, c.name)
  )
);
const provinceLabel = (p: DestinationVO) => (p.name && p.name !== p.nameEn ? `${p.nameEn} (${p.name})` : p.nameEn || p.name);
const provinceName = (id?: string | number | null) => {
  if (!id) return '';
  const p = cities.value.find((c) => String(c.id) === String(id));
  return p ? p.nameEn || p.name : `#${id}`;
};
const onTypeChange = () => {
  if (!isTouristPlace.value) form.value.adminParentId = undefined;
};
const pagedCities = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize));
watch([filter, typeFilter], () => (page.value = 1));

const load = async () => {
  loading.value = true;
  try {
    const res = await listDestination({ parentId: props.destinationId, pageNum: 1, pageSize: 10000 });
    cities.value = (res.data?.rows || []).filter((c) => String(c.parentId) === String(props.destinationId));
    emit('count', cities.value.length);
  } finally {
    loading.value = false;
  }
};

const openDialog = async (row?: Partial<DestinationVO>) => {
  form.value = emptyForm();
  if (row?.id) {
    const res = await getDestination(row.id);
    const d = res.data;
    // the same fields as the old Destinations form
    form.value = {
      id: d.id,
      name: d.name,
      nameEn: d.nameEn,
      parentId: d.parentId,
      level: d.level,
      placeType: d.placeType || undefined,
      adminParentId: d.adminParentId || undefined,
      image: d.image,
      description: d.description,
      sort: d.sort,
      status: d.status
    };
  }
  dialogOpen.value = true;
  nextTick(() => formRef.value?.clearValidate());
};

const save = async () => {
  await formRef.value?.validate();
  if (!isTouristPlace.value) form.value.adminParentId = undefined;
  // The backend keeps a field it is not sent; 0 and '' tell it to clear "In province" and Type
  const data: DestinationForm = { ...form.value, adminParentId: form.value.adminParentId || 0, placeType: form.value.placeType || '' };
  saving.value = true;
  try {
    if (data.id) await updateDestination(data);
    else await addDestination(data);
    modal.msgSuccess(bt('teSaved'));
    dialogOpen.value = false;
    await load();
  } finally {
    saving.value = false;
  }
};

const remove = async (row: Partial<DestinationVO>) => {
  await modal.confirm(bt('confirmDeleteDestination', { name: row.nameEn || row.name }));
  try {
    await delDestination(row.id!);
  } catch (error) {
    // The backend refuses to delete a place that tours, pages or other places still use:
    // show its full reason in a box that stays open, and suggest hiding instead
    if (isHandledRequestError(error)) {
      modal.alertWarning(bt('deDeleteRefused', { reason: (error as Error).message }));
      return;
    }
    throw error;
  }
  modal.msgSuccess(bt('deleteSuccess'));
  await load();
};

const loadPlaceTypes = async () => {
  if (placeTypes.value.length) return;
  try {
    placeTypes.value = (await listPlaceTypes()).data || [];
  } catch {
    placeTypes.value = [];
  }
};
loadPlaceTypes();

watch(() => props.destinationId, load, { immediate: true });
</script>
