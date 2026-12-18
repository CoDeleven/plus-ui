<template>
  <div v-loading="loading" class="te-itinerary">
    <div class="te-list-toolbar">
      <div class="te-list-summary">
        <span>{{ bt('teDaysSummary', { days: days.length, activities: activityTotal }) }}</span>
        <el-tag v-if="durationDays && days.length !== durationDays" type="warning" size="small" disable-transitions>
          {{ bt('teDaysMismatch', { days: days.length, duration: durationDays }) }}
        </el-tag>
      </div>
      <div class="te-list-actions">
        <el-button link type="primary" @click="toggleAll">{{ allExpanded ? bt('teCollapseAll') : bt('teExpandAll') }}</el-button>
        <el-button type="primary" plain icon="Plus" :disabled="hasNewDay" @click="addDay" v-hasPermi="['boxhilltravel_manager:tour_itinerary:add']">
          {{ bt('teAddDay') }}
        </el-button>
      </div>
    </div>
    <p class="te-hint">{{ bt('teItineraryHint') }}</p>

    <el-empty v-if="!loading && !days.length" :image-size="72" :description="bt('teNoDays')" />

    <div
      v-for="(day, index) in days"
      :key="dayKey(day)"
      class="te-day"
      :class="{ 'is-open': isOpen(day), 'is-drop-target': dayDrag.overIndex.value === index && dayDrag.dragIndex.value !== index, 'is-unsaved': isDayDirty(day) }"
    >
      <div class="te-day-head" v-bind="dayDrag.itemProps(index, !!day.id && !dayDrafts[dayKey(day)])" @click="toggle(day)">
        <el-icon class="te-grip" :class="{ 'is-disabled': !day.id }" :title="bt('teDragToReorder')"><Rank /></el-icon>
        <span class="te-day-badge">{{ bt('teDayN', { n: day.dayNumber ?? index + 1 }) }}</span>
        <div class="te-day-title">
          <strong>{{ dayDrafts[dayKey(day)]?.title || day.title || bt('teUntitledDay') }}</strong>
          <span class="te-day-route">
            <template v-if="dayRoute(day)">{{ dayRoute(day) }}</template>
          </span>
        </div>
        <div class="te-day-meta">
          <el-tag v-for="meal in mealLabels(day.meals)" :key="meal" size="small" type="info" effect="plain" disable-transitions>{{ meal }}</el-tag>
          <span class="te-count" :title="bt('teActivities')">{{ bt('teActivityCount', { n: (activities[String(day.id)] || []).length }) }}</span>
          <el-tag v-if="isDayDirty(day)" size="small" type="warning" disable-transitions>{{ bt('teUnsaved') }}</el-tag>
        </div>
        <div class="te-day-tools" @click.stop>
          <el-tooltip :content="bt('teMoveUp')" placement="top" :show-after="400">
            <el-button link icon="ArrowUp" :disabled="index === 0 || !day.id" @click="moveDay(index, index - 1)" />
          </el-tooltip>
          <el-tooltip :content="bt('teMoveDown')" placement="top" :show-after="400">
            <el-button link icon="ArrowDown" :disabled="index === days.length - 1 || !day.id || !days[index + 1]?.id" @click="moveDay(index, index + 1)" />
          </el-tooltip>
          <el-button link type="primary" @click="editDay(day)" v-hasPermi="['boxhilltravel_manager:tour_itinerary:edit']">{{ bt('edit') }}</el-button>
          <el-button link type="danger" @click="removeDay(day, index)" v-hasPermi="['boxhilltravel_manager:tour_itinerary:remove']">{{ bt('delete') }}</el-button>
          <el-icon class="te-chevron"><ArrowRight /></el-icon>
        </div>
      </div>

      <div v-if="isOpen(day)" class="te-day-body">
        <!-- Day details: read view or inline form -->
        <div v-if="dayDrafts[dayKey(day)]" class="te-inline-form">
          <el-form :ref="(el: any) => setDayFormRef(dayKey(day), el)" :model="dayDrafts[dayKey(day)]" :rules="dayRules" label-position="top">
            <div class="te-grid te-grid--3">
              <el-form-item :label="bt('title')" prop="title" class="te-span-3">
                <el-input v-model="dayDrafts[dayKey(day)].title" :placeholder="bt('enterTitle')" maxlength="255" />
              </el-form-item>
              <el-form-item :label="bt('fromDestination')" prop="fromDestinationId">
                <destination-select v-model="dayDrafts[dayKey(day)].fromDestinationId" :placeholder="bt('selectFromDestination')" />
              </el-form-item>
              <el-form-item :label="bt('toDestination')" prop="toDestinationId">
                <destination-select v-model="dayDrafts[dayKey(day)].toDestinationId" :placeholder="bt('selectToDestination')" />
              </el-form-item>
              <el-form-item :label="bt('mealsBld')">
                <el-checkbox-group v-model="dayDrafts[dayKey(day)].mealList">
                  <el-checkbox v-for="dict in dining" :key="dict.value" :value="dict.value">{{ dict.label }}</el-checkbox>
                </el-checkbox-group>
              </el-form-item>
              <el-form-item :label="bt('description')" prop="description" class="te-span-3">
                <el-input v-model="dayDrafts[dayKey(day)].description" type="textarea" :autosize="{ minRows: 3, maxRows: 10 }" :placeholder="bt('enterContent')" />
              </el-form-item>
            </div>
          </el-form>
          <div class="te-inline-actions">
            <el-button v-if="checkPermi([day.id ? 'boxhilltravel_manager:tour_itinerary:edit' : 'boxhilltravel_manager:tour_itinerary:add'])" type="primary" :loading="savingKey === dayKey(day)" @click="saveDay(day)">{{ day.id ? bt('teSaveDay') : bt('teAddThisDay') }}</el-button>
            <el-button @click="cancelDay(day)">{{ bt('cancel') }}</el-button>
          </div>
        </div>
        <div v-else class="te-day-desc">
          <p v-if="day.description">{{ day.description }}</p>
          <p v-else class="te-muted">{{ bt('teNoDescription') }}</p>
        </div>

        <!-- Activities of this day -->
        <div v-if="day.id" class="te-activities">
          <div class="te-subhead">
            <span>{{ bt('teActivities') }}</span>
            <el-button link type="primary" icon="Plus" @click="addActivity(day)" v-hasPermi="['boxhilltravel_manager:tour_itinerary_activity:add']">{{ bt('addActivity') }}</el-button>
          </div>
          <p v-if="!(activities[String(day.id)] || []).length && !newActivityFor(day)" class="te-muted te-small">{{ bt('teNoActivities') }}</p>
          <template v-for="(act, aIndex) in activityRows(day)" :key="activityKey(act)">
            <div
              v-if="!actDrafts[activityKey(act)]"
              class="te-activity"
              :class="{ 'is-drop-target': activityDrag(day).overIndex.value === aIndex && activityDrag(day).dragIndex.value !== aIndex }"
              v-bind="activityDrag(day).itemProps(aIndex, !!act.id)"
            >
              <el-icon class="te-grip" :title="bt('teDragToReorder')"><Rank /></el-icon>
              <span class="te-activity-icon">
                <activity-icon-glyph v-if="findActivityIcon(act.activityIcon)" :value="act.activityIcon" />
                <el-tooltip v-else-if="act.activityIcon" :content="bt('teIconNotShown')" placement="top">
                  <el-icon class="te-warn"><WarningFilled /></el-icon>
                </el-tooltip>
              </span>
              <div class="te-activity-text">
                <strong>{{ act.title }}</strong>
                <span class="te-muted te-ellipsis">{{ act.description }}</span>
              </div>
              <div class="te-activity-tags">
                <el-tag v-for="tag in parseSubtitleValues(act.subtitle)" :key="tag" size="small" type="info" disable-transitions>{{ tag }}</el-tag>
                <el-tag v-if="Number(act.showInPreview) === 1" size="small" type="success" effect="plain" disable-transitions>{{ bt('teInPreview') }}</el-tag>
              </div>
              <div class="te-row-tools">
                <el-button link type="primary" @click="editActivity(act)" v-hasPermi="['boxhilltravel_manager:tour_itinerary_activity:edit']">{{ bt('edit') }}</el-button>
                <el-button link type="danger" @click="removeActivity(day, act)" v-hasPermi="['boxhilltravel_manager:tour_itinerary_activity:remove']">{{ bt('delete') }}</el-button>
              </div>
            </div>
            <div v-else class="te-inline-form te-inline-form--nested">
              <el-form :ref="(el: any) => setActFormRef(activityKey(act), el)" :model="actDrafts[activityKey(act)]" :rules="activityRules" label-position="top">
                <div class="te-grid te-grid--2">
                  <el-form-item :label="bt('title')" prop="title">
                    <el-input v-model="actDrafts[activityKey(act)].title" :placeholder="bt('enterTitle')" />
                  </el-form-item>
                  <el-form-item :label="bt('activityIcon')" prop="activityIcon">
                    <activity-icon-select v-model="actDrafts[activityKey(act)].activityIcon" />
                  </el-form-item>
                  <el-form-item :label="bt('description')" prop="description" class="te-span-2">
                    <el-input v-model="actDrafts[activityKey(act)].description" type="textarea" :autosize="{ minRows: 2, maxRows: 8 }" :placeholder="bt('enterContent')" />
                  </el-form-item>
                  <el-form-item :label="bt('subtitles')">
                    <el-select
                      v-model="actDrafts[activityKey(act)].subtitleList"
                      multiple
                      filterable
                      allow-create
                      default-first-option
                      :reserve-keyword="false"
                      :placeholder="bt('enterSubtitle')"
                      style="width: 100%"
                    />
                  </el-form-item>
                  <el-form-item :label="bt('showInPreview')">
                    <el-switch v-model="actDrafts[activityKey(act)].showInPreview" :active-value="1" :inactive-value="0" />
                    <span class="te-muted te-small te-ml">{{ bt('teShowInPreviewTip') }}</span>
                  </el-form-item>
                </div>
              </el-form>
              <div class="te-inline-actions">
                <el-button
                  v-if="checkPermi([act.id ? 'boxhilltravel_manager:tour_itinerary_activity:edit' : 'boxhilltravel_manager:tour_itinerary_activity:add'])"
                  type="primary"
                  :loading="savingKey === activityKey(act)"
                  @click="saveActivity(day, act)"
                >{{ act.id ? bt('teSaveActivity') : bt('addActivity') }}</el-button>
                <el-button @click="cancelActivity(day, act)">{{ bt('cancel') }}</el-button>
              </div>
            </div>
          </template>
        </div>
        <p v-else class="te-muted te-small">{{ bt('teSaveDayFirst') }}</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { addTour_itinerary, delTour_itinerary, listTour_itinerary, updateTour_itinerary } from '@/api/boxhilltravel_manager/tour_itinerary';
import type { Tour_itineraryVO } from '@/api/boxhilltravel_manager/tour_itinerary/types';
import {
  addTour_itinerary_activity,
  delTour_itinerary_activity,
  listTour_itinerary_activity,
  updateTour_itinerary_activity
} from '@/api/boxhilltravel_manager/tour_itinerary_activity';
import type { Tour_itinerary_activityVO } from '@/api/boxhilltravel_manager/tour_itinerary_activity/types';
import ActivityIconGlyph from '../../tour_itinerary_activity/components/ActivityIconGlyph.vue';
import ActivityIconSelect from '../../tour_itinerary_activity/components/ActivityIconSelect.vue';
import { findActivityIcon } from '../../tour_itinerary_activity/components/activityIcons';
import DestinationSelect from './DestinationSelect.vue';
import { useDragSort } from '../useDragSort';
import { moveItem, parseMealValues, parseSubtitleValues, snapshotOf, stringifyMealValues, stringifySubtitleValues } from '../editorUtils';
import { useDict } from '@/utils/dict';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';

type DayRow = Partial<Tour_itineraryVO> & { fromDestination?: string; toDestination?: string; tmpKey?: string };
type ActivityRow = Partial<Tour_itinerary_activityVO> & { tmpKey?: string };
type DayDraft = {
  title?: string;
  description?: string;
  fromDestinationId?: string | number;
  toDestinationId?: string | number;
  mealList: string[];
};
type ActivityDraft = {
  title?: string;
  description?: string;
  activityIcon?: string;
  subtitleList: string[];
  showInPreview: number;
};

const props = defineProps<{ tourId: string | number; durationDays?: number }>();
const emit = defineEmits<{ (e: 'dirty', value: boolean): void; (e: 'changed'): void }>();

const { bt } = useBoxhillI18n();
const { dining } = toRefs<any>(useDict('dining'));

const loading = ref(false);
const savingKey = ref<string>();
const days = ref<DayRow[]>([]);
const activities = ref<Record<string, ActivityRow[]>>({});
const openKeys = ref<Set<string>>(new Set());
const dayDrafts = reactive<Record<string, DayDraft>>({});
const dayOriginals: Record<string, string> = {};
const actDrafts = reactive<Record<string, ActivityDraft>>({});
const actOriginals: Record<string, string> = {};
const dayFormRefs: Record<string, ElFormInstance | undefined> = {};
const actFormRefs: Record<string, ElFormInstance | undefined> = {};
const newActivities = ref<Record<string, ActivityRow | undefined>>({});
let tmpSeq = 0;

const dayRules = { title: [{ required: true, message: bt('titleRequired'), trigger: 'blur' }] };
const activityRules = {
  title: [{ required: true, message: bt('titleRequired'), trigger: 'blur' }],
  description: [{ required: true, message: bt('descriptionRequired'), trigger: 'blur' }]
};

const dayKey = (day: DayRow) => (day.id ? `d${day.id}` : day.tmpKey!);
const activityKey = (act: ActivityRow) => (act.id ? `a${act.id}` : act.tmpKey!);
const setDayFormRef = (key: string, el: ElFormInstance | undefined) => (dayFormRefs[key] = el);
const setActFormRef = (key: string, el: ElFormInstance | undefined) => (actFormRefs[key] = el);

const activityTotal = computed(() => Object.values(activities.value).reduce((sum, list) => sum + list.length, 0));
const hasNewDay = computed(() => days.value.some((day) => !day.id));
const isOpen = (day: DayRow) => openKeys.value.has(dayKey(day));
const allExpanded = computed(() => days.value.length > 0 && days.value.every(isOpen));

const toggle = (day: DayRow) => {
  const next = new Set(openKeys.value);
  next.has(dayKey(day)) ? next.delete(dayKey(day)) : next.add(dayKey(day));
  openKeys.value = next;
};
const open = (day: DayRow) => (openKeys.value = new Set([...openKeys.value, dayKey(day)]));
const toggleAll = () => {
  openKeys.value = allExpanded.value ? new Set() : new Set(days.value.map(dayKey));
};

const mealLabels = (meals?: string) =>
  parseMealValues(meals).map((value) => (dining.value || []).find((d: DictDataOption) => String(d.value) === value)?.label || value);

const dayRoute = (day: DayRow) => {
  const from = day.fromDestination;
  const to = day.toDestination;
  if (from && to && from !== to) return `${from} → ${to}`;
  return to || from || '';
};

/* ---------- loading ---------- */
const sortDays = (list: DayRow[]) => list.toSorted((a, b) => (a.dayNumber ?? 0) - (b.dayNumber ?? 0) || Number(a.id) - Number(b.id));
const sortActivities = (list: ActivityRow[]) => list.toSorted((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || Number(a.id) - Number(b.id));

const load = async () => {
  loading.value = true;
  try {
    const [dayRes, actRes] = await Promise.all([
      listTour_itinerary({ tourId: props.tourId, pageNum: 1, pageSize: 1000 }),
      listTour_itinerary_activity({ tourId: props.tourId, pageNum: 1, pageSize: 5000 })
    ]);
    const unsavedNew = days.value.filter((day) => !day.id);
    days.value = [...sortDays(dayRes.data?.rows || []), ...unsavedNew];
    const grouped: Record<string, ActivityRow[]> = {};
    (actRes.data?.rows || []).forEach((act) => {
      (grouped[String(act.itineraryId)] ||= []).push(act);
    });
    Object.keys(grouped).forEach((key) => (grouped[key] = sortActivities(grouped[key])));
    activities.value = grouped;
  } finally {
    loading.value = false;
  }
};

/* ---------- days ---------- */
const draftFromDay = (day: DayRow): DayDraft => ({
  title: day.title,
  description: day.description,
  fromDestinationId: day.fromDestinationId || undefined,
  toDestinationId: day.toDestinationId || undefined,
  mealList: parseMealValues(day.meals)
});

const editDay = (day: DayRow) => {
  const key = dayKey(day);
  if (!dayDrafts[key]) {
    dayDrafts[key] = draftFromDay(day);
    dayOriginals[key] = snapshotOf(dayDrafts[key]);
    setTimeout(() => dayDrafts[key] && (dayOriginals[key] = snapshotOf(dayDrafts[key])));
  }
  open(day);
};

const isDayDirty = (day: DayRow) => {
  const key = dayKey(day);
  if (!dayDrafts[key]) return false;
  return !day.id || snapshotOf(dayDrafts[key]) !== dayOriginals[key];
};

const addDay = () => {
  const last = days.value[days.value.length - 1];
  const day: DayRow = { tmpKey: `new-day-${++tmpSeq}`, dayNumber: (last?.dayNumber ?? days.value.length) + 1, tourId: props.tourId };
  days.value = [...days.value, day];
  dayDrafts[day.tmpKey!] = {
    title: undefined,
    description: undefined,
    fromDestinationId: last?.toDestinationId || undefined,
    toDestinationId: undefined,
    mealList: []
  };
  dayOriginals[day.tmpKey!] = snapshotOf(dayDrafts[day.tmpKey!]);
  open(day);
};

const dropDraft = (key: string) => {
  delete dayDrafts[key];
  delete dayOriginals[key];
};

const cancelDay = (day: DayRow) => {
  const key = dayKey(day);
  dropDraft(key);
  if (!day.id) days.value = days.value.filter((d) => d !== day);
};

const saveDay = async (day: DayRow) => {
  const key = dayKey(day);
  const valid = await dayFormRefs[key]?.validate().catch(() => false);
  if (!valid) return;
  const draft = dayDrafts[key];
  savingKey.value = key;
  try {
    const payload = {
      id: day.id,
      tourId: props.tourId,
      dayNumber: day.dayNumber,
      title: draft.title,
      description: draft.description,
      fromDestinationId: draft.fromDestinationId,
      toDestinationId: draft.toDestinationId,
      meals: stringifyMealValues(draft.mealList)
    };
    if (day.id) await updateTour_itinerary(payload);
    else await addTour_itinerary(payload);
    dropDraft(key);
    if (!day.id) days.value = days.value.filter((d) => d !== day);
    modal.msgSuccess(bt('teSaved'));
    await load();
    // keep the saved day open
    const saved = day.id ? day : days.value.find((d) => d.dayNumber === payload.dayNumber && d.title === payload.title);
    if (saved) open(saved);
    emit('changed');
  } finally {
    savingKey.value = undefined;
  }
};

/** Re-number days 1..n in their current order and save only the ones that changed */
const persistDayNumbers = async (ordered: DayRow[]) => {
  const changed: DayRow[] = [];
  ordered.forEach((day, i) => {
    if (day.id && day.dayNumber !== i + 1) {
      day.dayNumber = i + 1;
      changed.push(day);
    }
  });
  await Promise.all(
    changed.map((day) =>
      updateTour_itinerary({
        id: day.id,
        tourId: props.tourId,
        dayNumber: day.dayNumber,
        title: day.title,
        description: day.description,
        fromDestinationId: day.fromDestinationId,
        toDestinationId: day.toDestinationId,
        meals: day.meals
      })
    )
  );
  return changed.length;
};

const moveDay = async (from: number, to: number) => {
  if (!days.value[from]?.id || !days.value[to]?.id) return;
  const ordered = moveItem(days.value, from, to);
  days.value = ordered;
  loading.value = true;
  try {
    const count = await persistDayNumbers(ordered.filter((d) => d.id));
    if (count) modal.msgSuccess(bt('teOrderSaved'));
    emit('changed');
  } catch {
    await load();
  } finally {
    loading.value = false;
  }
};
const dayDrag = useDragSort(moveDay);

const removeDay = async (day: DayRow, index: number) => {
  if (!day.id) {
    cancelDay(day);
    return;
  }
  const acts = activities.value[String(day.id)] || [];
  await modal.confirm(bt('teConfirmDeleteDay', { n: day.dayNumber ?? index + 1, title: day.title, count: acts.length }));
  loading.value = true;
  try {
    if (acts.length) await delTour_itinerary_activity(acts.map((a) => a.id!));
    await delTour_itinerary(day.id);
    dropDraft(dayKey(day));
    const rest = days.value.filter((d) => d !== day && d.id);
    await persistDayNumbers(rest);
    modal.msgSuccess(bt('deleteSuccess'));
    await load();
    emit('changed');
  } finally {
    loading.value = false;
  }
};

/* ---------- activities ---------- */
const newActivityFor = (day: DayRow) => newActivities.value[String(day.id)];
const activityRows = (day: DayRow): ActivityRow[] => {
  const list = activities.value[String(day.id)] || [];
  const extra = newActivityFor(day);
  return extra ? [...list, extra] : list;
};

const draftFromActivity = (act: ActivityRow): ActivityDraft => ({
  title: act.title,
  description: act.description,
  activityIcon: act.activityIcon || undefined,
  subtitleList: parseSubtitleValues(act.subtitle),
  showInPreview: act.showInPreview === undefined || act.showInPreview === null ? 1 : Number(act.showInPreview)
});

const editActivity = (act: ActivityRow) => {
  const key = activityKey(act);
  actDrafts[key] = draftFromActivity(act);
  actOriginals[key] = snapshotOf(actDrafts[key]);
  setTimeout(() => actDrafts[key] && (actOriginals[key] = snapshotOf(actDrafts[key])));
};

const addActivity = (day: DayRow) => {
  if (newActivityFor(day)) return;
  const act: ActivityRow = { tmpKey: `new-act-${++tmpSeq}`, itineraryId: day.id, tourId: props.tourId };
  newActivities.value = { ...newActivities.value, [String(day.id)]: act };
  editActivity(act);
  open(day);
};

const dropActDraft = (key: string) => {
  delete actDrafts[key];
  delete actOriginals[key];
};

const cancelActivity = (day: DayRow, act: ActivityRow) => {
  dropActDraft(activityKey(act));
  if (!act.id) newActivities.value = { ...newActivities.value, [String(day.id)]: undefined };
};

const saveActivity = async (day: DayRow, act: ActivityRow) => {
  const key = activityKey(act);
  const valid = await actFormRefs[key]?.validate().catch(() => false);
  if (!valid) return;
  const draft = actDrafts[key];
  const list = activities.value[String(day.id)] || [];
  savingKey.value = key;
  try {
    const payload = {
      id: act.id,
      itineraryId: day.id,
      tourId: props.tourId,
      title: draft.title,
      description: draft.description,
      activityIcon: draft.activityIcon,
      subtitle: stringifySubtitleValues(draft.subtitleList),
      sortOrder: act.id ? (act.sortOrder ?? list.indexOf(act) + 1) : (list[list.length - 1]?.sortOrder ?? list.length) + 1,
      showInPreview: draft.showInPreview
    };
    if (act.id) await updateTour_itinerary_activity(payload);
    else await addTour_itinerary_activity(payload);
    dropActDraft(key);
    if (!act.id) newActivities.value = { ...newActivities.value, [String(day.id)]: undefined };
    modal.msgSuccess(bt('teSaved'));
    await load();
  } finally {
    savingKey.value = undefined;
  }
};

const removeActivity = async (day: DayRow, act: ActivityRow) => {
  await modal.confirm(bt('teConfirmDeleteActivity', { title: act.title }));
  await delTour_itinerary_activity(act.id!);
  dropActDraft(activityKey(act));
  modal.msgSuccess(bt('deleteSuccess'));
  await load();
};

const activityDrags: Record<string, ReturnType<typeof useDragSort>> = {};
const activityDrag = (day: DayRow) =>
  (activityDrags[String(day.id)] ||= useDragSort(async (from, to) => {
    const list = activities.value[String(day.id)] || [];
    if (!list[from] || !list[to]) return;
    const ordered = moveItem(list, from, to);
    activities.value = { ...activities.value, [String(day.id)]: ordered };
    const changed = ordered.filter((act, i) => act.sortOrder !== i + 1);
    ordered.forEach((act, i) => (act.sortOrder = i + 1));
    try {
      await Promise.all(changed.map((act) => updateTour_itinerary_activity({ ...act, sortOrder: act.sortOrder } as any)));
      if (changed.length) modal.msgSuccess(bt('teOrderSaved'));
    } catch {
      await load();
    }
  }));

/* ---------- unsaved state ---------- */
const dirty = computed(() => {
  const dayDirty = Object.keys(dayDrafts).some((key) => {
    const day = days.value.find((d) => dayKey(d) === key);
    return !day?.id || snapshotOf(dayDrafts[key]) !== dayOriginals[key];
  });
  const actDirty = Object.keys(actDrafts).some((key) => key.startsWith('new-') || snapshotOf(actDrafts[key]) !== actOriginals[key]);
  return dayDirty || actDirty;
});
watch(dirty, (value) => emit('dirty', value), { immediate: true });

/** Drop every open editor (used by "Discard" when leaving the page) */
const discardAll = () => {
  Object.keys(dayDrafts).forEach(dropDraft);
  Object.keys(actDrafts).forEach(dropActDraft);
  days.value = days.value.filter((d) => d.id);
  newActivities.value = {};
};

watch(
  () => props.tourId,
  (id) => id && load(),
  { immediate: true }
);

defineExpose({ reload: load, discardAll });
</script>
