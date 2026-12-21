<template>
  <div class="tm-days">
    <div class="tm-days-toolbar">
      <span class="bht-cell-sub">{{ bt('tmDaysSummary', { days: days.length, activities: activityCount }) }}</span>
      <div class="tm-days-actions">
        <el-button v-if="days.length" link type="primary" @click="toggleAll">{{ allOpen ? bt('teCollapseAll') : bt('teExpandAll') }}</el-button>
        <el-button v-if="!disabled" type="primary" plain icon="Plus" size="small" @click="addDay">{{ bt('teAddDay') }}</el-button>
      </div>
    </div>
    <p v-if="!disabled" class="bht-cell-sub tm-hint">{{ bt('tmDaysHint') }}</p>
    <el-empty v-if="!days.length" :image-size="64" :description="bt('tmNoDays')" />

    <div
      v-for="(day, index) in days"
      :key="day.key"
      class="tm-day"
      :class="{ 'is-open': openKeys.has(day.key), 'is-drop-target': drag.overIndex.value === index && drag.dragIndex.value !== index }"
    >
      <div class="tm-day-head" v-bind="drag.itemProps(index, !disabled)" @click="toggle(day.key)">
        <el-icon v-if="!disabled" class="tm-grip" :title="bt('teDragToReorder')"><Rank /></el-icon>
        <span class="tm-day-badge">{{ bt('teDayN', { n: day.dayNumber }) }}</span>
        <span v-if="day.dayDate" class="tm-day-date">{{ formatDay(day.dayDate) }}</span>
        <strong class="tm-day-title">{{ day.title || bt('teUntitledDay') }}</strong>
        <span class="tm-day-meta">
          <el-tag v-for="meal in mealLabels(day.meals)" :key="meal" size="small" type="info" effect="plain" disable-transitions>{{ meal }}</el-tag>
          <span v-if="day.hotelName" class="bht-cell-sub">{{ day.hotelName }}</span>
          <span v-if="day.transport?.length" class="bht-cell-sub tm-day-leg" :title="legSummary(day)">{{ legSummary(day) }}</span>
        </span>
        <span v-if="!disabled" class="tm-day-tools" @click.stop>
          <el-tooltip :content="bt('teMoveUp')" placement="top" :show-after="400">
            <el-button link icon="ArrowUp" :disabled="index === 0" @click="move(index, index - 1)" />
          </el-tooltip>
          <el-tooltip :content="bt('teMoveDown')" placement="top" :show-after="400">
            <el-button link icon="ArrowDown" :disabled="index === days.length - 1" @click="move(index, index + 1)" />
          </el-tooltip>
          <el-button link type="primary" @click="duplicate(index)">{{ bt('tmDuplicate') }}</el-button>
          <el-button link type="danger" @click="remove(index)">{{ bt('delete') }}</el-button>
        </span>
        <el-icon class="tm-chevron"><ArrowRight /></el-icon>
      </div>

      <div v-if="openKeys.has(day.key)" class="tm-day-body">
        <el-form label-position="top" :disabled="disabled">
          <div class="tm-grid tm-grid--3">
            <el-form-item :label="bt('title')" required class="tm-span-3">
              <el-input v-model="day.title" maxlength="200" :placeholder="bt('enterTitle')" />
            </el-form-item>
            <el-form-item :label="bt('fromDestination')">
              <destination-select v-model="day.fromDestinationId" :placeholder="bt('selectFromDestination')" />
            </el-form-item>
            <el-form-item :label="bt('toDestination')">
              <destination-select v-model="day.toDestinationId" :placeholder="bt('selectToDestination')" />
            </el-form-item>
            <el-form-item :label="bt('mealsBld')">
              <el-checkbox-group :model-value="parseMealValues(day.meals)" @update:model-value="(v: any) => (day.meals = stringifyMealValues(v))">
                <el-checkbox v-for="dict in dining" :key="dict.value" :value="dict.value">{{ dict.label }}</el-checkbox>
              </el-checkbox-group>
            </el-form-item>
            <el-form-item :label="bt('description')" class="tm-span-3">
              <el-input v-model="day.description" type="textarea" :autosize="{ minRows: 3, maxRows: 10 }" :placeholder="bt('enterContent')" />
            </el-form-item>
            <el-form-item :label="bt('tmHotelName')" class="tm-span-2">
              <el-input v-model="day.hotelName" maxlength="200" :placeholder="bt('tmHotelNamePlaceholder')" @input="unlinkHotel(day)">
                <template v-if="!disabled && canPick" #append>
                  <el-button icon="Collection" @click="pickHotel(day)">{{ bt('rlFromLibrary') }}</el-button>
                </template>
              </el-input>
              <library-note v-if="!disabled" :linked="!!dayLib(day).hotelResourceId" :can-save="canSaveHotel && !!day.hotelName?.trim()" @save="saveHotel(day)" />
            </el-form-item>
            <el-form-item :label="bt('tmHotelLevelOverride')">
              <el-select v-model="day.hotelLevel" clearable :placeholder="bt('tmSameAsTrip')" style="width: 100%">
                <el-option v-for="level in HOTEL_LEVELS" :key="level" :label="hotelLevelLabel(level)" :value="level" />
              </el-select>
            </el-form-item>
            <el-form-item :label="bt('tmDayImage')" class="tm-span-3">
              <image-upload v-if="!disabled" v-model="day.imageUrl" :limit="1" :file-type="['webp', 'jpg', 'jpeg', 'png']" />
              <image-preview v-else-if="day.imageUrl" :src="day.imageUrl" :width="120" :height="80" />
              <span v-else class="bht-cell-sub">-</span>
            </el-form-item>
          </div>
        </el-form>

        <!-- Transport of the day (quote page route line) -->
        <div class="tm-transport">
          <div class="tm-subhead">
            <span>{{ bt('tmQTransport') }}</span>
            <el-button v-if="!disabled" link type="primary" icon="Plus" @click="addLeg(day)">{{ bt('tmQAddLeg') }}</el-button>
          </div>
          <p v-if="!day.transport?.length" class="bht-cell-sub">{{ bt('tmQNoTransport') }}</p>
          <div v-for="(leg, lIndex) in day.transport" :key="lIndex" class="tm-leg">
            <el-form label-position="top" :disabled="disabled" class="tm-leg-grid">
              <el-form-item :label="bt('tmQMode')">
                <el-select v-model="leg.mode" style="width: 100%">
                  <el-option v-for="mode in TRANSPORT_MODES" :key="mode" :label="bt(`tmQMode${mode}`)" :value="mode" />
                </el-select>
              </el-form-item>
              <el-form-item :label="bt('tmQNumber')">
                <el-input v-model="leg.number" maxlength="20" placeholder="G87" />
              </el-form-item>
              <el-form-item :label="bt('tmQFrom')" required>
                <el-input v-model="leg.from" maxlength="80" :placeholder="bt('tmQFromPlaceholder')" />
              </el-form-item>
              <el-form-item :label="bt('tmQTo')" required>
                <el-input v-model="leg.to" maxlength="80" :placeholder="bt('tmQToPlaceholder')" />
              </el-form-item>
              <el-form-item :label="bt('tmQDepart')">
                <el-time-select v-model="leg.departTime" start="00:00" step="00:05" end="23:55" format="HH:mm" :placeholder="'HH:mm'" style="width: 100%" />
              </el-form-item>
              <el-form-item :label="bt('tmQArrive')">
                <el-time-select v-model="leg.arriveTime" start="00:00" step="00:05" end="23:55" format="HH:mm" :placeholder="'HH:mm'" style="width: 100%" />
              </el-form-item>
              <el-form-item :label="bt('tmQClass')" class="tm-leg-span-2">
                <el-input v-model="leg.className" maxlength="80" :placeholder="bt('tmQClassPlaceholder')" />
              </el-form-item>
              <el-form-item :label="bt('tmQNote')" class="tm-leg-span-4">
                <el-input v-model="leg.note" maxlength="200" :placeholder="bt('tmQNotePlaceholder')" />
              </el-form-item>
            </el-form>
            <el-button v-if="!disabled" link type="danger" icon="Delete" class="tm-leg-delete" @click="day.transport?.splice(lIndex, 1)" />
          </div>
        </div>

        <div class="tm-activities">
          <div class="tm-subhead">
            <span>{{ bt('teActivities') }}</span>
            <span v-if="!disabled" class="tm-activity-adds">
              <template v-if="canPick">
                <el-button link type="primary" icon="Camera" @click="pickActivities(day, 'SIGHT')">{{ bt('rlAddSightBtn') }}</el-button>
                <el-button link type="primary" icon="Star" @click="pickActivities(day, 'EXPERIENCE')">{{ bt('rlAddExperienceBtn') }}</el-button>
              </template>
              <el-button link type="primary" icon="Plus" @click="addActivity(day)">{{ canPick ? bt('rlTypeActivity') : bt('addActivity') }}</el-button>
            </span>
          </div>
          <p v-if="!day.activities?.length" class="bht-cell-sub">{{ bt('teNoActivities') }}</p>
          <div v-for="(act, aIndex) in day.activities" :key="aIndex" class="tm-activity">
            <el-form label-position="top" :disabled="disabled" class="tm-grid tm-grid--2">
              <el-form-item :label="bt('title')" required>
                <el-input v-model="act.title" :placeholder="bt('enterTitle')" />
              </el-form-item>
              <el-form-item :label="bt('tmSubtitle')">
                <el-input v-model="act.subtitle" :placeholder="bt('enterSubtitle')" />
              </el-form-item>
              <el-form-item :label="bt('description')" class="tm-span-2">
                <el-input v-model="act.description" type="textarea" :autosize="{ minRows: 1, maxRows: 6 }" :placeholder="bt('enterContent')" />
              </el-form-item>
              <el-form-item :label="bt('tmQTip')" class="tm-span-2">
                <el-input v-model="act.tip" maxlength="200" show-word-limit :placeholder="bt('tmQTipPlaceholder')" />
              </el-form-item>
            </el-form>
            <library-note
              v-if="!disabled"
              :linked="!!(act as PickedActivity).resourceId"
              :can-save="(canSaveSight || canSaveExperience) && !!act.title?.trim()"
              :save-types="saveActivityTypes"
              @save="(type?: ResourceType) => saveActivity(day, act as PickedActivity, type)"
            />
            <span v-if="!disabled" class="tm-activity-tools">
              <el-button link icon="ArrowUp" :disabled="aIndex === 0" @click="moveActivity(day, aIndex, aIndex - 1)" />
              <el-button link icon="ArrowDown" :disabled="aIndex === (day.activities?.length || 0) - 1" @click="moveActivity(day, aIndex, aIndex + 1)" />
              <el-button link type="danger" icon="Delete" @click="day.activities?.splice(aIndex, 1)" />
            </span>
          </div>
        </div>
      </div>
    </div>
    <resource-picker ref="pickerRef" />
    <resource-edit-dialog ref="libraryRef" />
  </div>
</template>

<script setup lang="ts">
import modal from '@/plugins/modal';
import { useDict } from '@/utils/dict';
import DestinationSelect from '../../tour_editor/components/DestinationSelect.vue';
import { formatDay, moveItem, parseMealValues, stringifyMealValues } from '../../tour_editor/editorUtils';
import { useDragSort } from '../../tour_editor/useDragSort';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { type EditorDay, HOTEL_LEVELS, newDayKey } from '../tailorMade';
import { TRANSPORT_MODES } from '../quoteSections';
import { useTailorMadeLabels } from '../useTailorMadeLabels';
// Resource library (pick hotels / sights / experiences; the quote keeps a copy)
import type { ExperienceVO, HotelVO, PackageVO, ResourceType, RestaurantVO, SightVO } from '@/api/boxhilltravel_manager/resource/types';
import { checkPermi } from '@/utils/permission';
import LibraryNote from '../../resource_library/components/LibraryNote.vue';
import ResourceEditDialog from '../../resource_library/components/ResourceEditDialog.vue';
import ResourcePicker from '../../resource_library/components/ResourcePicker.vue';
import { PICK_PERMISSIONS, perm } from '../../resource_library/config';
import { type DayActivityType, type PickedActivity, activityToResource, firstOssId, hotelToResource, toDayActivity, toDayHotel } from '../../resource_library/snapshot';
import { placeIds, resolvePlace } from '../../resource_library/usePlace';

const props = defineProps<{ disabled?: boolean }>();
const days = defineModel<EditorDay[]>({ default: () => [] });
const emit = defineEmits<{ reordered: [] }>();

const { bt } = useBoxhillI18n();
const { hotelLevelLabel } = useTailorMadeLabels();
const { dining } = toRefs<any>(useDict('dining'));

const openKeys = ref<Set<string>>(new Set());
const allOpen = computed(() => days.value.length > 0 && days.value.every(day => openKeys.value.has(day.key)));
const activityCount = computed(() => days.value.reduce((sum, day) => sum + (day.activities?.length || 0), 0));

const toggle = (key: string) => {
  const next = new Set(openKeys.value);
  next.has(key) ? next.delete(key) : next.add(key);
  openKeys.value = next;
};
const toggleAll = () => (openKeys.value = allOpen.value ? new Set() : new Set(days.value.map(day => day.key)));

const mealLabels = (meals?: string) =>
  parseMealValues(meals).map(value => (dining.value || []).find((d: DictDataOption) => String(d.value) === value)?.label || value);

const changed = (next: EditorDay[]) => {
  days.value = next;
  emit('reordered');
};

const addDay = () => {
  const last = days.value[days.value.length - 1];
  const day: EditorDay = {
    key: newDayKey(),
    dayNumber: days.value.length + 1,
    title: '',
    meals: '[]',
    fromDestinationId: last?.toDestinationId,
    activities: []
  };
  changed([...days.value, day]);
  openKeys.value = new Set([...openKeys.value, day.key]);
};

const duplicate = (index: number) => {
  const source = days.value[index];
  const copy: EditorDay = { ...JSON.parse(JSON.stringify(source)), id: undefined, key: newDayKey() };
  const next = [...days.value];
  next.splice(index + 1, 0, copy);
  changed(next);
  openKeys.value = new Set([...openKeys.value, copy.key]);
};

const remove = async (index: number) => {
  const day = days.value[index];
  await modal.confirm(bt('tmConfirmDeleteDay', { n: day.dayNumber, title: day.title || bt('teUntitledDay') }));
  changed(days.value.filter((_, i) => i !== index));
};

const move = (from: number, to: number) => {
  if (props.disabled || to < 0 || to >= days.value.length) return;
  changed(moveItem(days.value, from, to));
};
const drag = useDragSort(move);

const addActivity = (day: EditorDay) => {
  day.activities = [...(day.activities || []), { title: '', subtitle: '', description: '', tip: '' }];
};
/** "Train G87 Beijing West → Xi'an North" for the day header */
const legSummary = (day: EditorDay) =>
  (day.transport || [])
    .map(leg => [bt(`tmQMode${leg.mode}`), leg.number, leg.from && leg.to ? `${leg.from} → ${leg.to}` : leg.from || leg.to].filter(Boolean).join(' '))
    .join(' · ');
/** A new leg starts where the day's route starts, by train */
const addLeg = (day: EditorDay) => {
  day.transport = [...(day.transport || []), { mode: 'TRAIN', number: '', className: '', from: '', to: '', departTime: null, arriveTime: null, note: '' }];
};
const moveActivity = (day: EditorDay, from: number, to: number) => {
  day.activities = moveItem(day.activities || [], from, to);
};

/** Opens the first day that has no title (used when a save is refused) */
const openFirstInvalid = () => {
  const bad = days.value.find(
    day => !day.title?.trim() || day.activities?.some(act => !act.title?.trim()) || day.transport?.some(leg => !leg.from?.trim() || !leg.to?.trim())
  );
  if (bad) openKeys.value = new Set([...openKeys.value, bad.key]);
};

/* ---------- Resource library ---------- */
const pickerRef = ref<InstanceType<typeof ResourcePicker>>();
const libraryRef = ref<InstanceType<typeof ResourceEditDialog>>();
const canPick = checkPermi(PICK_PERMISSIONS);
const canSaveHotel = checkPermi([perm('HOTEL', 'add')]);
const canSaveSight = checkPermi([perm('SIGHT', 'add')]);
const canSaveExperience = checkPermi([perm('EXPERIENCE', 'add')]);
const canSaveRestaurant = checkPermi([perm('RESTAURANT', 'add')]);
const saveActivityTypes = [canSaveSight && 'SIGHT', canSaveExperience && 'EXPERIENCE', canSaveRestaurant && 'RESTAURANT'].filter(Boolean) as ResourceType[];

/** The day's place for the picker: where the day ends (its city), else where it starts */
const dayPlace = (day: EditorDay) => day.toDestinationId || day.fromDestinationId;
const dayLib = (day: EditorDay) => day as EditorDay & { hotelResourceId?: string | number };

const pickHotel = (day: EditorDay) => {
  pickerRef.value?.open({ types: ['HOTEL'], destinationId: dayPlace(day), dayDate: day.dayDate, title: bt('rlPickHotelTitle', { n: day.dayNumber }) }, (_type, row) => {
    Object.assign(day, toDayHotel(row as HotelVO));
  });
};

/** Typing over a picked hotel name makes it a hand-typed hotel again */
const unlinkHotel = (day: EditorDay) => {
  if (dayLib(day).hotelResourceId) dayLib(day).hotelResourceId = undefined;
};

const pickActivities = (day: EditorDay, first: 'SIGHT' | 'EXPERIENCE') => {
  const types: ResourceType[] = first === 'SIGHT' ? ['SIGHT', 'EXPERIENCE', 'RESTAURANT', 'PACKAGE'] : ['EXPERIENCE', 'SIGHT', 'RESTAURANT', 'PACKAGE'];
  pickerRef.value?.open(
    { types, destinationId: dayPlace(day), dayDate: day.dayDate, title: bt('rlPickActivityTitle', { n: day.dayNumber }) },
    (type, row) => {
      day.activities = [...(day.activities || []), toDayActivity(type as DayActivityType, row as SightVO | ExperienceVO | RestaurantVO | PackageVO)];
      // The first picture picked becomes the day picture when the day has none
      if (!day.imageUrl) day.imageUrl = firstOssId(row);
    },
    () => addActivity(day)
  );
};

const saveHotel = async (day: EditorDay) => {
  const place = placeIds(await resolvePlace(dayPlace(day)));
  const saved = await libraryRef.value?.open('HOTEL', undefined, hotelToResource(day, place));
  if (saved) {
    day.hotelName = saved.name;
    dayLib(day).hotelResourceId = saved.id;
  }
};

const saveActivity = async (day: EditorDay, act: PickedActivity, type?: ResourceType) => {
  const target = type || saveActivityTypes[0];
  if (!target) return;
  const place = placeIds(await resolvePlace(dayPlace(day)));
  const saved = await libraryRef.value?.open(target, undefined, activityToResource(act, place));
  if (saved) Object.assign(act, { resourceType: target, resourceId: saved.id });
};

defineExpose({ openFirstInvalid });
</script>

<style scoped>
.tm-days-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tm-hint {
  margin: 4px 0 10px;
}

.tm-day {
  margin-bottom: 8px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  background: var(--el-bg-color);
}

.tm-day.is-open {
  border-color: var(--el-border-color);
}

.tm-day.is-drop-target {
  border-color: var(--el-color-primary);
  box-shadow: 0 0 0 1px var(--el-color-primary-light-5);
}

.tm-day-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  cursor: pointer;
}

.tm-grip {
  cursor: grab;
  color: var(--el-text-color-placeholder);
}

.tm-day-badge {
  flex: 0 0 auto;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.tm-day-date {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.tm-day-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}

.tm-day-leg {
  max-width: 260px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tm-day-meta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.tm-day-tools {
  display: inline-flex;
  align-items: center;
}

.tm-chevron {
  transition: transform 0.2s;
  color: var(--el-text-color-secondary);
}

.tm-day.is-open .tm-chevron {
  transform: rotate(90deg);
}

.tm-day-body {
  padding: 4px 14px 14px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.tm-grid {
  display: grid;
  gap: 0 14px;
}

.tm-grid--2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.tm-grid--3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.tm-span-2 {
  grid-column: span 2;
}

.tm-span-3 {
  grid-column: span 3;
}

.tm-subhead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 4px 0 8px;
  font-weight: 500;
}

.tm-transport {
  margin-bottom: 6px;
}

.tm-leg {
  position: relative;
  padding: 8px 34px 0 10px;
  margin-bottom: 8px;
  border-radius: 6px;
  background: var(--el-fill-color-lighter);
}

.tm-leg-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 12px;
}

.tm-leg-span-2 {
  grid-column: span 2;
}

.tm-leg-span-4 {
  grid-column: span 4;
}

.tm-leg-delete {
  position: absolute;
  top: 6px;
  right: 8px;
}

.tm-activity {
  position: relative;
  padding: 8px 10px 0;
  margin-bottom: 8px;
  border-radius: 6px;
  background: var(--el-fill-color-lighter);
}

.tm-activity-adds {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.tm-activity-tools {
  position: absolute;
  top: 4px;
  right: 8px;
}

@media (max-width: 900px) {
  .tm-grid--3,
  .tm-grid--2 {
    grid-template-columns: minmax(0, 1fr);
  }

  .tm-span-2,
  .tm-span-3 {
    grid-column: auto;
  }
}
</style>
