<template>
  <div class="p-2 page-shell te-page">
    <!-- Header -->
    <el-card shadow="never" class="te-header">
      <div class="te-header-row">
        <div class="te-header-main">
          <el-button link type="primary" icon="ArrowLeft" @click="goBack">{{ bt('teBackToTours') }}</el-button>
          <div class="te-header-title">
            <h2>{{ savedForm.name || (isNew ? bt('teNewTour') : '…') }}</h2>
            <div class="te-header-sub">
              <span v-if="savedForm.code" class="te-code">{{ savedForm.code }}</span>
              <el-tag v-if="!isNew" size="small" :type="savedForm.status === 1 ? 'success' : 'info'" disable-transitions>
                {{ savedForm.status === 1 ? bt('published') : bt('draft') }}
              </el-tag>
              <span v-if="savedForm.durationDays" class="te-muted">{{ bt('teNDays', { n: savedForm.durationDays }) }}</span>
              <span v-if="savedForm.countryNames?.length" class="te-muted">· {{ savedForm.countryNames.join(', ') }}</span>
            </div>
          </div>
        </div>
        <div class="te-header-actions">
          <el-dropdown v-if="!isNew" trigger="click" @command="openOldPage">
            <el-button>{{ bt('teOldPages') }}<el-icon class="el-icon--right"><ArrowDown /></el-icon></el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="itinerary">{{ bt('itineraries') }}</el-dropdown-item>
                <el-dropdown-item command="departure">{{ bt('departures') }}</el-dropdown-item>
                <el-dropdown-item command="serviceItem">{{ bt('serviceItems') }}</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
          <el-button type="primary" :disabled="!detailsDirty" :loading="saving" @click="saveDetails" v-if="canSaveDetails">
            {{ isNew ? bt('teCreateTour') : bt('teSaveDetails') }}
          </el-button>
        </div>
      </div>
      <!-- Read-only: where this tour shows on the website. Changed only in the Featured tours / Hot Deals lists. -->
      <div v-if="!isNew && placementsLoaded && !placementsFailed" class="te-website">
        <span class="te-website-label">{{ bt('wpOnWebsite') }}:</span>
        <template v-if="websiteTags.length">
          <el-tag v-for="tag in websiteTags" :key="tag.key" size="small" :type="tag.type" :effect="tag.hidden ? 'plain' : 'light'" disable-transitions>{{ bt(tag.labelKey, tag.named) }}</el-tag>
        </template>
        <span v-else class="te-muted">{{ bt('wpNotOnAnyList') }}</span>
        <span class="te-website-links">
          <el-button link type="primary" size="small" @click="openPage(LIST_PAGES.featured)">{{ bt('wpOpenFeaturedList') }}</el-button>
          <el-button link type="primary" size="small" @click="openPage(LIST_PAGES.hot)">{{ bt('wpOpenHotList') }}</el-button>
        </span>
        <span class="te-muted te-small">{{ bt('wpReadOnlyHint') }}</span>
      </div>
    </el-card>

    <div class="te-body">
      <!-- Section navigation -->
      <nav class="te-nav" :aria-label="bt('teSections')">
        <template v-for="group in navGroups" :key="group.key">
          <div class="te-nav-group">
            <span>{{ group.label }}</span>
            <el-tooltip :content="group.tip" placement="right" :show-after="200">
              <el-icon class="te-nav-help"><QuestionFilled /></el-icon>
            </el-tooltip>
          </div>
          <button
            v-for="item in group.items"
            :key="item.key"
            type="button"
            class="te-nav-item"
            :class="{ 'is-active': section === item.key, 'is-disabled': item.disabled }"
            :disabled="item.disabled"
            :title="item.disabled ? bt('teSaveTourFirst') : ''"
            @click="goSection(item.key)"
          >
            <el-icon><component :is="item.icon" /></el-icon>
            <span class="te-nav-label">{{ item.label }}</span>
            <span v-if="item.count !== undefined" class="te-nav-count">{{ item.count }}</span>
            <span v-if="item.dirty" class="te-nav-dot" :title="bt('teUnsaved')"></span>
          </button>
        </template>
      </nav>

      <!-- Content -->
      <div class="te-content" v-loading="loading">
        <!-- Tour details: one form across four sections, saved together -->
        <el-form ref="tourFormRef" :model="form" :rules="rules" label-position="top" class="te-details-form">
          <el-card v-show="section === 'basic'" shadow="never" class="te-section">
            <template #header><div class="te-section-head"><h3>{{ bt('teBasicInfo') }}</h3><span class="te-muted te-small">{{ bt('teSavedWithDetails') }}</span></div></template>
            <div class="te-grid te-grid--3">
              <el-form-item :label="bt('tourName')" prop="name" class="te-span-2">
                <el-input v-model="form.name" :placeholder="bt('enterTourName')" />
              </el-form-item>
              <el-form-item :label="bt('tourCodeUnique')" prop="code">
                <el-input v-model="form.code" :placeholder="bt('enterUniqueTourCode')" />
              </el-form-item>
              <el-form-item :label="bt('description')" prop="description" class="te-span-3">
                <el-input v-model="form.description" type="textarea" :autosize="{ minRows: 3, maxRows: 10 }" :placeholder="bt('enterContent')" />
              </el-form-item>
              <el-form-item :label="bt('durationDays')" prop="durationDays">
                <el-input-number v-model="form.durationDays" :min="1" controls-position="right" style="width: 100%" />
              </el-form-item>
              <el-form-item :label="bt('minAge')" prop="minAge">
                <el-input-number v-model="form.minAge" :min="0" controls-position="right" style="width: 100%" />
              </el-form-item>
              <el-form-item :label="bt('tag')" prop="collectionTag">
                <el-select v-model="form.collectionTag" :placeholder="bt('noTag')" clearable style="width: 100%">
                  <el-option :label="bt('noTag')" value="" />
                  <el-option v-for="dict in holidays_tour_collection" :key="dict.value" :label="dict.label" :value="dict.value" />
                </el-select>
              </el-form-item>
              <el-form-item :label="bt('travelStyle')" prop="travelStyle">
                <el-select v-model="form.travelStyle" :placeholder="bt('selectTravelStyle')" style="width: 100%">
                  <el-option v-for="dict in holidays_tour_travel_style" :key="dict.value" :label="dict.label" :value="parseInt(dict.value)" />
                </el-select>
              </el-form-item>
              <el-form-item :label="bt('serviceLevel')" prop="serviceLevel">
                <el-select v-model="form.serviceLevel" :placeholder="bt('selectServiceLevel')" style="width: 100%">
                  <el-option v-for="dict in holidays_tour_service_level" :key="dict.value" :label="dict.label" :value="parseInt(dict.value)" />
                </el-select>
              </el-form-item>
              <el-form-item :label="bt('physicalRating')" prop="physicalRating">
                <el-select v-model="form.physicalRating" :placeholder="bt('selectPhysicalRating')" style="width: 100%">
                  <el-option v-for="dict in holidays_tour_physical_rating" :key="dict.value" :label="dict.label" :value="parseInt(dict.value)" />
                </el-select>
              </el-form-item>
              <el-form-item :label="bt('tourType')" prop="tripType">
                <el-select v-model="form.tripType" :placeholder="bt('selectTourType')" style="width: 100%">
                  <el-option v-for="dict in holidays_tour_trip_type" :key="dict.value" :label="dict.label" :value="parseInt(dict.value)" />
                </el-select>
              </el-form-item>
              <el-form-item :label="bt('latestArrivalTime')" prop="latestArrivalTime">
                <el-time-picker v-model="form.latestArrivalTime" value-format="HH:mm:ss" :placeholder="bt('selectLatestArrivalTime')" style="width: 100%" />
              </el-form-item>
              <el-form-item :label="bt('earliestLeaveTime')" prop="earliestDepartureTime">
                <el-time-picker v-model="form.earliestDepartureTime" value-format="HH:mm:ss" :placeholder="bt('selectEarliestLeaveTime')" style="width: 100%" />
              </el-form-item>
              <el-form-item :label="bt('notes')" prop="notes" class="te-span-3">
                <el-input v-model="form.notes" type="textarea" :autosize="{ minRows: 2, maxRows: 8 }" :placeholder="bt('enterContent')" />
              </el-form-item>
            </div>
          </el-card>

          <el-card v-show="section === 'price'" shadow="never" class="te-section">
            <template #header><div class="te-section-head"><h3>{{ bt('tePrice') }}</h3><span class="te-muted te-small">{{ bt('teSavedWithDetails') }}</span></div></template>
            <p class="te-hint">{{ bt('tePriceHint') }}</p>
            <div class="te-grid te-grid--4">
              <el-form-item :label="bt('currency')" prop="currency">
                <el-select v-model="form.currency" :placeholder="bt('selectCurrency')" style="width: 100%">
                  <el-option v-for="dict in holidays_currency_unit" :key="dict.value" :label="dict.label" :value="dict.value" />
                </el-select>
              </el-form-item>
              <el-form-item :label="bt('basePrice')" prop="basePrice">
                <el-input-number v-model="form.basePrice" :min="0" controls-position="right" style="width: 100%" />
              </el-form-item>
              <el-form-item :label="bt('salePrice')" prop="salePrice">
                <el-input-number v-model="form.salePrice" :min="0" controls-position="right" style="width: 100%" />
              </el-form-item>
              <el-form-item :label="bt('singleSupplement')" prop="singleSupplement">
                <el-input-number v-model="form.singleSupplement" :min="0" :precision="2" :step="0.01" controls-position="right" style="width: 100%" />
              </el-form-item>
              <el-form-item :label="bt('cancellationPolicy')" prop="cancellationPolicyCode">
                <el-select v-model="form.cancellationPolicyCode" clearable :placeholder="bt('cancellationPolicyDefault')" style="width: 100%">
                  <el-option v-for="item in cancellationPolicyOptions" :key="item.value" :label="item.label" :value="item.value" />
                </el-select>
              </el-form-item>
            </div>
            <p class="te-hint">{{ bt('cancellationPolicyHint') }}</p>
            <div v-if="!isNew" class="te-callout">
              <span>{{ bt('tePriceDeparturesNote') }}</span>
              <el-button link type="primary" @click="goSection('departures')">{{ bt('teGoToDepartures') }} →</el-button>
            </div>
          </el-card>

          <el-card v-show="section === 'photos'" shadow="never" class="te-section te-photo-section">
            <template #header><div class="te-section-head"><h3>{{ bt('tePhotos') }}</h3><span class="te-muted te-small">{{ bt('teSavedWithDetails') }}</span></div></template>
            <div class="te-photo-grid">
              <el-form-item :label="bt('coverImageUrl')" prop="coverImage">
                <image-upload v-model="form.coverImage" :limit="1" />
                <div class="el-upload__tip">{{ bt('teCoverTip') }}</div>
              </el-form-item>
              <el-form-item :label="bt('mapUrl')" prop="mapImage">
                <image-upload v-model="form.mapImage" :limit="1" />
              </el-form-item>
            </div>
            <el-form-item :label="bt('galleryImages')" prop="images">
              <image-upload v-model="form.images" :limit="9" />
              <div class="el-upload__tip">{{ bt('galleryImagesTip') }}</div>
            </el-form-item>
          </el-card>

          <el-card v-show="section === 'seo'" shadow="never" class="te-section">
            <template #header><div class="te-section-head"><h3>{{ bt('teVisibilitySeo') }}</h3><span class="te-muted te-small">{{ bt('teSavedWithDetails') }}</span></div></template>
            <div class="te-grid te-grid--3">
              <el-form-item :label="bt('publishStatus')" prop="status">
                <el-switch v-if="canSaveDetails" v-model="form.status" :active-value="1" :inactive-value="0" :active-text="bt('published')" :inactive-text="bt('draft')" inline-prompt style="--el-switch-on-color: var(--el-color-success)" />
                <el-tag v-else size="small" :type="form.status === 1 ? 'success' : 'info'" disable-transitions>{{ form.status === 1 ? bt('published') : bt('draft') }}</el-tag>
              </el-form-item>
              <el-form-item :label="bt('sortOrder')" prop="sortOrder" class="te-span-2">
                <div class="te-inline">
                  <el-input-number v-model="form.sortOrder" :min="0" :step="1" step-strictly controls-position="right" />
                  <span class="te-muted te-small">{{ bt('sortOrderTip') }}</span>
                </div>
              </el-form-item>
              <el-form-item :label="bt('seoTitle')" prop="seoTitle" class="te-span-3">
                <el-input v-model="form.seoTitle" :placeholder="bt('enterSeoTitle')" maxlength="255" show-word-limit />
              </el-form-item>
              <el-form-item :label="bt('seoDescription')" prop="seoDescription" class="te-span-3">
                <el-input v-model="form.seoDescription" type="textarea" :autosize="{ minRows: 2, maxRows: 6 }" :placeholder="bt('enterContent')" maxlength="1000" show-word-limit />
              </el-form-item>
              <el-form-item :label="bt('seoKeywords')" prop="seoKeywords" class="te-span-3">
                <el-input v-model="form.seoKeywords" :placeholder="bt('enterSeoKeywords')" />
              </el-form-item>
            </div>
            <el-collapse class="te-advanced">
              <el-collapse-item :title="bt('teAdvanced')" name="adv">
                <el-form-item :label="bt('deletedAt')" prop="deletedAt">
                  <el-date-picker v-model="form.deletedAt" clearable type="datetime" value-format="YYYY-MM-DD HH:mm:ss" :placeholder="bt('selectDeletedAt')" />
                  <span class="te-muted te-small te-ml">{{ bt('teDeletedAtTip') }}</span>
                </el-form-item>
              </el-collapse-item>
            </el-collapse>
          </el-card>
        </el-form>

        <!-- Tour content: each row saves on its own -->
        <template v-if="tourId">
          <el-card v-show="section === 'itinerary'" shadow="never" class="te-section">
            <template #header><div class="te-section-head"><h3>{{ bt('teItinerary') }}</h3><span class="te-muted te-small">{{ bt('teSavedPerItem') }}</span></div></template>
            <itinerary-section ref="itineraryRef" :tour-id="tourId" :duration-days="savedForm.durationDays" @dirty="(v: boolean) => (contentDirty.itinerary = v)" @changed="refreshTourSummary" />
          </el-card>
          <el-card v-show="section === 'departures'" shadow="never" class="te-section">
            <template #header><div class="te-section-head"><h3>{{ bt('teDepartures') }}</h3><span class="te-muted te-small">{{ bt('teSavedPerItem') }}</span></div></template>
            <departure-section
              ref="departureRef"
              :tour-id="tourId"
              :duration-days="savedForm.durationDays"
              :base-price="savedForm.basePrice"
              :sale-price="savedForm.salePrice"
              :currency="savedForm.currency"
              @dirty="(v: boolean) => (contentDirty.departures = v)"
            />
          </el-card>
          <el-card v-show="section === 'services'" shadow="never" class="te-section">
            <template #header><div class="te-section-head"><h3>{{ bt('teIncludedExcluded') }}</h3><span class="te-muted te-small">{{ bt('teSavedPerItem') }}</span></div></template>
            <service-item-section ref="serviceRef" :tour-id="tourId" @dirty="(v: boolean) => (contentDirty.services = v)" />
          </el-card>
        </template>
      </div>
    </div>

    <!-- Unsaved tour details bar -->
    <transition name="el-fade-in">
      <div v-if="showSavebar" class="te-savebar">
        <el-icon class="te-warn"><WarningFilled /></el-icon>
        <span>{{ bt('teUnsavedIn', { sections: dirtyDetailLabels.join(', ') }) }}</span>
        <span class="te-savebar-actions">
          <el-button @click="discardDetails">{{ bt('teDiscard') }}</el-button>
          <el-button v-if="canSaveDetails" type="primary" :loading="saving" @click="saveDetails">{{ isNew ? bt('teCreateTour') : bt('teSaveDetails') }}</el-button>
        </span>
      </div>
    </transition>
  </div>
</template>

<script setup name="TourEditor" lang="ts">
import { useBoxhillI18n } from '../useBoxhillI18n';
import { addTour, getTour, listTour, updateTour } from '@/api/boxhilltravel_manager/tour';
import { listTour_itinerary } from '@/api/boxhilltravel_manager/tour_itinerary';
import { listDeparture } from '@/api/boxhilltravel_manager/departure';
import { listTour_service_item } from '@/api/boxhilltravel_manager/tour_service_item';
import type { TourForm, TourVO } from '@/api/boxhilltravel_manager/tour/types';
import ItinerarySection from './components/ItinerarySection.vue';
import DepartureSection from './components/DepartureSection.vue';
import ServiceItemSection from './components/ServiceItemSection.vue';
import { snapshotOf } from './editorUtils';
import { useTourPlacements } from '../website_placements/useTourPlacements';
import { LIST_PAGES } from '../websitePlacements';
import { useMenuNav } from '../useMenuNav';
import { checkPermi } from '@/utils/permission';
import { useDict } from '@/utils/dict';
import modal from '@/plugins/modal';
import tab from '@/plugins/tab';
import { isNavigationFailure, onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router';
import { findMenuPathByComponent, TOUR_LIST_COMPONENT, usePermissionStore } from '@/store/modules/permission';
import { useTagsViewStore } from '@/store/modules/tagsView';

type SectionKey = 'basic' | 'price' | 'photos' | 'seo' | 'itinerary' | 'departures' | 'services';

const { bt } = useBoxhillI18n();
const route = useRoute();
const router = useRouter();
const {
  holidays_currency_unit,
  holidays_tour_collection,
  holidays_tour_physical_rating,
  holidays_tour_service_level,
  holidays_tour_trip_type,
  holidays_tour_travel_style
} = toRefs<any>(
  useDict(
    'holidays_currency_unit',
    'holidays_tour_collection',
    'holidays_tour_physical_rating',
    'holidays_tour_service_level',
    'holidays_tour_trip_type',
    'holidays_tour_travel_style'
  )
);

/** Known CancellationPolicy codes (boxhilltravel-core). Blank means "use the current standard
 * policy" - the same behaviour every tour already has today. */
const cancellationPolicyOptions = computed(() => [
  { label: bt('cancellationPolicyCurrent'), value: 'STD-2026-12-10' },
  { label: bt('cancellationPolicyLegacy'), value: 'STD-2025-12-05' }
]);

/* Tour detail fields and the section each one lives in */
const SECTION_FIELDS: Record<'basic' | 'price' | 'photos' | 'seo', (keyof TourForm)[]> = {
  basic: [
    'code',
    'name',
    'description',
    'durationDays',
    'travelStyle',
    'serviceLevel',
    'physicalRating',
    'tripType',
    'collectionTag',
    'minAge',
    'latestArrivalTime',
    'earliestDepartureTime',
    'notes'
  ],
  price: ['currency', 'basePrice', 'salePrice', 'singleSupplement', 'cancellationPolicyCode'],
  photos: ['coverImage', 'mapImage', 'images'],
  seo: ['status', 'sortOrder', 'seoTitle', 'seoDescription', 'seoKeywords', 'deletedAt']
};
const ALL_FIELDS = Object.values(SECTION_FIELDS).flat();

const tourId = ref<string | number | undefined>((route.query.tourId as string) || undefined);
const isNew = computed(() => !tourId.value);
/** Creating a tour needs tour:add, saving an existing one needs tour:edit (same strings as the backend) */
const canSaveDetails = computed(() => checkPermi([isNew.value ? 'boxhilltravel_manager:tour:add' : 'boxhilltravel_manager:tour:edit']));
const loading = ref(false);
const saving = ref(false);
const tourFormRef = ref<ElFormInstance>();
const itineraryRef = ref<InstanceType<typeof ItinerarySection>>();
const departureRef = ref<InstanceType<typeof DepartureSection>>();
const serviceRef = ref<InstanceType<typeof ServiceItemSection>>();

const pickFields = (source: Partial<TourVO>): TourForm => {
  const out: Record<string, unknown> = {};
  ALL_FIELDS.forEach((key) => (out[key] = (source as any)[key] ?? undefined));
  return out as TourForm;
};
const emptyTour = (): TourForm => ({ ...pickFields({}), status: 0, sortOrder: 0, currency: 'USD' });

const form = ref<TourForm>(emptyTour());
const savedForm = ref<Partial<TourVO>>({});
const savedSnapshot = ref<Record<string, string>>({});
const contentDirty = reactive({ itinerary: false, departures: false, services: false });
const counts = reactive<{ days?: number; departures?: number; services?: number }>({});

const takeSnapshot = () => {
  const snap: Record<string, string> = {};
  ALL_FIELDS.forEach((key) => (snap[key] = snapshotOf(normalise(form.value[key]))));
  savedSnapshot.value = snap;
};
/** treat '', null and undefined the same so opening a field doesn't count as a change */
const normalise = (value: unknown) => (value === '' || value === null ? undefined : value);
const sectionDirty = (key: keyof typeof SECTION_FIELDS) =>
  SECTION_FIELDS[key].some((field) => snapshotOf(normalise(form.value[field])) !== savedSnapshot.value[field]);

const detailsDirty = computed(() => isNew.value || (Object.keys(SECTION_FIELDS) as (keyof typeof SECTION_FIELDS)[]).some(sectionDirty));

const rules = {
  code: [{ required: true, message: bt('tourCodeRequired'), trigger: 'blur' }],
  name: [{ required: true, message: bt('tourNameRequired'), trigger: 'blur' }],
  durationDays: [{ required: true, message: bt('durationDaysRequired'), trigger: 'change' }],
  travelStyle: [{ required: true, message: bt('travelStyleRequired'), trigger: 'change' }],
  serviceLevel: [{ required: true, message: bt('serviceLevelRequired'), trigger: 'change' }],
  physicalRating: [{ required: true, message: bt('physicalRatingRequired'), trigger: 'change' }],
  tripType: [{ required: true, message: bt('tourTypeRequired'), trigger: 'change' }],
  basePrice: [{ required: true, message: bt('basePriceRequired'), trigger: 'change' }],
  salePrice: [{ required: true, message: bt('salePriceRequired'), trigger: 'change' }],
  status: [{ required: true, message: bt('publishStatus'), trigger: 'change' }]
};

/* ---------- navigation ---------- */
const validSections: SectionKey[] = ['basic', 'price', 'photos', 'seo', 'itinerary', 'departures', 'services'];
const initialSection = String(route.query.section || 'basic') as SectionKey;
const section = ref<SectionKey>(validSections.includes(initialSection) ? initialSection : 'basic');

type NavItem = { key: SectionKey; label: string; icon: string; dirty: boolean; disabled?: boolean; count?: number };
const navGroups = computed<{ key: string; label: string; tip: string; items: NavItem[] }[]>(() => [
  {
    key: 'details',
    label: bt('teTourDetails'),
    tip: bt('teTourDetailsTip'),
    items: [
      { key: 'basic' as SectionKey, label: bt('teBasicInfo'), icon: 'Document', dirty: !isNew.value && sectionDirty('basic') },
      { key: 'price' as SectionKey, label: bt('tePrice'), icon: 'PriceTag', dirty: !isNew.value && sectionDirty('price') },
      { key: 'photos' as SectionKey, label: bt('tePhotos'), icon: 'Picture', dirty: !isNew.value && sectionDirty('photos') },
      { key: 'seo' as SectionKey, label: bt('teVisibilitySeo'), icon: 'View', dirty: !isNew.value && sectionDirty('seo') }
    ]
  },
  {
    key: 'content',
    label: bt('teTourContent'),
    tip: bt('teTourContentTip'),
    items: [
      { key: 'itinerary' as SectionKey, label: bt('teItinerary'), icon: 'MapLocation', dirty: contentDirty.itinerary, disabled: isNew.value, count: counts.days },
      { key: 'departures' as SectionKey, label: bt('teDepartures'), icon: 'Calendar', dirty: contentDirty.departures, disabled: isNew.value, count: counts.departures },
      { key: 'services' as SectionKey, label: bt('teIncludedExcluded'), icon: 'Tickets', dirty: contentDirty.services, disabled: isNew.value, count: counts.services }
    ]
  }
]);

const goSection = (key: SectionKey) => {
  section.value = key;
  // keep the section in the address so Refresh / a shared link opens the same place
  router.replace({ query: { ...route.query, section: key } });
};

/* ---------- loading / saving ---------- */
const loadTour = async () => {
  if (!tourId.value) {
    form.value = emptyTour();
    savedForm.value = {};
    takeSnapshot();
    return;
  }
  loading.value = true;
  try {
    const res = await getTour(tourId.value);
    savedForm.value = res.data || {};
    form.value = pickFields(res.data || {});
    takeSnapshot();
  } finally {
    loading.value = false;
  }
};

/** Countries / day count etc. in the header come from the backend; refresh after itinerary changes */
const refreshTourSummary = async () => {
  if (!tourId.value) return;
  const res = await getTour(tourId.value);
  savedForm.value = { ...savedForm.value, countryNames: res.data?.countryNames };
};

const firstInvalidSection = (fields: Record<string, unknown>) => {
  const names = Object.keys(fields);
  return (Object.keys(SECTION_FIELDS) as (keyof typeof SECTION_FIELDS)[]).find((key) => SECTION_FIELDS[key].some((f) => names.includes(f as string)));
};

const saveDetails = async () => {
  try {
    await tourFormRef.value?.validate();
  } catch (invalid: any) {
    const target = invalid && typeof invalid === 'object' ? firstInvalidSection(invalid) : undefined;
    if (target) goSection(target);
    modal.msgWarning(bt('teFixRequired'));
    return;
  }
  saving.value = true;
  try {
    if (tourId.value) {
      await updateTour({ ...form.value, id: tourId.value });
    } else {
      await addTour(form.value);
      // the add endpoint returns no id: find the new tour by its unique code
      const res = await listTour({ code: form.value.code, pageNum: 1, pageSize: 1 });
      const created = res.data?.rows?.[0];
      if (created) {
        tourId.value = created.id;
        await router.replace({ query: { tourId: String(created.id), section: 'itinerary' } });
        section.value = 'itinerary';
      }
    }
    modal.msgSuccess(bt('teSaved'));
    await loadTour();
  } finally {
    saving.value = false;
  }
};

const discardDetails = () => {
  if (isNew.value) {
    form.value = emptyTour();
    return;
  }
  form.value = pickFields(savedForm.value);
  tourFormRef.value?.clearValidate();
};

/* ---------- unsaved-changes protection ---------- */
const dirtyDetailLabels = computed(() => {
  if (isNew.value) return [bt('teNewTour')];
  const labels: Record<string, string> = { basic: bt('teBasicInfo'), price: bt('tePrice'), photos: bt('tePhotos'), seo: bt('teVisibilitySeo') };
  return (Object.keys(SECTION_FIELDS) as (keyof typeof SECTION_FIELDS)[]).filter(sectionDirty).map((key) => labels[key]);
});
/** A blank new tour doesn't nag; the bar appears once something is typed */
const showSavebar = computed(() => (isNew.value ? !!(form.value.name || form.value.code) : detailsDirty.value));
const allDirtyLabels = computed(() => {
  const list = detailsDirty.value ? [...dirtyDetailLabels.value] : [];
  if (contentDirty.itinerary) list.push(bt('teItinerary'));
  if (contentDirty.departures) list.push(bt('teDepartures'));
  if (contentDirty.services) list.push(bt('teIncludedExcluded'));
  return list;
});
const hasUnsaved = computed(() => allDirtyLabels.value.length > 0 && !(isNew.value && !form.value.name && !form.value.code));

onBeforeRouteLeave(async (to) => {
  // switching sections only changes the query of this same page
  if (to.path === route.path) return true;
  return confirmLeave();
});

const confirmLeave = async () => {
  if (!hasUnsaved.value) return true;
  try {
    await ElMessageBox.confirm(bt('teLeaveConfirm', { sections: allDirtyLabels.value.join(', ') }), bt('teUnsavedTitle'), {
      confirmButtonText: bt('teLeaveWithoutSaving'),
      cancelButtonText: bt('teStay'),
      type: 'warning'
    });
    return true;
  } catch {
    return false;
  }
};

/** The editor tab is reused when another tour is opened from the list (same path, different ?tourId) */
onBeforeRouteUpdate(async (to) => {
  const nextId = (to.query.tourId as string) || undefined;
  if (String(nextId ?? '') === String(tourId.value ?? '')) return true;
  if (!(await confirmLeave())) return false;
  tourId.value = nextId;
  contentDirty.itinerary = contentDirty.departures = contentDirty.services = false;
  const nextSection = String(to.query.section || 'basic') as SectionKey;
  section.value = validSections.includes(nextSection) ? nextSection : 'basic';
  await loadTour();
  loadCounts();
  return true;
});

const beforeUnload = (event: BeforeUnloadEvent) => {
  if (!hasUnsaved.value) return;
  event.preventDefault();
  event.returnValue = '';
};

/* ---------- misc ---------- */
/**
 * Back to the Tours list. The list's path comes from the backend menu (it differs between
 * environments), so never hard-code it: use the page that opened the editor, else look the list
 * up by its component. The editor tab is closed once we have actually left (the unsaved-changes
 * prompt may keep us here).
 */
const goBack = async () => {
  const editorView = router.currentRoute.value;
  const back = (window.history.state?.back as string | undefined) || '';
  const backResolved = back ? router.resolve(back) : undefined;
  const backUsable = !!backResolved && backResolved.path !== route.path && backResolved.matched.length > 0 &&
    // the catch-all route is the 404 page
    !backResolved.matched.some((m) => m.path.includes(':pathMatch')) &&
    !backResolved.path.startsWith('/redirect');
  const target = backUsable ? back : findMenuPathByComponent(usePermissionStore().getSidebarRoutes(), TOUR_LIST_COMPONENT) || '/index';
  const failure = await router.push(target);
  if (!isNavigationFailure(failure)) {
    useTagsViewStore().delView(editorView);
  }
};

const openOldPage = (command: string) => {
  const query = { tourId: tourId.value, tourName: savedForm.value.name };
  if (command === 'itinerary') tab.openPage('/boxhilltravel_manager/tour_itinerary', bt('text006') + savedForm.value.name, query);
  if (command === 'departure') tab.openPage('/boxhilltravel_manager/departure', bt('text002') + savedForm.value.name, query);
  if (command === 'serviceItem') tab.openPage('/boxhilltravel_manager/tour_service_item', bt('text003') + savedForm.value.name, query);
};

/** Counts in the navigation (cheap: total only) */
const loadCounts = async () => {
  if (!tourId.value) return;
  const q = { tourId: tourId.value, pageNum: 1, pageSize: 1 };
  const [d, p, s] = await Promise.all([listTour_itinerary(q), listDeparture(q), listTour_service_item(q)]);
  counts.days = d.data?.total;
  counts.departures = p.data?.total;
  counts.services = s.data?.total;
};

watch(
  () => [section.value, tourId.value],
  () => loadCounts()
);

// Where the tour shows on the website (read-only)
const { load: loadPlacements, loaded: placementsLoaded, failed: placementsFailed, tagsFor } = useTourPlacements();
const { openPage } = useMenuNav();
const websiteTags = computed(() => (tourId.value ? tagsFor(tourId.value, savedForm.value.status) : []));
watch(() => [tourId.value, savedForm.value.status], () => {
  if (tourId.value) loadPlacements();
});

onMounted(async () => {
  window.addEventListener('beforeunload', beforeUnload);
  await loadTour();
  loadCounts();
});
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload));

defineExpose({ itineraryRef, departureRef, serviceRef });
</script>

<style lang="scss" src="./tourEditor.scss"></style>
