<template>
  <div class="wb-page">
    <div class="wb-head">
      <h2 class="wb-h2">{{ bt('mwUpcomingTitle', { days: UPCOMING_DAYS }) }}</h2>
      <button type="button" class="wb-round" :aria-label="bt('homeRefresh')" :disabled="loading" @click="load">
        <el-icon :size="20"><Refresh /></el-icon>
      </button>
    </div>

    <div v-if="error" class="wb-error">
      <span>{{ bt('homeLoadFailed') }}</span>
      <el-button @click="load">{{ bt('mwRetry') }}</el-button>
    </div>
    <template v-else>
      <el-skeleton v-if="loading && !rows.length" animated :rows="6" />
      <p v-else-if="!rows.length" class="wb-empty">{{ bt('mwNothingHere') }}</p>
      <ul v-else class="wb-list">
        <li v-for="row in rows" :key="row.id">
          <article class="wb-card" :data-testid="`wb-departure-${row.id}`">
            <div class="wb-card-top">
              <div class="wb-date">
                <strong>{{ shortDate(row.departureDate) }}</strong>
                <small :class="{ urgent: row.daysLeft <= 7 }">{{ daysLeftText(row.departureDate, today) }}</small>
              </div>
              <div class="wb-dep-main">
                <p class="wb-card-title">{{ row.tourName || bt('mwTourNumber', { id: row.tourId ?? '-' }) }}</p>
                <p class="wb-card-sub">
                  {{ bt('mwDepartureRange', { from: longDate(row.departureDate), to: longDate(row.returnDate) }) }}
                </p>
              </div>
            </div>
            <div class="wb-stats">
              <div>
                <span>{{ bt('mwBooked') }}</span>
                <strong>
                  {{ row.bookedCount ?? 0 }}
                  <small v-if="row.maxCapacity">/ {{ row.maxCapacity }}</small>
                </strong>
              </div>
              <div>
                <span>{{ bt('mwSeatsLeft') }}</span>
                <strong :class="{ low: (seatsLeft(row) ?? 99) <= 2 }">{{ seatsLeft(row) ?? '-' }}</strong>
              </div>
              <div>
                <span>{{ bt('status') }}</span>
                <el-tag size="small" :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag>
              </div>
            </div>
            <button
              v-if="desktopPath && row.tourId != null"
              type="button"
              class="wb-action wb-open"
              @click="openOnDesktop(row)"
            >
              <el-icon><Monitor /></el-icon>
              {{ bt('mwOpenOnDesktop') }}
            </button>
          </article>
        </li>
      </ul>
      <p class="wb-note">{{ bt('mwEditOnDesktop') }}</p>
    </template>
  </div>
</template>

<script setup name="WorkbenchDepartures" lang="ts">
import type { TagProps } from 'element-plus';
import { Monitor, Refresh } from '@element-plus/icons-vue';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import type { DepartureVO } from '@/api/boxhilltravel_manager/departure/types';
import { listDeparture } from '@/api/boxhilltravel_manager/departure';
import { listTour } from '@/api/boxhilltravel_manager/tour';
import { fetchAllPages } from '@/views/boxhilltravel_manager/order/orderView';
import type { UpcomingDeparture } from './workbenchData';
import { canDo, useWorkbench } from './useWorkbench';
import { seatsLeft, UPCOMING_DAYS, upcomingDepartures } from './workbenchData';

const DEPARTURE_PAGE = '/boxhilltravel_manager/departure';

const { bt, shortDate, longDate, daysLeftText } = useWorkbench();
const router = useRouter();

const today = new Date();
const rows = ref<UpcomingDeparture[]>([]);
const loading = ref(false);
const error = ref(false);

/** The desktop departures page, when this user has it (it is added with the menu permissions). */
const desktopPath = computed(() => router.getRoutes().some(route => route.path === DEPARTURE_PAGE));

const STATUS_LABELS: Record<number, string> = { 1: 'available', 2: 'full', 3: 'ended', 4: 'cancelled' };
const statusLabel = (status?: number) => (status && STATUS_LABELS[status] ? bt(STATUS_LABELS[status]) : '-');
const statusType = (status?: number): TagProps['type'] =>
  status === 1 ? 'success' : status === 2 ? 'warning' : 'info';

const loadTourNames = async (): Promise<Map<string, string>> => {
  if (!canDo('tours')) return new Map();
  try {
    const { rows: tours } = await fetchAllPages(
      async (pageNum, pageSize) => (await listTour({ pageNum, pageSize } as any)).data,
      { maxRows: 2000 }
    );
    return new Map(tours.map(tour => [String(tour.id), tour.name]));
  } catch {
    return new Map(); // names are a nice-to-have: show "Tour #id"
  }
};

const load = async () => {
  if (!canDo('departures')) return;
  loading.value = true;
  error.value = false;
  try {
    // The departure list has no date filter: read all and keep the next 60 days
    const [departures, names] = await Promise.all([
      fetchAllPages<DepartureVO & { tourId?: string | number }>(
        async (pageNum, pageSize) => (await listDeparture({ pageNum, pageSize })).data,
        { maxRows: 5000 }
      ),
      loadTourNames()
    ]);
    rows.value = upcomingDepartures(departures.rows, names, today);
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
};

const openOnDesktop = (row: UpcomingDeparture) =>
  router.push({
    path: DEPARTURE_PAGE,
    query: { tourId: String(row.tourId), ...(row.tourName ? { tourName: row.tourName } : {}) }
  });

onMounted(load);
</script>

<style lang="scss" scoped>
@use './workbench.scss';

.wb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.wb-date {
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 64px;
  min-height: 56px;
  border-radius: 12px;
  background: rgba(64, 158, 255, 0.12);
  color: var(--el-color-primary);

  strong {
    font-size: 15px;
  }

  small {
    font-size: 11px;
    color: var(--wb-muted);

    &.urgent {
      color: var(--el-color-danger);
      font-weight: 600;
    }
  }
}

.wb-dep-main {
  flex: 1;
  min-width: 0;
}

.wb-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--wb-line);

  > div {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }

  span {
    font-size: 12px;
    color: var(--wb-muted);
  }

  strong {
    font-size: 18px;
    font-variant-numeric: tabular-nums;

    small {
      font-size: 13px;
      font-weight: 400;
      color: var(--wb-muted);
    }

    &.low {
      color: var(--el-color-danger);
    }
  }
}

.wb-open {
  width: 100%;
  margin-top: 12px;
}
</style>
