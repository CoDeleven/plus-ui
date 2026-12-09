<template>
  <div v-loading="loading">
    <div class="te-list-toolbar">
      <span class="te-list-summary">{{ bt('deCitiesSummary', { n: cities.length, shown: shownCount }) }}</span>
      <div class="te-list-actions">
        <el-input v-model="filter" :placeholder="bt('deSearchCity')" clearable prefix-icon="Search" style="width: 220px" />
        <el-button v-if="canAdd" type="primary" plain icon="Plus" @click="openDialog()">{{ bt('deAddCity') }}</el-button>
      </div>
    </div>
    <p class="te-hint">{{ bt('deCitiesHint') }}</p>

    <el-table :data="pagedCities" size="small" border :empty-text="bt('deNoCities')">
      <el-table-column :label="bt('englishName')" prop="nameEn" min-width="160" show-overflow-tooltip />
      <el-table-column :label="bt('destinationName')" prop="name" min-width="140" show-overflow-tooltip />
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
        <el-button type="primary" :loading="saving" @click="save">{{ bt('teSave') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { addDestination, delDestination, getDestination, listDestination, updateDestination } from '@/api/boxhilltravel_manager/destination';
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
const page = ref(1);
const pageSize = 20;
const dialogOpen = ref(false);
const formRef = ref<ElFormInstance>();
const emptyForm = (): DestinationForm => ({ id: undefined, name: '', nameEn: '', parentId: props.destinationId, level: 3, image: undefined, description: '', sort: 0, status: 1 });
const form = ref<DestinationForm>(emptyForm());
const rules = { name: [{ required: true, message: bt('destinationNameRequired'), trigger: 'blur' }] };

const shownCount = computed(() => cities.value.filter((c) => Number(c.status) === 1).length);
const filtered = computed(() => {
  const q = filter.value.trim().toLowerCase();
  return q ? cities.value.filter((c) => `${c.nameEn} ${c.name}`.toLowerCase().includes(q)) : cities.value;
});
const pagedCities = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize));
watch(filter, () => (page.value = 1));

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
    form.value = { id: d.id, name: d.name, nameEn: d.nameEn, parentId: d.parentId, level: d.level, image: d.image, description: d.description, sort: d.sort, status: d.status };
  }
  dialogOpen.value = true;
  nextTick(() => formRef.value?.clearValidate());
};

const save = async () => {
  await formRef.value?.validate();
  saving.value = true;
  try {
    if (form.value.id) await updateDestination(form.value);
    else await addDestination(form.value);
    modal.msgSuccess(bt('teSaved'));
    dialogOpen.value = false;
    await load();
  } finally {
    saving.value = false;
  }
};

const remove = async (row: Partial<DestinationVO>) => {
  await modal.confirm(bt('confirmDeleteDestination', { name: row.nameEn || row.name }));
  await delDestination(row.id!);
  modal.msgSuccess(bt('deleteSuccess'));
  await load();
};

watch(() => props.destinationId, load, { immediate: true });
</script>
