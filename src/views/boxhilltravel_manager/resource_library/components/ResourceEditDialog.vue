<!--
  Add / edit one library record of any type. The fields come from TYPE_META (config.ts). Opened from
  the library lists and from the quote editor ("Save to library"). `open()` resolves with the saved
  record, or undefined when the dialog is closed without saving.
  Staff without the edit permission see the record read-only. The "Cost prices" tab is only there
  for staff with boxhilltravel_manager:resource:cost.
-->
<template>
  <el-dialog v-model="visible" :title="title" width="980px" append-to-body destroy-on-close :close-on-click-modal="false" @closed="onClosed">
    <div v-loading="loading" class="rl-edit">
      <el-alert v-if="form.needsReview" type="warning" :closable="false" show-icon class="rl-review" :title="bt('rlNeedsReviewHint')" />
      <el-tabs v-model="tab">
        <el-tab-pane :label="bt('rlTabDetails')" name="details">
          <el-form ref="formRef" :model="form" :rules="rules" label-position="top" :disabled="readOnly">
            <div class="rl-grid">
              <el-form-item :label="nameLabel" prop="name" class="rl-span-2">
                <el-input v-model="form.name" maxlength="200" :placeholder="type === 'TRANSPORT' ? bt('rlLegNamePlaceholder') : bt('rlNameEnPlaceholder')" />
              </el-form-item>
              <el-form-item :label="bt('rlNameLocal')" prop="nameLocal">
                <el-input v-model="form.nameLocal" maxlength="200" :placeholder="bt('rlNameLocalPlaceholder')" />
              </el-form-item>
              <el-form-item :label="placeLabel" prop="placeId" class="rl-span-2">
                <destination-select v-model="placeId" :placeholder="meta.cityRequired ? bt('rlChooseCity') : bt('rlChooseCountryCity')" @update:model-value="onPlaceChange" />
                <div class="bht-cell-sub rl-field-hint">{{ placeText || (meta.cityRequired ? bt('rlCityHintHotel') : bt('rlCityHint')) }}</div>
              </el-form-item>
              <el-form-item :label="bt('status')">
                <el-switch v-if="!readOnly" v-model="form.status" :active-value="1" :inactive-value="0" :active-text="bt('rlActive')" :inactive-text="bt('rlInactive')" inline-prompt style="--el-switch-off-color: var(--el-color-info)" />
                <el-tag v-else size="small" :type="form.status === 1 ? 'success' : 'info'" disable-transitions>{{ form.status === 1 ? bt('rlActive') : bt('rlInactive') }}</el-tag>
              </el-form-item>

              <el-form-item v-for="field in meta.fields" :key="field.key" :label="bt(field.label)" :prop="field.key" :class="spanClass(field.span)">
                <div class="rl-block">
                  <el-input
                    v-if="field.kind === 'text'"
                    v-model="model[field.key]"
                    :maxlength="field.max"
                    :placeholder="field.placeholder?.startsWith('rl') ? bt(field.placeholder) : field.placeholder"
                    :show-word-limit="(field.max || 0) <= 200 && field.key === 'tip'"
                  />
                  <el-input
                    v-else-if="field.kind === 'textarea'"
                    v-model="model[field.key]"
                    type="textarea"
                    :autosize="{ minRows: 2, maxRows: 10 }"
                    :maxlength="field.max"
                    :show-word-limit="(field.max || 0) <= 500"
                    :placeholder="field.placeholder ? bt(field.placeholder) : ''"
                  />
                  <el-input-number v-else-if="field.kind === 'number'" v-model="model[field.key]" :min="field.min" :max="field.max" controls-position="right" />
                  <el-input-number v-else-if="field.kind === 'money'" v-model="model[field.key]" :min="0" :precision="2" :step="5" controls-position="right" :placeholder="bt('rlOptional')" />
                  <el-select v-else-if="field.kind === 'select'" v-model="model[field.key]" clearable :placeholder="bt('rlChoose')" style="width: 100%">
                    <el-option v-for="code in field.options" :key="code" :label="bt(`${field.optionPrefix}${code}`)" :value="code" />
                  </el-select>
                  <el-select
                    v-else-if="field.kind === 'multi'"
                    :model-value="splitCodes(model[field.key])"
                    multiple
                    collapse-tags
                    collapse-tags-tooltip
                    :placeholder="bt('rlChoose')"
                    style="width: 100%"
                    @update:model-value="(v: string[]) => (model[field.key] = v.join(','))"
                  >
                    <el-option v-for="code in field.options" :key="code" :label="bt(`${field.optionPrefix}${code}`)" :value="code" />
                  </el-select>
                  <el-switch v-else-if="field.kind === 'switch'" v-model="model[field.key]" :active-text="bt('rlIncluded')" :inactive-text="bt('rlNotIncluded')" />
                  <el-select v-else-if="field.kind === 'level'" v-model="model[field.key]" :placeholder="bt('rlChooseLevel')" style="width: 100%">
                    <el-option v-for="level in HOTEL_ONLY_LEVELS" :key="level" :label="hotelLevelLabel(level)" :value="level" />
                  </el-select>
                  <el-checkbox-group v-else-if="field.kind === 'weekdays'" :model-value="parseWeekdays(model[field.key])" @update:model-value="(v: any) => (model[field.key] = stringifyWeekdays(v))">
                    <el-checkbox-button v-for="day in WEEKDAYS" :key="day" :value="day">{{ weekdayLabel(day) }}</el-checkbox-button>
                  </el-checkbox-group>
                  <template v-else-if="field.kind === 'toCity'">
                    <destination-select v-model="model[field.key]" :placeholder="bt('rlChooseCity')" @update:model-value="describePlace" />
                  </template>
                  <div v-if="field.hint" class="bht-cell-sub rl-field-hint">{{ bt(field.hint) }}</div>
                </div>
              </el-form-item>

              <template v-if="type === 'PACKAGE'">
                <el-form-item label="航向 / Direction">
                  <el-select v-model="form.cruiseDirection" clearable><el-option label="下水 3晚 / Downstream" value="DOWNSTREAM" /><el-option label="上水 4晚 / Upstream" value="UPSTREAM" /></el-select>
                </el-form-item>
                <div v-if="form.cruiseDirection" class="rl-span-3">
                  <p>航次 / Sailings — 未列日期禁止报价 / Unlisted dates cannot be quoted</p>
                  <div v-for="(sailing, index) in form.sailings" :key="index" style="display:flex;gap:8px;margin-bottom:8px">
                    <el-date-picker v-model="sailing.date" value-format="YYYY-MM-DD" />
                    <el-select v-model="sailing.status"><el-option label="已确认 / Confirmed" value="CONFIRMED" /><el-option label="待询 / On request" value="ON_REQUEST" /><el-option label="禁止 / Blocked" value="BLOCKED" /></el-select>
                    <el-button @click="form.sailings?.splice(index, 1)">移除 / Remove</el-button>
                  </div>
                  <el-button @click="(form.sailings ||= []).push({ date: '', status: 'ON_REQUEST' })">添加航次 / Add sailing</el-button>
                </div>
              </template>
              <el-form-item v-if="meta.pictures" :label="bt('rlPictures')" class="rl-span-3">
                <div class="rl-block">
                  <image-upload v-if="!readOnly" v-model="form.images" :limit="PICTURE_LIMIT" :file-size="PICTURE_MAX_MB" :file-type="PICTURE_TYPES" :is-show-tip="false" />
                  <div v-else-if="form.imageUrls?.length" class="rl-pictures">
                    <el-image v-for="(url, i) in form.imageUrls" :key="url" :src="url" fit="cover" class="rl-picture" :preview-src-list="form.imageUrls" :initial-index="i" preview-teleported />
                  </div>
                  <span v-else class="bht-cell-sub">-</span>
                  <div class="bht-cell-sub rl-field-hint">{{ bt('rlPictureRule') }}</div>
                </div>
              </el-form-item>
              <template v-if="CONTACT_TYPES.includes(type)">
                <div class="rl-span-3 rl-contact-head">
                  <strong>{{ bt('sdContactTitle') }}</strong>
                  <span class="bht-cell-sub">{{ bt('sdContactHint') }}</span>
                </div>
                <el-form-item :label="bt('sdSupplierName')"><el-input v-model="form.supplierName" maxlength="120" :placeholder="bt('sdSupplierNamePlaceholder')" /></el-form-item>
                <el-form-item :label="bt('sdContactName')"><el-input v-model="form.contactName" maxlength="60" /></el-form-item>
                <el-form-item :label="bt('sdContactPhone')"><el-input v-model="form.contactPhone" maxlength="40" /></el-form-item>
                <el-form-item :label="bt('sdContactWechat')"><el-input v-model="form.contactWechat" maxlength="60" /></el-form-item>
                <el-form-item :label="bt('sdContactWhatsapp')"><el-input v-model="form.contactWhatsapp" maxlength="40" /></el-form-item>
                <el-form-item :label="bt('sdContactEmail')"><el-input v-model="form.contactEmail" maxlength="120" /></el-form-item>
                <el-form-item :label="bt('sdDocLanguage')">
                  <el-select v-model="form.docLanguage" clearable :placeholder="bt('sdDocLanguageAuto')" style="width: 100%">
                    <el-option v-for="l in DOC_LANGUAGES" :key="l" :label="bt(`sdLang_${l}`)" :value="l" />
                  </el-select>
                </el-form-item>
              </template>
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
          <el-table :data="form.roomTypes" border size="small" class="data-table">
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
                <el-button link type="danger" icon="Delete" :aria-label="bt('delete')" @click="form.roomTypes?.splice($index, 1)" />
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
          <cost-price-editor v-else v-model="costs" :type="type" :rooms="form.roomTypes" :disabled="!canEditCost" />
        </el-tab-pane>
      </el-tabs>
    </div>
    <template #footer>
      <div class="dialog-footer">
        <span v-if="form.useCount" class="bht-cell-sub rl-footer-note">{{ bt('rlUsedInNQuotes', { n: form.useCount }) }}</span>
        <el-button v-if="!readOnly || canEditCost" type="primary" :loading="saving" @click="save">{{ bt('confirm') }}</el-button>
        <el-button @click="visible = false">{{ readOnly && !canEditCost ? bt('close') : bt('cancel') }}</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { addResource, getResource, getResourceCosts, saveResourceCosts, updateResource } from '@/api/boxhilltravel_manager/resource';
import { WEEKDAYS, parseWeekdays, stringifyWeekdays } from '@/api/boxhilltravel_manager/resource/rules';
import type { AnyResource, ResourceCostVO, ResourceType, ResourceVO } from '@/api/boxhilltravel_manager/resource/types';
import modal from '@/plugins/modal';
import { checkPermi } from '@/utils/permission';
import DestinationSelect from '../../tour_editor/components/DestinationSelect.vue';
import { COST_PERMISSION, HOTEL_ONLY_LEVELS, PICTURE_LIMIT, PICTURE_MAX_MB, PICTURE_TYPES, TYPE_META, perm } from '../config';
import { placeIds, resolvePlace } from '../usePlace';
import { useResourceLabels } from '../useResourceLabels';
import CostPriceEditor from './CostPriceEditor.vue';

const emit = defineEmits<{ saved: [row: ResourceVO] }>();
/** Library entries that are booking suppliers (contact fills in the booking documents) */
const CONTACT_TYPES: ResourceType[] = ['HOTEL', 'GUIDE', 'VEHICLE', 'RESTAURANT'];
const DOC_LANGUAGES = ['zh', 'en', 'vi'];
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

/** Untyped view of the form for the schema-driven fields */
const model = form as unknown as Ref<Record<string, any>>;
const meta = computed(() => TYPE_META[type.value]);

const canSeeCost = computed(() => checkPermi([COST_PERMISSION]));
const canEditCost = computed(() => canSeeCost.value && !!form.value.id);
const readOnly = computed(() => !checkPermi([perm(type.value, form.value.id ? 'edit' : 'add')]));
const title = computed(() => {
  const one = bt(meta.value.one);
  if (!form.value.id) return bt(meta.value.add);
  return readOnly.value ? one : bt('rlEditOne', { what: one });
});
const nameLabel = computed(() => (type.value === 'TRANSPORT' ? bt('rlLegName') : bt('rlNameEn')));
const placeLabel = computed(() => (type.value === 'TRANSPORT' ? bt('rlFromCity') : meta.value.cityRequired ? bt('rlCity') : bt('rlCountryCity')));
const roomTabLabel = computed(() => `${bt('rlRoomTypes')} (${form.value.roomTypes?.length || 0})`);
const spanClass = (span?: number) => (span === 3 ? 'rl-span-3' : span === 2 ? 'rl-span-2' : '');
const splitCodes = (value?: string) => String(value || '').split(',').filter(Boolean);

const rules = computed(() => {
  const result: Record<string, any[]> = {
    name: [{ required: type.value !== 'TRANSPORT', message: bt('rlNameRequired'), trigger: 'blur' }],
    placeId: [
      {
        validator: (_rule: unknown, _value: unknown, callback: (error?: Error) => void) => {
          if (!form.value.countryId) callback(new Error(meta.value.cityRequired ? bt('rlCityRequired') : bt('rlPlaceRequired')));
          else if (meta.value.cityRequired && !form.value.cityId) callback(new Error(bt('rlCityRequired')));
          else callback();
        },
        trigger: 'change'
      }
    ]
  };
  meta.value.fields.filter(field => field.required).forEach(field => {
    result[field.key] = [{ required: true, message: bt('rlFieldRequired', { field: bt(field.label) }), trigger: 'change' }];
  });
  return result;
});

const describePlace = async () => {
  const [country, city, toCity] = await Promise.all([resolvePlace(form.value.countryId), resolvePlace(form.value.cityId), resolvePlace(form.value.toCityId)]);
  const here = [country?.name || form.value.countryName, city?.name || form.value.cityName].filter(Boolean).join(' › ');
  placeText.value = toCity ? `${here} → ${toCity.name}` : here;
};

const onPlaceChange = async (id?: string | number) => {
  const ids = placeIds(await resolvePlace(id));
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
  ...(t === 'HOTEL' ? { breakfastIncluded: true, roomTypes: [] } : {}),
  ...(t === 'TRANSPORT' ? { mode: 'TRAIN' } : {}),
  ...(t === 'SERVICE' ? { category: 'OTHER', unit: 'PER_PERSON' } : {})
});

const loadCosts = async () => {
  if (!canSeeCost.value || !form.value.id || costsLoaded.value) return;
  const res = await getResourceCosts(type.value, form.value.id as string | number);
  costs.value = res.data || [];
  costsLoaded.value = true;
};
watch(tab, value => value === 'costs' && loadCosts());

/** Opens the dialog for a record (id), a new record, or a new record with some fields filled in */
const open = async (t: ResourceType, id?: string | number, prefill?: AnyResource, startTab?: 'details' | 'costs'): Promise<ResourceVO | undefined> => {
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
  if (startTab === 'costs' && canSeeCost.value) tab.value = 'costs';
  return new Promise(resolve => (resolver = resolve));
};

const addRoom = () => {
  form.value.roomTypes = [...(form.value.roomTypes || []), { name: '', maxOccupancy: 2 }];
};

const save = async () => {
  if (!readOnly.value) {
    const valid = await formRef.value?.validate().catch(() => false);
    if (valid === false) {
      tab.value = 'details';
      return;
    }
    if (type.value === 'HOTEL' && form.value.roomTypes?.some(room => !room.name?.trim())) {
      tab.value = 'rooms';
      modal.msgWarning(bt('rlRoomNameRequired'));
      return;
    }
    if (form.value.status === 1 && meta.value.pictures && !form.value.images && form.value.origin === 'IMPORT') {
      modal.msgWarning(bt('rlImportNeedsPicture'));
      return;
    }
  }
  if (type.value === 'TRANSPORT' && !form.value.name?.trim()) form.value.name = placeText.value.split(' › ').pop() || placeText.value;
  saving.value = true;
  try {
    // Cost prices are never sent with the record: they have their own endpoint and permission
    const { imageUrls: _urls, countryName: _country, cityName: _city, toCityName: _to, useCount: _uses, ...payload } = form.value;
    let id = form.value.id;
    if (!readOnly.value) {
      if (id) await updateResource(type.value, payload);
      else id = (await addResource(type.value, payload)).data;
    }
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
.rl-review {
  margin-bottom: 8px;
}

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

.rl-block {
  width: 100%;
}

.rl-field-hint {
  margin-top: 4px;
  white-space: normal;
}

.rl-pictures {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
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
.rl-contact-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding-top: 6px;
  border-top: 1px dashed var(--el-border-color-lighter);
}
</style>
