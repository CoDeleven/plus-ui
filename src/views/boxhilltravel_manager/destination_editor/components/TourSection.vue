<template>
  <div v-loading="loading">
    <p class="te-hint">{{ bt('deToursHint') }}</p>
    <el-table :data="tours" size="small" border :empty-text="bt('deNoTours')">
      <el-table-column :label="bt('tourName')" min-width="260">
        <template #default="{ row }">
          <a class="de-link" @click.prevent="openTour(row)">{{ row.name }}</a>
          <span class="te-muted te-small te-ml">{{ row.code }}</span>
        </template>
      </el-table-column>
      <el-table-column :label="bt('durationDays')" prop="durationDays" width="90" align="center" />
      <el-table-column :label="bt('deOtherCountries')" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ otherCountries(row) || '-' }}</template>
      </el-table-column>
      <el-table-column :label="bt('status')" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="Number(row.status) === 1 ? 'success' : 'info'" size="small" disable-transitions>
            {{ Number(row.status) === 1 ? bt('published') : bt('draft') }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column width="140" align="center">
        <template #default="{ row }">
          <el-button v-hasPermi="['boxhilltravel_manager:tour:edit']" link type="primary" icon="EditPen" @click="openTour(row)">{{ bt('deOpenTourEditor') }}</el-button>
        </template>
      </el-table-column>
    </el-table>
    <p v-if="error" class="te-hint te-warn">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { listTour } from '@/api/boxhilltravel_manager/tour';
import type { TourVO } from '@/api/boxhilltravel_manager/tour/types';
import tab from '@/plugins/tab';

/** Read only: tours whose itinerary goes through this country (or one of its cities) */
const props = defineProps<{ countryName: string }>();
const emit = defineEmits<{ (e: 'count', value: number): void }>();
const { bt } = useBoxhillI18n();

const loading = ref(false);
const error = ref('');
const tours = ref<TourVO[]>([]);

const otherCountries = (row: Partial<TourVO>) => (row.countryNames || []).filter((n) => n !== props.countryName).join(', ');

const load = async () => {
  if (!props.countryName) return;
  loading.value = true;
  error.value = '';
  try {
    // the backend matches the name with LIKE ("Niger" would also find "Nigeria"), so keep exact matches only
    const res = await listTour({ countryName: props.countryName, pageNum: 1, pageSize: 500 });
    tours.value = (res.data?.rows || []).filter((t) => (t.countryNames || []).includes(props.countryName));
    emit('count', tours.value.length);
  } catch {
    error.value = bt('deToursUnavailable');
  } finally {
    loading.value = false;
  }
};

const openTour = (row: Partial<TourVO>) => tab.openPage('/boxhilltravel_manager/tour_editor', bt('teEditTourTab') + row.name, { tourId: row.id });

watch(() => props.countryName, load, { immediate: true });
</script>
