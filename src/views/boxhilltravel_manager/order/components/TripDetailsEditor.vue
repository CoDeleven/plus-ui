<!-- Staff enter or correct the trip details for the customer (same fields as My account) -->
<template>
  <el-dialog :model-value="visible" :title="bt('tdEditTitle', { orderNo: orderNo || '' })" width="1100px" append-to-body destroy-on-close @close="emit('close')">
    <el-alert type="info" :closable="false" show-icon :title="bt('tdStaffNote')" class="tde-note" />
    <el-form v-if="form" class="tde" label-position="top">
      <section v-for="tr in form.travellers" :key="tr.travelerNo" class="tde-traveller">
        <div class="tde-traveller-head">
          <strong>{{ tr.name }}</strong>
          <el-form-item :label="bt('tdPassport')" class="tde-inline" label-position="left">
            <el-select v-model="tr.passportStatus" style="width: 170px">
              <el-option v-for="s in PASSPORT" :key="s" :label="bt(`tdPassport${s}`)" :value="s" />
            </el-select>
          </el-form-item>
        </div>
        <div v-for="dir in DIRS" :key="dir" class="tde-leg">
          <span class="tde-leg-label">{{ bt(dir === 'arrival' ? 'tdArrival' : 'tdDeparture') }}</span>
          <el-checkbox :model-value="own(tr, dir)" @update:model-value="setOwn(tr, dir, !!$event)">{{ bt('tdOwn') }}</el-checkbox>
          <template v-if="!own(tr, dir)">
            <el-select v-model="leg(tr, dir).mode" style="width: 90px">
              <el-option v-for="m in MODES" :key="m" :label="bt(`tdMode${m}`)" :value="m" />
            </el-select>
            <el-input v-model="leg(tr, dir).number" :placeholder="bt('tdNumber')" style="width: 110px" />
            <el-date-picker v-model="leg(tr, dir).date" type="date" value-format="YYYY-MM-DD" :placeholder="bt('tdDate')" style="width: 140px" />
            <el-time-select v-model="leg(tr, dir).time" start="00:00" step="00:05" end="23:55" :placeholder="bt('tdTime')" style="width: 105px" />
            <el-input v-model="leg(tr, dir).place" :placeholder="bt('tdPlace')" style="width: 120px" />
            <el-input v-model="leg(tr, dir).terminal" :placeholder="bt('tdTerminal')" style="width: 70px" />
            <el-input v-model="leg(tr, dir).otherEnd" :placeholder="bt('tdOtherEnd')" style="width: 130px" />
          </template>
        </div>
        <div class="tde-grid">
          <el-form-item :label="bt('tdDiet')">
            <el-select v-model="tr.diet" clearable style="width: 100%">
              <el-option v-for="d in DIETS" :key="d" :label="bt(`tdDiet${d}`)" :value="d" />
            </el-select>
          </el-form-item>
          <el-form-item :label="bt('tdAllergies')"><el-input v-model="tr.allergies" /></el-form-item>
          <el-form-item :label="bt('tdHealth')"><el-input v-model="tr.health" /></el-form-item>
          <el-form-item :label="bt('tdMobility')"><el-input v-model="tr.mobility" /></el-form-item>
        </div>
      </section>
      <section class="tde-order">
        <div class="tde-grid">
          <el-form-item :label="bt('tdRoom')">
            <el-select v-model="form.roomType" clearable style="width: 100%">
              <el-option v-for="r in ROOMS" :key="r" :label="bt(`tdRoom${r}`)" :value="r" />
            </el-select>
          </el-form-item>
          <el-form-item :label="bt('tdRoomNote')" class="tde-span-3"><el-input v-model="form.roomNote" /></el-form-item>
          <el-form-item :label="`${bt('tdContact')} · ${bt('tdPhone')}`"><el-input v-model="contact.phone" /></el-form-item>
          <el-form-item :label="bt('tdApp')">
            <el-select v-model="contact.app" clearable style="width: 100%">
              <el-option v-for="a in APPS" :key="a" :label="a" :value="a" />
            </el-select>
          </el-form-item>
          <el-form-item :label="`${bt('tdEmergency')} · ${bt('tdName')}`"><el-input v-model="emergency.name" /></el-form-item>
          <el-form-item :label="bt('tdRelation')"><el-input v-model="emergency.relation" /></el-form-item>
          <el-form-item :label="bt('tdPhone')"><el-input v-model="emergency.phone" /></el-form-item>
        </div>
      </section>
    </el-form>
    <template #footer>
      <el-button @click="emit('close')">{{ bt('cancel') }}</el-button>
      <el-button type="primary" :loading="saving" @click="save">{{ bt('tdSave') }}</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import type { OrderTripDetailsVO, TravelLegVO, TravellerTripVO, TripContactVO } from '@/api/boxhilltravel_manager/order_trip/types';
import { useBoxhillI18n } from '../../useBoxhillI18n';

const props = defineProps<{ visible: boolean; orderId: string | number; orderNo?: string; travellers: TravellerTripVO[]; details: OrderTripDetailsVO | null; saving?: boolean }>();
const emit = defineEmits<{ close: []; save: [details: OrderTripDetailsVO] }>();
const { bt } = useBoxhillI18n();

const PASSPORT = ['MISSING', 'ENTERED', 'VERIFIED'] as const;
const MODES = ['FLIGHT', 'TRAIN', 'OTHER'] as const;
const DIETS = ['NONE', 'VEGETARIAN', 'VEGAN', 'HALAL', 'KOSHER', 'OTHER'];
const ROOMS = ['DOUBLE', 'TWIN', 'SINGLE', 'TRIPLE', 'FAMILY'] as const;
const APPS = ['WHATSAPP', 'WECHAT', 'PHONE'];
const DIRS = ['arrival', 'departure'] as const;
type Dir = (typeof DIRS)[number];

const form = ref<OrderTripDetailsVO>();
const contact = ref<TripContactVO>({});
const emergency = ref<TripContactVO>({});

watch(
  () => props.visible,
  open => {
    if (!open) return;
    const copy = JSON.parse(JSON.stringify(props.details || { orderId: props.orderId, travellers: [], changes: [] })) as OrderTripDetailsVO;
    copy.travellers = JSON.parse(JSON.stringify(props.travellers));
    form.value = copy;
    contact.value = { ...copy.contactWhileTravelling };
    emergency.value = { ...copy.emergencyContact };
  },
  { immediate: true }
);

const own = (tr: TravellerTripVO, dir: Dir) => !!(dir === 'arrival' ? tr.ownArrival : tr.ownDeparture);
const setOwn = (tr: TravellerTripVO, dir: Dir, value: boolean) => {
  if (dir === 'arrival') tr.ownArrival = value;
  else tr.ownDeparture = value;
};
const leg = (tr: TravellerTripVO, dir: Dir): TravelLegVO => {
  if (!tr[dir]) tr[dir] = { mode: 'FLIGHT' };
  return tr[dir] as TravelLegVO;
};

const save = () => {
  if (!form.value) return;
  emit('save', { ...form.value, contactWhileTravelling: { ...contact.value }, emergencyContact: { ...emergency.value } });
};
</script>

<style scoped>
.tde-note {
  margin-bottom: 10px;
}

.tde-traveller,
.tde-order {
  padding: 10px 12px;
  margin-bottom: 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.tde-traveller-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.tde-inline {
  margin-bottom: 0;
}

.tde-leg {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin: 8px 0;
}

.tde-leg-label {
  width: 44px;
  font-weight: 600;
}

.tde-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0 10px;
}

.tde-grid :deep(.el-form-item) {
  margin-bottom: 8px;
}

.tde-span-3 {
  grid-column: span 3;
}
</style>
