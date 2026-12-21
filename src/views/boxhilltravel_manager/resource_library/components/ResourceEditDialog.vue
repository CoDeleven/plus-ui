<!--
  Add / edit one library record (hotel, sight or experience). Opened from the library lists and
  from the quote editor ("Save to library"). `open()` resolves with the saved record, or undefined
  when the dialog is closed without saving.
  Staff without the edit permission see the record read-only. The "Cost prices" tab is only there
  for staff with boxhilltravel_manager:resource:cost.
-->
<template>
  <el-dialog v-model="visible" :title="title" width="980px" append-to-body destroy-on-close :close-on-click-modal="false" @closed="onClosed">
    <div v-loading="loading" class="rl-edit">
      <el-tabs v-model="tab">
        <el-tab-pane :label="bt('rlTabDetails')" name="details">
          <el-form ref="formRef" :model="form" :rules="rules" label-position="top" :disabled="readOnly">
            <div class="rl-grid">
              <el-form-item :label="bt('rlNameEn')" prop="name" class="rl-span-2">
                <el-input v-model="form.name" maxlength="200" :placeholder="bt('rlNameEnPlaceholder')" />
              </el-form-item>
              <el-form-item :label="bt('rlNameLocal')" prop="nameLocal">
                <el-input v-model="form.nameLocal" maxlength="200" :placeholder="bt('rlNameLocalPlaceholder')" />
              </el-form-item>
              <el-form-item :label="type === 'HOTEL' ? bt('rlCity') : bt('rlCountryCity')" prop="placeId" class="rl-span-2">
                <destination-select v-model="placeId" :placeholder="type === 'HOTEL' ? bt('rlChooseCity') : bt('rlChooseCountryCity')" @update:model-value="onPlaceChange" />
                <div class="bht-cell-sub rl-field-hint">{{ placeText || (type === 'HOTEL' ? bt('rlCityHintHotel') : bt('rlCityHint')) }}</div>
              </el-form-item>
              <el-form-item :label="bt('status')">
                <el-switch v-if="!readOnly" v-model="form.status" :active-value="1" :inactive-value="0" :active-text="bt('rlActive')" :inactive-text="bt('rlInactive')" inline-prompt style="--el-switch-off-color: var(--el-color-info)" />
                <el-tag v-else size="small" :type="form.status === 1 ? 'success' : 'info'" disable-transitions>{{ form.status === 1 ? bt('rlActive') : bt('rlInactive') }}</el-tag>
              </el-form-item>

              <template v-if="type === 'HOTEL'">
                <el-form-item :label="bt('rlHotelLevel')" prop="hotelLevel">
                  <el-select v-model="hotel.hotelLevel" :placeholder="bt('rlChooseLevel')" style="width: 100%">
                    <el-option v-for="level in HOTEL_ONLY_LEVELS" :key="level" :label="hotelLevelLabel(level)" :value="level" />
                  </el-select>
                </el-form-item>
                <el-form-item :label="bt('rlBreakfast')">
                  <el-switch v-model="hotel.breakfastIncluded" :active-text="bt('rlIncluded')" :inactive-text="bt('rlNotIncluded')" />
                </el-form-item>
                <el-form-item :label="bt('rlWebsite')">
                  <el-input v-model="hotel.website" maxlength="300" placeholder="https://" />
                </el-form-item>
                <el-form-item :label="bt('rlAddress')" class="rl-span-3">
                  <el-input v-model="hotel.address" maxlength="300" :placeholder="bt('rlAddressPlaceholder')" />
                </el-form-item>
                <el-form-item :label="bt('rlIntro')" prop="intro" class="rl-span-3">
                  <el-input v-model="hotel.intro" type="textarea" :autosize="{ minRows: 2, maxRows: 6 }" maxlength="500" show-word-limit :placeholder="bt('rlIntroPlaceholder')" />
                </el-form-item>
              </template>

              <template v-else>
                <el-form-item :label="bt('rlDescription')" class="rl-span-3">
                  <el-input v-model="text.description" type="textarea" :autosize="{ minRows: 3, maxRows: 10 }" maxlength="4000" :placeholder="bt('rlDescriptionPlaceholder')" />
                </el-form-item>
                <el-form-item :label="bt('rlTip')" prop="tip" class="rl-span-3">
                  <el-input v-model="text.tip" maxlength="200" show-word-limit :placeholder="bt('rlTipPlaceholder')" />
                </el-form-item>
                <el-form-item :label="type === 'SIGHT' ? bt('rlSuggestedDuration') : bt('rlDuration')">
                  <el-input v-model="text.durationText" maxlength="50" :placeholder="bt('rlDurationPlaceholder')" />
                </el-form-item>
                <template v-if="type === 'SIGHT'">
                  <el-form-item :label="bt('rlClosedDays')" class="rl-span-2">
                    <el-checkbox-group :model-value="closedDays" @update:model-value="(v: any) => (sight.closedWeekdays = stringifyWeekdays(v))">
                      <el-checkbox-button v-for="day in WEEKDAYS" :key="day" :value="day">{{ weekdayLabel(day) }}</el-checkbox-button>
                    </el-checkbox-group>
                  </el-form-item>
                  <el-form-item :label="bt('rlClosedNote')" class="rl-span-3">
                    <el-input v-model="sight.closedNote" maxlength="200" :placeholder="bt('rlClosedNotePlaceholder')" />
                  </el-form-item>
                </template>
                <el-form-item v-else :label="bt('rlPricePerPersonUsd')" prop="pricePerPerson" class="rl-span-2">
                  <el-input-number v-model="experience.pricePerPerson" :min="0" :precision="2" :step="5" controls-position="right" :placeholder="bt('rlOptional')" />
                  <span class="bht-cell-sub rl-inline-hint">{{ bt('rlPriceHint') }}</span>
                </el-form-item>
              </template>

              <el-form-item :label="bt('rlPictures')" class="rl-span-3">
                <div class="rl-block">
                  <image-upload v-if="!readOnly" v-model="form.images" :limit="PICTURE_LIMIT" :file-size="PICTURE_MAX_MB" :file-type="PICTURE_TYPES" :is-show-tip="false" />
                  <div v-else-if="form.imageUrls?.length" class="rl-pictures">
                    <el-image v-for="(url, i) in form.imageUrls" :key="url" :src="url" fit="cover" class="rl-picture" :preview-src-list="form.imageUrls" :initial-index="i" preview-teleported />
                  </div>
                  <span v-else class="bht-cell-sub">-</span>
                  <div class="bht-cell-sub rl-field-hint">{{ bt('rlPictureRule') }}</div>
                </div>
              </el-form-item>
              <el-form-item :label="bt('rlInternalNote')" class="rl-span-2">
                <el-input v-model="form.internalNote" type="textarea" :autosize="{ minRows: 1, maxRows: 4 }" maxlength="500" :placeholder="bt('rlInternalNotePlaceholder')" />
              </el-form-item>
              <el-form-item :label="bt('sortOrder')">
                <el-input-number v-model="form.sortOrder" :min="0" :step="1" step-strictly controls-position="right" />
              </el-form-item>
            </div>
          </el-form>
        </el-tab-pane>

        <el-tab-pane v-if="type === 'HOTEL'" :label="roomTabLabel" name="rooms">
          <p class="bht-cell-sub">{{ bt('rlRoomTypesHint') }}</p>
          <el-table :data="hotel.roomTypes" border size="small" class="data-table">
            <template #empty>
              <span class="bht-cell-sub">{{ bt('rlNoRoomTypes') }}</span>
            </template>
            <el-table-column :label="bt('rlRoomTypeName')" min-width="170">
              <template #default="{ row }">
                <el-input v-model="row.name" size="small" :disabled="readOnly" :placeholder="bt('rlRoomTypePlaceholder')" />
              </template>
            </el-table-column>
            <el-table-column :label="bt('rlBeds')" min-width="150">
              <template #default="{ row }">
                <el-input v-model="row.bedText" size="small" :disabled="readOnly" :placeholder="bt('rlBedsPlaceholder')" />
              </template>
            </el-table-column>
            <el-table-column :label="bt('rlMaxGuests')" width="110">
              <template #default="{ row }">
                <el-input-number v-model="row.maxOccupancy" size="small" :disabled="readOnly" :min="1" :max="12" controls-position="right" style="width: 100%" />
              </template>
            </el-table-column>
            <el-table-column :label="bt('rlBreakfast')" width="170">
              <template #default="{ row }">
                <el-select v-model="row.breakfastIncluded" size="small" :disabled="readOnly" clearable :placeholder="bt('rlSameAsHotel')">
                  <el-option :label="bt('rlIncluded')" :value="true" />
                  <el-option :label="bt('rlNotIncluded')" :value="false" />
                </el-select>
              </template>
            </el-table-column>
            <el-table-column v-if="!readOnly" width="50" align="center">
              <template #default="{ $index }">
                <el-button link type="danger" icon="Delete" :aria-label="bt('delete')" @click="hotel.roomTypes?.splice($index, 1)" />
              </template>
            </el-table-column>
          </el-table>
          <el-button v-if="!readOnly" class="rl-add-row" link type="primary" icon="Plus" @click="addRoom">{{ bt('rlAddRoomType') }}</el-button>
        </el-tab-pane>

        <el-tab-pane v-if="canSeeCost" name="costs">
          <template #label>
            <span class="rl-cost-tab"><el-icon><Lock /></el-icon>{{ bt('rlTabCosts') }}</span>
          </template>
          <el-alert v-if="!form.id" type="info" :closable="false" show-icon :title="bt('rlCostSaveFirst')" />
          <cost-price-editor v-else v-model="costs" :type="type" :rooms="hotel.roomTypes" :disabled="readOnly" />
        </el-tab-pane>
      </el-tabs>
    </div>
    <template #footer>
      <div class="dialog-footer">
        <span v-if="form.useCount" class="bht-cell-sub rl-footer-note">{{ bt('rlUsedInNQuotes', { n: form.useCount }) }}</span>
        <el-button v-if="!readOnly" type="primary" :loading="saving" @click="save">{{ bt('confirm') }}</el-button>
        <el-button @click="visible = false">{{ readOnly ? bt('close') : bt('cancel') }}</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { addResource, getResource, getResourceCosts, saveResourceCosts, updateResource } from '@/api/boxhilltravel_manager/resource';
import { WEEKDAYS, stringifyWeekdays, parseWeekdays } from '@/api/boxhilltravel_manager/resource/rules';
import type { ExperienceVO, HotelVO, ResourceCostVO, ResourceType, ResourceVO, SightVO } from '@/api/boxhilltravel_manager/resource/types';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import DestinationSelect from '../../tour_editor/components/DestinationSelect.vue';
import { COST_PERMISSION, HOTEL_ONLY_LEVELS, PICTURE_LIMIT, PICTURE_MAX_MB, PICTURE_TYPES, TYPE_LABEL, perm } from '../config';
import { placeIds, resolvePlace } from '../usePlace';
import { useResourceLabels } from '../useResourceLabels';
import CostPriceEditor from './CostPriceEditor.vue';

type AnyResource = Partial<HotelVO & SightVO & ExperienceVO>;

const emit = defineEmits<{ saved: [row: ResourceVO] }>();
const { bt, hotelLevelLabel, weekdayLabel } = useResourceLabels();

const visible = ref(false);
const loading = ref(false);
const saving = ref(false);
const tab = ref('details');
const type = ref<ResourceType>('HOTEL');
const form = ref<AnyResource>({});
const costs = ref<ResourceCostVO[]>([]);
const costsLoaded = ref(false);
const placeId = ref<string | number | undefined>();
const placeText = ref('');
const formRef = ref<ElFormInstance>();
let resolver: ((row?: ResourceVO) => void) | undefined;

// One model, typed views for the template
const hotel = form as Ref<Partial<HotelVO>>;
const sight = form as Ref<Partial<SightVO>>;
const experience = form as Ref<Partial<ExperienceVO>>;
const text = form as Ref<Partial<SightVO & ExperienceVO>>;

const canSeeCost = computed(() => checkPermi([COST_PERMISSION]));
const readOnly = computed(() => !checkPermi([perm(type.value, form.value.id ? 'edit' : 'add')]));
const title = computed(() => {
  const one = bt(TYPE_LABEL[type.value].one);
  if (!form.value.id) return bt(TYPE_LABEL[type.value].add);
  return readOnly.value ? one : bt('rlEditOne', { what: one });
});
const roomTabLabel = computed(() => `${bt('rlRoomTypes')} (${hotel.value.roomTypes?.length || 0})`);
const closedDays = computed(() => parseWeekdays(sight.value.closedWeekdays));

const rules = computed(() => ({
  name: [{ required: true, message: bt('rlNameRequired'), trigger: 'blur' }],
  placeId: [
    {
      validator: (_rule: unknown, _value: unknown, callback: (error?: Error) => void) => {
        if (!form.value.countryId) callback(new Error(type.value === 'HOTEL' ? bt('rlCityRequired') : bt('rlPlaceRequired')));
        else if (type.value === 'HOTEL' && !form.value.cityId) callback(new Error(bt('rlCityRequired')));
        else callback();
      },
      trigger: 'change'
    }
  ],
  hotelLevel: type.value === 'HOTEL' ? [{ required: true, message: bt('rlLevelRequired'), trigger: 'change' }] : []
}));

const describePlace = async () => {
  const [country, city] = await Promise.all([resolvePlace(form.value.countryId), resolvePlace(form.value.cityId)]);
  placeText.value = [country?.name || form.value.countryName, city?.name || form.value.cityName].filter(Boolean).join(' › ');
};

const onPlaceChange = async (id?: string | number) => {
  const place = await resolvePlace(id);
  const ids = placeIds(place);
  form.value.countryId = ids.countryId as string | number;
  form.value.cityId = ids.cityId;
  await describePlace();
  formRef.value?.validateField('placeId').catch(() => undefined);
};

const blank = (t: ResourceType): AnyResource => ({
  name: '',
  status: 1,
  sortOrder: 0,
  images: '',
  ...(t === 'HOTEL' ? { breakfastIncluded: true, roomTypes: [] } : {})
});

const loadCosts = async () => {
  if (!canSeeCost.value || !form.value.id || costsLoaded.value) return;
  const res = await getResourceCosts(type.value, form.value.id as string | number);
  costs.value = res.data || [];
  costsLoaded.value = true;
};
watch(tab, value => value === 'costs' && loadCosts());

/** Opens the dialog for a record (id), a new record, or a new record with some fields filled in */
const open = async (t: ResourceType, id?: string | number, prefill?: AnyResource): Promise<ResourceVO | undefined> => {
  type.value = t;
  tab.value = 'details';
  costs.value = [];
  costsLoaded.value = false;
  form.value = { ...blank(t), ...prefill };
  placeId.value = form.value.cityId || form.value.countryId;
  placeText.value = '';
  visible.value = true;
  if (id !== undefined) {
    loading.value = true;
    try {
      const res = await getResource<ResourceVO>(t, id);
      form.value = { ...blank(t), ...(res.data as AnyResource) };
      placeId.value = form.value.cityId || form.value.countryId;
    } finally {
      loading.value = false;
    }
  }
  describePlace();
  return new Promise(resolve => (resolver = resolve));
};

const addRoom = () => {
  hotel.value.roomTypes = [...(hotel.value.roomTypes || []), { name: '', maxOccupancy: 2 }];
};

const save = async () => {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) {
    tab.value = 'details';
    return;
  }
  if (type.value === 'HOTEL' && hotel.value.roomTypes?.some(room => !room.name?.trim())) {
    tab.value = 'rooms';
    modal.msgWarning(bt('rlRoomNameRequired'));
    return;
  }
  saving.value = true;
  try {
    // Cost prices are never sent with the record: they have their own endpoint and permission
    const { imageUrls: _urls, countryName: _country, cityName: _city, useCount: _uses, ...payload } = form.value;
    let id = form.value.id;
    if (id) await updateResource(type.value, payload);
    else id = (await addResource(type.value, payload)).data;
    if (canSeeCost.value && costsLoaded.value && id) await saveResourceCosts(type.value, id, costs.value);
    modal.msgSuccess(bt('rlSaved'));
    const saved = { ...form.value, id } as ResourceVO;
    emit('saved', saved);
    resolver?.(saved);
    resolver = undefined;
    visible.value = false;
  } finally {
    saving.value = false;
  }
};

const onClosed = () => {
  resolver?.(undefined);
  resolver = undefined;
};

defineExpose({ open });
</script>

<style scoped>
.rl-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0 14px;
}

.rl-span-2 {
  grid-column: span 2;
}

.rl-span-3 {
  grid-column: span 3;
}

.rl-field-hint {
  margin-top: 4px;
  white-space: normal;
}

.rl-inline-hint {
  display: inline;
  margin-left: 10px;
}

.rl-pictures {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.rl-block {
  width: 100%;
}

.rl-picture {
  width: 96px;
  height: 64px;
  border-radius: 4px;
}

.rl-add-row {
  margin-top: 8px;
}

.rl-cost-tab {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.rl-footer-note {
  display: inline;
  margin-right: 12px;
}

@media (max-width: 900px) {
  .rl-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .rl-span-2,
  .rl-span-3 {
    grid-column: auto;
  }
}
</style>
