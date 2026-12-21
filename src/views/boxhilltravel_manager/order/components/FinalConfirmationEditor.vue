<!--
  Final trip confirmation: hotels (name and address also in the local language), guide and driver
  contacts, emergency number, flights / trains and daily meeting times. Staff tick each section as
  checked; release puts it on the customer's My trips page.
-->
<template>
  <div v-if="form" class="fce">
    <div class="fce-status">
      <el-tag v-if="form.releasedAt" type="success">{{ bt('cfReleased', { at: form.releasedAt, who: form.releasedByName || '-', v: form.releaseVersion || 1 }) }}</el-tag>
      <el-tag v-else type="info">{{ bt('cfNotReleased') }}</el-tag>
      <el-tag v-if="editedAfterRelease" type="warning">{{ bt('cfEditedAfter') }}</el-tag>
      <span class="bht-cell-sub">{{ bt('cfHint') }}</span>
      <el-button v-if="canEdit" size="small" icon="MagicStick" @click="emit('prefill')">{{ bt('cfPrefill') }}</el-button>
    </div>

    <!-- Hotels -->
    <section class="fce-sec" :class="{ 'is-ok': ok('HOTELS') }">
      <header>
        <strong>{{ bt('cfSecHOTELS') }}</strong>
        <el-checkbox :model-value="form.checked.includes('HOTELS')" :disabled="!canEdit" @update:model-value="tick('HOTELS', !!$event)">{{ bt('cfChecked') }}</el-checkbox>
        <el-button v-if="canEdit" link type="primary" icon="Plus" @click="form.hotels.push({ fromDay: 1, toDay: 1, name: '' })">{{ bt('cfAdd') }}</el-button>
      </header>
      <el-table :data="form.hotels" size="small" border>
        <el-table-column :label="bt('cfDays')" width="120">
          <template #default="{ row }">
            <div class="fce-days">
              <el-input-number v-model="row.fromDay" :min="1" size="small" controls-position="right" :disabled="!canEdit" />
              <span>-</span>
              <el-input-number v-model="row.toDay" :min="row.fromDay" size="small" controls-position="right" :disabled="!canEdit" />
            </div>
          </template>
        </el-table-column>
        <el-table-column :label="bt('cfCity')" width="90"><template #default="{ row }"><el-input v-model="row.city" size="small" :disabled="!canEdit" /></template></el-table-column>
        <el-table-column :label="bt('cfName')" min-width="150"><template #default="{ row }"><el-input v-model="row.name" size="small" :disabled="!canEdit" /></template></el-table-column>
        <el-table-column :label="bt('cfNameLocal')" min-width="130"><template #default="{ row }"><el-input v-model="row.nameLocal" size="small" :disabled="!canEdit" /></template></el-table-column>
        <el-table-column :label="bt('cfAddress')" min-width="170"><template #default="{ row }"><el-input v-model="row.address" size="small" :disabled="!canEdit" /></template></el-table-column>
        <el-table-column :label="bt('cfAddressLocal')" min-width="160"><template #default="{ row }"><el-input v-model="row.addressLocal" size="small" :disabled="!canEdit" /></template></el-table-column>
        <el-table-column :label="bt('cfPhone')" width="130"><template #default="{ row }"><el-input v-model="row.phone" size="small" :disabled="!canEdit" /></template></el-table-column>
        <el-table-column v-if="canEdit" width="40"><template #default="{ $index }"><el-button link type="danger" icon="Delete" @click="form.hotels.splice($index, 1)" /></template></el-table-column>
      </el-table>
    </section>

    <!-- Guide, driver, emergency -->
    <div class="fce-two">
      <section class="fce-sec" :class="{ 'is-ok': ok('PEOPLE') }">
        <header>
          <strong>{{ bt('cfSecPEOPLE') }}</strong>
          <el-checkbox :model-value="form.checked.includes('PEOPLE')" :disabled="!canEdit" @update:model-value="tick('PEOPLE', !!$event)">{{ bt('cfChecked') }}</el-checkbox>
        </header>
        <div v-for="(g, i) in form.guides" :key="`g${i}`" class="fce-person">
          <span>{{ bt('cfGuide') }}</span>
          <el-input v-model="g.name" size="small" :placeholder="bt('cfName')" :disabled="!canEdit" />
          <el-input v-model="g.phone" size="small" :placeholder="bt('cfPhone')" :disabled="!canEdit" />
          <el-input v-model="g.city" size="small" :placeholder="bt('cfCity')" :disabled="!canEdit" />
        </div>
        <template v-if="!form.noDriver">
          <div v-for="(d, i) in form.drivers" :key="`d${i}`" class="fce-person">
            <span>{{ bt('cfDriver') }}</span>
            <el-input v-model="d.name" size="small" :placeholder="bt('cfName')" :disabled="!canEdit" />
            <el-input v-model="d.phone" size="small" :placeholder="bt('cfPhone')" :disabled="!canEdit" />
            <el-input v-model="d.city" size="small" :placeholder="bt('cfCity')" :disabled="!canEdit" />
          </div>
        </template>
        <div class="fce-row">
          <el-button v-if="canEdit" link type="primary" icon="Plus" @click="form.guides.push({})">{{ bt('cfGuide') }}</el-button>
          <el-button v-if="canEdit && !form.noDriver" link type="primary" icon="Plus" @click="form.drivers.push({})">{{ bt('cfDriver') }}</el-button>
          <el-checkbox v-model="form.noDriver" :disabled="!canEdit">{{ bt('cfNoDriverSwitch') }}</el-checkbox>
        </div>
      </section>
      <section class="fce-sec" :class="{ 'is-ok': ok('EMERGENCY') }">
        <header>
          <strong>{{ bt('cfSecEMERGENCY') }}</strong>
          <el-checkbox :model-value="form.checked.includes('EMERGENCY')" :disabled="!canEdit" @update:model-value="tick('EMERGENCY', !!$event)">{{ bt('cfChecked') }}</el-checkbox>
        </header>
        <el-input v-model="form.emergencyNumber" :placeholder="bt('cfNoEmergency')" :disabled="!canEdit" />
        <el-input v-model="form.noteToCustomer" type="textarea" :rows="2" :placeholder="bt('cfNote')" class="fce-note" :disabled="!canEdit" />
      </section>
    </div>

    <!-- Flights and trains -->
    <section class="fce-sec" :class="{ 'is-ok': ok('LEGS') }">
      <header>
        <strong>{{ bt('cfSecLEGS') }}</strong>
        <el-checkbox :model-value="form.checked.includes('LEGS')" :disabled="!canEdit" @update:model-value="tick('LEGS', !!$event)">{{ bt('cfChecked') }}</el-checkbox>
        <el-button v-if="canEdit" link type="primary" icon="Plus" @click="form.legs.push({ mode: 'TRAIN' })">{{ bt('cfAdd') }}</el-button>
      </header>
      <el-table :data="form.legs" size="small" border :empty-text="bt('cfNoDetails')">
        <el-table-column :label="bt('tdDate')" width="140"><template #default="{ row }"><el-date-picker v-model="row.date" type="date" value-format="YYYY-MM-DD" size="small" style="width: 100%" :disabled="!canEdit" /></template></el-table-column>
        <el-table-column :label="bt('tdNumber')" width="110">
          <template #default="{ row }">
            <el-input v-model="row.number" size="small" :disabled="!canEdit">
              <template #prefix>{{ bt(`tdMode${row.mode}`).slice(0, 1) }}</template>
            </el-input>
          </template>
        </el-table-column>
        <el-table-column :label="bt('cfFrom')" min-width="120"><template #default="{ row }"><el-input v-model="row.from" size="small" :disabled="!canEdit" /></template></el-table-column>
        <el-table-column :label="bt('cfTo')" min-width="120"><template #default="{ row }"><el-input v-model="row.to" size="small" :disabled="!canEdit" /></template></el-table-column>
        <el-table-column :label="bt('cfDepart')" width="90"><template #default="{ row }"><el-input v-model="row.depart" size="small" placeholder="HH:mm" :disabled="!canEdit" /></template></el-table-column>
        <el-table-column :label="bt('cfArrive')" width="90"><template #default="{ row }"><el-input v-model="row.arrive" size="small" placeholder="HH:mm" :disabled="!canEdit" /></template></el-table-column>
        <el-table-column v-if="canEdit" width="40"><template #default="{ $index }"><el-button link type="danger" icon="Delete" @click="form.legs.splice($index, 1)" /></template></el-table-column>
      </el-table>
    </section>

    <!-- Daily meetings -->
    <section class="fce-sec" :class="{ 'is-ok': ok('MEETINGS') }">
      <header>
        <strong>{{ bt('cfSecMEETINGS') }}</strong>
        <el-checkbox :model-value="form.checked.includes('MEETINGS')" :disabled="!canEdit" @update:model-value="tick('MEETINGS', !!$event)">{{ bt('cfChecked') }}</el-checkbox>
      </header>
      <div class="fce-meetings">
        <div v-for="m in form.meetings" :key="m.dayNumber" class="fce-meeting">
          <span class="fce-meeting-day">{{ bt('cfDayN', { n: m.dayNumber }) }}<small v-if="m.date"> · {{ m.date.slice(5) }}</small></span>
          <el-input v-model="m.time" size="small" placeholder="09:00" style="width: 70px" :disabled="!canEdit" />
          <el-input v-model="m.place" size="small" :placeholder="bt('cfMeetPlace')" :disabled="!canEdit" />
        </div>
      </div>
    </section>

    <div class="fce-actions">
      <div v-if="missing.length" class="fce-missing">
        <strong>{{ bt('cfIncomplete') }}</strong>
        <span>{{ missing.join(' · ') }}</span>
      </div>
      <div class="fce-buttons">
        <el-button v-if="canEdit" :loading="saving" icon="DocumentChecked" @click="emit('save', form)">{{ bt('cfSave') }}</el-button>
        <el-button v-if="canRelease" type="primary" :disabled="!releasable" :loading="saving" icon="Promotion" @click="emit('release', form)">
          {{ bt(form.releasedAt ? 'cfReleaseAgain' : 'cfRelease') }}
        </el-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { SECTIONS, canRelease as releaseReady, confirmationProblems } from '@/api/boxhilltravel_manager/order_trip/confirmation';
import type { ConfirmationSection, FinalConfirmationVO } from '@/api/boxhilltravel_manager/order_trip/types';
import { useBoxhillI18n } from '../../useBoxhillI18n';

const props = defineProps<{ confirmation: FinalConfirmationVO; canEdit: boolean; canRelease: boolean; saving?: boolean }>();
const emit = defineEmits<{ save: [c: FinalConfirmationVO]; release: [c: FinalConfirmationVO]; prefill: [] }>();
const { bt } = useBoxhillI18n();

const form = ref<FinalConfirmationVO>();
const savedJson = ref('');
const contentJson = (c?: FinalConfirmationVO) => JSON.stringify({ ...c, checked: undefined, releasedAt: undefined, releasedByName: undefined, releaseVersion: undefined, updateTime: undefined, updateByName: undefined });
watch(
  () => props.confirmation,
  c => {
    form.value = JSON.parse(JSON.stringify(c));
    savedJson.value = contentJson(c);
  },
  { immediate: true }
);

const problems = computed(() => (form.value ? confirmationProblems(form.value) : null));
const ok = (s: ConfirmationSection) => !!form.value?.checked.includes(s) && !problems.value?.[s].length;
const tick = (s: ConfirmationSection, on: boolean) => {
  if (!form.value) return;
  form.value.checked = on ? [...new Set([...form.value.checked, s])] : form.value.checked.filter(x => x !== s);
};
const problemText = (p: string) => {
  const [key, x] = p.split(':');
  return bt(key, { x });
};
const missing = computed(() =>
  SECTIONS.flatMap(s => [...(problems.value?.[s] || []).map(problemText), ...(form.value?.checked.includes(s) ? [] : [bt('cfTick', { s: bt(`cfSec${s}`) })])])
);
const releasable = computed(() => !!form.value && releaseReady(form.value));
/** Released, then edited and saved: the customer still sees the old version */
const editedAfterRelease = computed(() => !!props.confirmation.releasedAt && !!props.confirmation.updateTime && props.confirmation.updateTime > props.confirmation.releasedAt);
defineExpose({ dirty: computed(() => contentJson(form.value) !== savedJson.value) });
</script>

<style scoped>
.fce-status {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.fce-sec {
  padding: 8px 10px;
  margin-bottom: 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-left: 3px solid var(--el-color-warning);
  border-radius: 6px;
}

.fce-sec.is-ok {
  border-left-color: var(--el-color-success);
}

.fce-sec header {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 6px;
}

.fce-two {
  display: grid;
  grid-template-columns: 3fr 2fr;
  gap: 10px;
}

.fce-days {
  display: flex;
  align-items: center;
  gap: 2px;
}

.fce-days :deep(.el-input-number) {
  width: 52px;
}

.fce-days :deep(.el-input-number .el-input__wrapper) {
  padding-left: 4px;
  padding-right: 22px;
}

.fce-person {
  display: grid;
  grid-template-columns: 40px 1fr 1fr 90px;
  gap: 6px;
  align-items: center;
  margin-bottom: 6px;
}

.fce-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.fce-note {
  margin-top: 8px;
}

.fce-meetings {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 16px;
}

.fce-meeting {
  display: flex;
  align-items: center;
  gap: 6px;
}

.fce-meeting-day {
  width: 82px;
  flex: none;
  font-size: 12px;
}

.fce-actions {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.fce-missing {
  font-size: 12px;
  color: var(--el-color-warning-dark-2);
  line-height: 1.6;
}

.fce-missing strong {
  margin-right: 6px;
}

.fce-buttons {
  display: flex;
  gap: 8px;
  flex: none;
  margin-left: auto;
}
</style>
