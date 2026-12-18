<template>
  <div class="p-2 page-shell te-page de-page">
    <!-- Header -->
    <el-card shadow="never" class="te-header">
      <div class="te-header-row">
        <div class="te-header-main">
          <el-button link type="primary" icon="ArrowLeft" @click="goBack">{{ bt('deBackToDestinations') }}</el-button>
          <div class="te-header-title de-header-title">
            <img v-if="flag?.image" class="de-flag de-flag--lg" :src="flag.image" :alt="saved.nameEn" />
            <span v-else-if="flag?.code" class="de-flag de-flag--lg de-flag--code">{{ flag.code }}</span>
            <div>
              <h2>{{ saved.nameEn || saved.name || '…' }}</h2>
              <div class="te-header-sub">
                <span v-if="saved.name && saved.name !== saved.nameEn" class="te-muted">{{ saved.name }}</span>
                <span v-if="continentName" class="te-muted">· {{ continentName }}</span>
                <el-tag size="small" :type="Number(saved.status) === 1 ? 'success' : 'info'" disable-transitions>
                  {{ Number(saved.status) === 1 ? bt('deShownOnWebsite') : bt('deHiddenOnWebsite') }}
                </el-tag>
                <el-tag v-if="pageContentState" size="small" effect="plain" :type="pageContentState.type" disable-transitions>{{ bt('dePageContent') }}: {{ pageContentState.label }}</el-tag>
              </div>
            </div>
          </div>
        </div>
        <div class="te-header-actions">
          <el-dropdown trigger="click" @command="openOldPage">
            <el-button>{{ bt('teOldPages') }}<el-icon class="el-icon--right"><ArrowDown /></el-icon></el-button>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="list">{{ bt('deOldDestinationList') }}</el-dropdown-item>
                <el-dropdown-item command="pageContent">{{ bt('deOldPageContent') }}</el-dropdown-item>
                <el-dropdown-item command="tags">{{ bt('deOldTags') }}</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
          <el-button v-hasPermi="['boxhilltravel_manager:destination:edit']" type="primary" :disabled="!detailsDirty" :loading="saving" @click="saveDetails">
            {{ bt('deSaveDetails') }}
          </el-button>
        </div>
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
            :class="{ 'is-active': section === item.key }"
            @click="goSection(item.key)"
          >
            <el-icon><component :is="item.icon" /></el-icon>
            <span class="te-nav-label">{{ item.label }}</span>
            <el-icon v-if="item.locked" class="de-nav-lock" :title="bt('dePcPausedTitle')"><View /></el-icon>
            <span v-if="item.count !== undefined" class="te-nav-count">{{ item.count }}</span>
            <span v-if="item.dirty" class="te-nav-dot" :title="bt('teUnsaved')"></span>
          </button>
        </template>
      </nav>

      <!-- Content -->
      <div v-loading="loading" class="te-content">
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" class="te-details-form">
          <el-card v-show="section === 'basic'" shadow="never" class="te-section">
            <template #header><div class="te-section-head"><h3>{{ bt('teBasicInfo') }}</h3><span class="te-muted te-small">{{ bt('deSavedWithDetails') }}</span></div></template>
            <div class="te-grid te-grid--3">
              <el-form-item :label="bt('englishName')" prop="nameEn">
                <el-input v-model="form.nameEn" :placeholder="bt('enterDestinationEnglishName')" />
                <div class="de-field-tip">{{ bt('deNameEnTip') }}</div>
              </el-form-item>
              <el-form-item :label="bt('destinationName')" prop="name">
                <el-input v-model="form.name" :placeholder="bt('enterDestinationName')" />
                <div class="de-field-tip">{{ bt('deNameTip') }}</div>
              </el-form-item>
              <el-form-item :label="bt('continent')" prop="parentId">
                <el-select v-model="form.parentId" filterable style="width: 100%">
                  <el-option v-for="c in continents" :key="c.id" :label="c.nameEn || c.name" :value="c.id" />
                </el-select>
              </el-form-item>
              <el-form-item :label="bt('deTagline')" prop="description" class="te-span-3">
                <el-input v-model="form.description" type="textarea" :autosize="{ minRows: 2, maxRows: 6 }" :placeholder="bt('enterDescription')" />
                <div class="de-field-tip">{{ bt('deTaglineTip') }}</div>
              </el-form-item>
            </div>
            <el-collapse class="te-advanced">
              <el-collapse-item :title="bt('teAdvanced')" name="adv">
                <el-form-item :label="bt('level')" prop="level">
                  <el-radio-group v-model="form.level">
                    <el-radio-button :value="1">{{ bt('continent') }}</el-radio-button>
                    <el-radio-button :value="2">{{ bt('country') }}</el-radio-button>
                    <el-radio-button :value="3">{{ bt('city') }}</el-radio-button>
                  </el-radio-group>
                  <span class="te-muted te-small te-ml">{{ bt('deLevelTip') }}</span>
                </el-form-item>
              </el-collapse-item>
            </el-collapse>
          </el-card>

          <el-card v-show="section === 'photo'" shadow="never" class="te-section te-photo-section">
            <template #header><div class="te-section-head"><h3>{{ bt('deCoverPhoto') }}</h3><span class="te-muted te-small">{{ bt('deSavedWithDetails') }}</span></div></template>
            <el-form-item :label="bt('coverImage')" prop="image">
              <image-upload v-model="form.image" :limit="1" />
              <div class="el-upload__tip">{{ bt('deCoverTip') }}</div>
            </el-form-item>
          </el-card>

          <el-card v-show="section === 'visibility'" shadow="never" class="te-section">
            <template #header><div class="te-section-head"><h3>{{ bt('deVisibility') }}</h3><span class="te-muted te-small">{{ bt('deSavedWithDetails') }}</span></div></template>
            <div class="te-grid te-grid--3">
              <el-form-item :label="bt('deOnWebsite')" prop="status">
                <el-switch
                  v-if="canEditDestination"
                  v-model="form.status"
                  :active-value="1"
                  :inactive-value="0"
                  :active-text="bt('deShown')"
                  :inactive-text="bt('deHidden')"
                  inline-prompt
                  style="--el-switch-on-color: var(--el-color-success)"
                />
                <el-tag v-else size="small" :type="form.status === 1 ? 'success' : 'info'" disable-transitions>{{ form.status === 1 ? bt('deShown') : bt('deHidden') }}</el-tag>
              </el-form-item>
              <el-form-item :label="bt('sortOrder')" prop="sort" class="te-span-2">
                <div class="te-inline">
                  <el-input-number v-model="form.sort" controls-position="right" />
                  <span class="te-muted te-small">{{ bt('deSortTip') }}</span>
                </div>
              </el-form-item>
            </div>
            <p class="te-hint">{{ bt('deNoSeoFields') }}</p>
          </el-card>
        </el-form>

        <template v-if="destinationId && saved.id">
          <el-card v-show="section === 'pageContent'" shadow="never" class="te-section">
            <template #header><div class="te-section-head"><h3>{{ bt('dePageContent') }}</h3><span class="te-muted te-small">{{ bt('deReadOnly') }}</span></div></template>
            <page-content-section
              :destination-id="destinationId"
              :country-name="saved.name || ''"
              :country-name-en="saved.nameEn"
              @loaded="(v) => (pageContent = v)"
              @open-old-page="openOldPage('pageContent')"
            />
          </el-card>
          <el-card v-show="section === 'tags'" shadow="never" class="te-section">
            <template #header><div class="te-section-head"><h3>{{ bt('deTags') }}</h3><span class="te-muted te-small">{{ bt('teSavedPerItem') }}</span></div></template>
            <tag-section :destination-id="destinationId" @count="(n: number) => (counts.tags = n)" />
          </el-card>
          <el-card v-show="section === 'cities'" shadow="never" class="te-section">
            <template #header><div class="te-section-head"><h3>{{ bt('deCities') }}</h3><span class="te-muted te-small">{{ bt('teSavedPerItem') }}</span></div></template>
            <city-section :destination-id="destinationId" @count="(n: number) => (counts.cities = n)" />
          </el-card>
          <el-card v-show="section === 'tours'" shadow="never" class="te-section">
            <template #header><div class="te-section-head"><h3>{{ bt('deTours') }}</h3><span class="te-muted te-small">{{ bt('deReadOnly') }}</span></div></template>
            <tour-section :country-name="saved.name || ''" @count="(n: number) => (counts.tours = n)" />
          </el-card>
        </template>
      </div>
    </div>

    <!-- Unsaved details bar -->
    <transition name="el-fade-in">
      <div v-if="detailsDirty" class="te-savebar">
        <el-icon class="te-warn"><WarningFilled /></el-icon>
        <span>{{ bt('teUnsavedIn', { sections: dirtyLabels.join(', ') }) }}</span>
        <span class="te-savebar-actions">
          <el-button @click="discard">{{ bt('teDiscard') }}</el-button>
          <el-button v-hasPermi="['boxhilltravel_manager:destination:edit']" type="primary" :loading="saving" @click="saveDetails">{{ bt('deSaveDetails') }}</el-button>
        </span>
      </div>
    </transition>
  </div>
</template>

<script setup name="DestinationEditor" lang="ts">
import { useBoxhillI18n } from '../useBoxhillI18n';
import { getDestination, listDestination, updateDestination } from '@/api/boxhilltravel_manager/destination';
import type { DestinationForm, DestinationVO } from '@/api/boxhilltravel_manager/destination/types';
import type { DestinationPageContentVO } from '@/api/boxhilltravel_manager/destination_page_content/types';
import PageContentSection from './components/PageContentSection.vue';
import TagSection from './components/TagSection.vue';
import CitySection from './components/CitySection.vue';
import TourSection from './components/TourSection.vue';
import { snapshotOf } from '../tour_editor/editorUtils';
import { checkPermi } from '@/utils/permission';
import { countryFlagsOf } from '../tour/countryFlag';
import modal from '@/plugins/modal';
import { isNavigationFailure, onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router';
import {
  DESTINATION_LIST_COMPONENT,
  DESTINATION_PAGE_CONTENT_COMPONENT,
  DESTINATION_TAG_COMPONENT,
  findMenuPathByComponent,
  usePermissionStore
} from '@/store/modules/permission';
import { useTagsViewStore } from '@/store/modules/tagsView';

type SectionKey = 'basic' | 'photo' | 'visibility' | 'pageContent' | 'tags' | 'cities' | 'tours';
type DetailSection = 'basic' | 'photo' | 'visibility';

const { bt } = useBoxhillI18n();
/** Staff without destination:edit see the status as a label, not a switch */
const canEditDestination = checkPermi(['boxhilltravel_manager:destination:edit']);
const route = useRoute();
const router = useRouter();

/* The destination record's fields (the same ones the old Destinations form edits) and where each lives */
const SECTION_FIELDS: Record<DetailSection, (keyof DestinationForm)[]> = {
  basic: ['nameEn', 'name', 'parentId', 'description', 'level'],
  photo: ['image'],
  visibility: ['status', 'sort']
};
const ALL_FIELDS = Object.values(SECTION_FIELDS).flat();

const destinationId = ref<string | number | undefined>((route.query.destinationId as string) || undefined);
const loading = ref(false);
const saving = ref(false);
const formRef = ref<ElFormInstance>();
const form = ref<DestinationForm>({});
const saved = ref<Partial<DestinationVO>>({});
const savedSnapshot = ref<Record<string, string>>({});
const continents = ref<DestinationVO[]>([]);
const pageContent = ref<DestinationPageContentVO | null | undefined>(undefined);
const counts = reactive<{ tags?: number; cities?: number; tours?: number }>({});

const rules = {
  name: [{ required: true, message: bt('destinationNameRequired'), trigger: 'blur' }],
  parentId: [{ required: true, message: bt('parentDestinationRequired'), trigger: 'change' }],
  level: [{ required: true, message: bt('levelRequired'), trigger: 'change' }],
  status: [{ required: true, message: bt('text004'), trigger: 'change' }]
};

const pickFields = (source: Partial<DestinationVO>): DestinationForm => {
  const out: Record<string, unknown> = {};
  ALL_FIELDS.forEach((key) => (out[key] = (source as any)[key] ?? undefined));
  return out as DestinationForm;
};
const normalise = (value: unknown) => (value === '' || value === null ? undefined : value);
const takeSnapshot = () => {
  const snap: Record<string, string> = {};
  ALL_FIELDS.forEach((key) => (snap[key] = snapshotOf(normalise(form.value[key]))));
  savedSnapshot.value = snap;
};
const sectionDirty = (key: DetailSection) => SECTION_FIELDS[key].some((f) => snapshotOf(normalise(form.value[f])) !== savedSnapshot.value[f]);
const sectionLabels = computed<Record<DetailSection, string>>(() => ({ basic: bt('teBasicInfo'), photo: bt('deCoverPhoto'), visibility: bt('deVisibility') }));
const dirtyLabels = computed(() => (Object.keys(SECTION_FIELDS) as DetailSection[]).filter(sectionDirty).map((k) => sectionLabels.value[k]));
const detailsDirty = computed(() => !!saved.value.id && dirtyLabels.value.length > 0);

const flag = computed(() => countryFlagsOf([saved.value.nameEn || saved.value.name || ''])[0]);
const continentName = computed(() => {
  const c = continents.value.find((x) => String(x.id) === String(saved.value.parentId));
  return c ? c.nameEn || c.name : '';
});
const pageContentState = computed(() => {
  if (pageContent.value === undefined) return undefined;
  if (!pageContent.value) return { label: bt('deNoPageContent'), type: 'info' as const };
  return Number(pageContent.value.status) === 1
    ? { label: bt('dePageContentPublished'), type: 'success' as const }
    : { label: bt('dePageContentDraft'), type: 'danger' as const };
});

/* ---------- navigation ---------- */
const validSections: SectionKey[] = ['basic', 'photo', 'visibility', 'pageContent', 'tags', 'cities', 'tours'];
const initialSection = String(route.query.section || 'basic') as SectionKey;
const section = ref<SectionKey>(validSections.includes(initialSection) ? initialSection : 'basic');

type NavItem = { key: SectionKey; label: string; icon: string; dirty?: boolean; count?: number; locked?: boolean };
const navGroups = computed<{ key: string; label: string; tip: string; items: NavItem[] }[]>(() => [
  {
    key: 'details',
    label: bt('deCountryDetails'),
    tip: bt('deCountryDetailsTip'),
    items: [
      { key: 'basic', label: bt('teBasicInfo'), icon: 'Document', dirty: sectionDirty('basic') },
      { key: 'photo', label: bt('deCoverPhoto'), icon: 'Picture', dirty: sectionDirty('photo') },
      { key: 'visibility', label: bt('deVisibility'), icon: 'View', dirty: sectionDirty('visibility') }
    ]
  },
  {
    key: 'linked',
    label: bt('deLinked'),
    tip: bt('deLinkedTip'),
    items: [
      { key: 'pageContent', label: bt('dePageContent'), icon: 'Notebook', locked: true },
      { key: 'tags', label: bt('deTags'), icon: 'CollectionTag', count: counts.tags },
      { key: 'cities', label: bt('deCities'), icon: 'Location', count: counts.cities },
      { key: 'tours', label: bt('deTours'), icon: 'Suitcase', count: counts.tours }
    ]
  }
]);

const goSection = (key: SectionKey) => {
  section.value = key;
  router.replace({ query: { ...route.query, section: key } });
};

/* ---------- loading / saving ---------- */
const loadContinents = async () => {
  const res = await listDestination({ parentId: 0, pageNum: 1, pageSize: 1000 });
  continents.value = res.data?.rows || [];
};

const loadDestination = async () => {
  if (!destinationId.value) return;
  loading.value = true;
  try {
    const res = await getDestination(destinationId.value);
    saved.value = res.data || {};
    form.value = pickFields(res.data || {});
    takeSnapshot();
  } finally {
    loading.value = false;
  }
};

const firstInvalidSection = (fields: Record<string, unknown>) =>
  (Object.keys(SECTION_FIELDS) as DetailSection[]).find((key) => SECTION_FIELDS[key].some((f) => Object.keys(fields).includes(f as string)));

/** Saves the destination record only (the same endpoint and fields as the old Destinations form) */
const saveDetails = async () => {
  try {
    await formRef.value?.validate();
  } catch (invalid: any) {
    const target = invalid && typeof invalid === 'object' ? firstInvalidSection(invalid) : undefined;
    if (target) goSection(target);
    modal.msgWarning(bt('teFixRequired'));
    return;
  }
  saving.value = true;
  try {
    await updateDestination({ ...form.value, id: destinationId.value });
    modal.msgSuccess(bt('teSaved'));
    await loadDestination();
  } finally {
    saving.value = false;
  }
};

const discard = () => {
  form.value = pickFields(saved.value);
  formRef.value?.clearValidate();
};

/* ---------- unsaved-changes protection ---------- */
const confirmLeave = async () => {
  if (!detailsDirty.value) return true;
  try {
    await ElMessageBox.confirm(bt('teLeaveConfirm', { sections: dirtyLabels.value.join(', ') }), bt('teUnsavedTitle'), {
      confirmButtonText: bt('teLeaveWithoutSaving'),
      cancelButtonText: bt('teStay'),
      type: 'warning'
    });
    return true;
  } catch {
    return false;
  }
};

onBeforeRouteLeave(async (to) => (to.path === route.path ? true : confirmLeave()));

/** The editor tab is reused when another country is opened from the list */
onBeforeRouteUpdate(async (to) => {
  const nextId = (to.query.destinationId as string) || undefined;
  if (String(nextId ?? '') === String(destinationId.value ?? '')) return true;
  if (!(await confirmLeave())) return false;
  destinationId.value = nextId;
  pageContent.value = undefined;
  counts.tags = counts.cities = counts.tours = undefined;
  const nextSection = String(to.query.section || 'basic') as SectionKey;
  section.value = validSections.includes(nextSection) ? nextSection : 'basic';
  await loadDestination();
  return true;
});

const beforeUnload = (event: BeforeUnloadEvent) => {
  if (!detailsDirty.value) return;
  event.preventDefault();
  event.returnValue = '';
};

/* ---------- misc ---------- */
const sidebar = () => usePermissionStore().getSidebarRoutes();

/** Back to the Destinations list: the page that opened the editor, else the menu found by its component (paths differ per environment) */
const goBack = async () => {
  const editorView = router.currentRoute.value;
  const back = (window.history.state?.back as string | undefined) || '';
  const backResolved = back ? router.resolve(back) : undefined;
  const backUsable =
    !!backResolved &&
    backResolved.path !== route.path &&
    backResolved.matched.length > 0 &&
    !backResolved.matched.some((m) => m.path.includes(':pathMatch')) &&
    !backResolved.path.startsWith('/redirect');
  const target = backUsable ? back : findMenuPathByComponent(sidebar(), DESTINATION_LIST_COMPONENT) || '/index';
  const failure = await router.push(target);
  if (!isNavigationFailure(failure)) useTagsViewStore().delView(editorView);
};

/** The old pages are backend menus: find each by its component, never by a hard-coded path */
const openOldPage = (command: string) => {
  const component = { list: DESTINATION_LIST_COMPONENT, pageContent: DESTINATION_PAGE_CONTENT_COMPONENT, tags: DESTINATION_TAG_COMPONENT }[command];
  const path = component && findMenuPathByComponent(sidebar(), component);
  if (path) router.push(path);
  else modal.msgWarning(bt('deMenuNotFound'));
};

onMounted(async () => {
  window.addEventListener('beforeunload', beforeUnload);
  await Promise.all([loadContinents(), loadDestination()]);
});
onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload));
</script>

<style lang="scss" src="../tour_editor/tourEditor.scss"></style>
<style lang="scss" src="./destinationEditor.scss"></style>
