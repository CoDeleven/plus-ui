<template>
  <div class="qp-sections">
    <!-- Letter and advisor -->
    <el-card shadow="never" class="tm-card qp-card">
      <template #header>
        <div class="qp-head">
          <span class="tm-card-title">{{ bt('tmQLetterSection') }}</span>
          <el-tag
            v-if="isDropped('advisorLetter') || isDropped('advisor')"
            type="warning"
            size="small"
            disable-transitions
          >
            {{ bt('tmQNotStored') }}
          </el-tag>
        </div>
      </template>
      <el-form label-position="top" :disabled="disabled">
        <el-form-item :label="bt('tmQAdvisorLetter')">
          <el-input
            v-model="model.advisorLetter"
            type="textarea"
            :autosize="{ minRows: 5, maxRows: 16 }"
            maxlength="4000"
            show-word-limit
            :placeholder="bt('tmQAdvisorLetterPlaceholder')"
          />
          <span class="bht-cell-sub">{{ bt('tmQAdvisorLetterHint') }}</span>
        </el-form-item>

        <h4 class="tm-subtitle">{{ bt('tmQAdvisor') }}</h4>
        <div class="qp-advisor">
          <url-image-upload v-model="advisor.photoUrl" :disabled="disabled" />
          <div class="qp-grid qp-grid--3">
            <el-form-item :label="bt('tmQAdvisorPick')">
              <el-select
                :model-value="advisor.userId ?? undefined"
                clearable
                filterable
                :placeholder="bt('tmQAdvisorPickPlaceholder')"
                style="width: 100%"
                @change="pickStaff"
              >
                <el-option
                  v-for="user in staffOptions"
                  :key="user.userId"
                  :label="user.nickName"
                  :value="user.userId"
                />
              </el-select>
            </el-form-item>
            <el-form-item :label="bt('tmQAdvisorName')">
              <el-input v-model="advisor.name" maxlength="60" :placeholder="bt('tmQAdvisorNamePlaceholder')" />
            </el-form-item>
            <el-form-item :label="bt('tmQAdvisorRole')">
              <el-input v-model="advisor.role" maxlength="60" :placeholder="bt('tmQAdvisorRolePlaceholder')" />
            </el-form-item>
            <el-form-item :label="bt('tmQAdvisorYears')">
              <el-input-number
                v-model="advisor.yearsExperience"
                :min="0"
                :max="60"
                :precision="0"
                controls-position="right"
                style="width: 100%"
              />
            </el-form-item>
            <el-form-item :label="bt('tmQAdvisorWhatsapp')">
              <el-input v-model="advisor.whatsapp" maxlength="20" :placeholder="bt('tmQAdvisorWhatsappPlaceholder')" />
            </el-form-item>
            <el-form-item :label="bt('tmQAdvisorEmail')">
              <el-input v-model="advisor.email" maxlength="100" placeholder="info@boxhilltravel.com" />
            </el-form-item>
          </div>
        </div>
        <p class="bht-cell-sub">{{ bt('tmQAdvisorHint') }}</p>
      </el-form>
    </el-card>

    <!-- Unique experiences -->
    <el-card shadow="never" class="tm-card qp-card">
      <template #header>
        <div class="qp-head">
          <span class="tm-card-title">{{ bt('tmQHighlightsSection') }}</span>
          <span class="bht-cell-sub">
            {{ bt('tmQHighlightsCount', { n: model.highlights?.length || 0, max: QUOTE_LIMITS.highlights }) }}
          </span>
          <el-tag v-if="isDropped('highlights')" type="warning" size="small" disable-transitions>
            {{ bt('tmQNotStored') }}
          </el-tag>
        </div>
      </template>
      <p class="bht-cell-sub qp-hint">{{ bt('tmQHighlightsHint') }}</p>
      <div v-for="(item, index) in model.highlights" :key="index" class="qp-row">
        <url-image-upload v-model="item.imageUrl" :disabled="disabled" />
        <el-form label-position="top" :disabled="disabled" class="qp-grid qp-grid--hl">
          <el-form-item :label="bt('title')" required>
            <el-input
              v-model="item.title"
              :maxlength="QUOTE_LIMITS.highlightTitle"
              show-word-limit
              :placeholder="bt('tmQHighlightTitlePlaceholder')"
            />
          </el-form-item>
          <el-form-item :label="bt('tmQDay')">
            <day-select v-model="item.dayNumber" :day-count="dayCount" />
          </el-form-item>
          <el-form-item :label="bt('tmQHighlightSummary')" class="qp-span-2">
            <el-input
              v-model="item.summary"
              :maxlength="QUOTE_LIMITS.highlightSummary"
              show-word-limit
              :placeholder="bt('tmQHighlightSummaryPlaceholder')"
            />
          </el-form-item>
        </el-form>
        <span v-if="!disabled" class="qp-tools">
          <el-button link icon="ArrowUp" :disabled="index === 0" @click="move(model.highlights!, index, index - 1)" />
          <el-button
            link
            icon="ArrowDown"
            :disabled="index === (model.highlights?.length || 0) - 1"
            @click="move(model.highlights!, index, index + 1)"
          />
          <el-button link type="danger" icon="Delete" @click="model.highlights!.splice(index, 1)" />
        </span>
      </div>
      <el-button
        v-if="!disabled"
        link
        type="primary"
        icon="Plus"
        :disabled="(model.highlights?.length || 0) >= QUOTE_LIMITS.highlights"
        @click="addHighlight"
      >
        {{ bt('tmQAddHighlight') }}
      </el-button>
    </el-card>

    <!-- Optional extras -->
    <el-card shadow="never" class="tm-card qp-card">
      <template #header>
        <div class="qp-head">
          <span class="tm-card-title">{{ bt('tmQAddOnsSection') }}</span>
          <el-tag v-if="isDropped('addOns')" type="warning" size="small" disable-transitions>
            {{ bt('tmQNotStored') }}
          </el-tag>
        </div>
      </template>
      <p class="bht-cell-sub qp-hint">{{ bt('tmQAddOnsHint') }}</p>
      <div v-for="(item, index) in model.addOns" :key="index" class="qp-row">
        <url-image-upload v-model="item.imageUrl" :disabled="disabled" />
        <el-form label-position="top" :disabled="disabled" class="qp-grid qp-grid--addon">
          <el-form-item :label="bt('title')" required class="qp-span-2">
            <el-input v-model="item.title" maxlength="100" :placeholder="bt('tmQAddOnTitlePlaceholder')" />
          </el-form-item>
          <el-form-item :label="bt('tmQAddOnPrice')" required>
            <el-input-number
              v-model="item.pricePerPerson"
              :min="0"
              :precision="2"
              :controls="false"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item :label="bt('tmQDay')">
            <day-select v-model="item.dayNumber" :day-count="dayCount" />
          </el-form-item>
          <el-form-item :label="bt('description')" class="qp-span-3">
            <el-input
              v-model="item.description"
              type="textarea"
              :autosize="{ minRows: 1, maxRows: 4 }"
              maxlength="500"
              :placeholder="bt('tmQAddOnDescriptionPlaceholder')"
            />
          </el-form-item>
          <el-form-item :label="bt('tmQDuration')">
            <el-input v-model="item.durationText" maxlength="40" :placeholder="bt('tmQDurationPlaceholder')" />
          </el-form-item>
        </el-form>
        <span v-if="!disabled" class="qp-tools">
          <el-button link icon="ArrowUp" :disabled="index === 0" @click="move(model.addOns!, index, index - 1)" />
          <el-button
            link
            icon="ArrowDown"
            :disabled="index === (model.addOns?.length || 0) - 1"
            @click="move(model.addOns!, index, index + 1)"
          />
          <el-button link type="danger" icon="Delete" @click="model.addOns!.splice(index, 1)" />
        </span>
      </div>
      <el-button v-if="!disabled" link type="primary" icon="Plus" @click="addAddOn">{{ bt('tmQAddAddOn') }}</el-button>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import type { StaffOptionVO } from '@/api/boxhilltravel_manager/enquiry/types';
import { moveItem } from '../../tour_editor/editorUtils';
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { QUOTE_LIMITS, type QuoteSectionKey, type QuoteSectionsModel } from '../quoteSections';
import DaySelect from './DaySelect.vue';
import UrlImageUpload from './UrlImageUpload.vue';

const props = defineProps<{
  disabled?: boolean;
  staffOptions: StaffOptionVO[];
  dayCount: number;
  dropped?: QuoteSectionKey[];
}>();
const model = defineModel<QuoteSectionsModel>({ required: true });
const { bt } = useBoxhillI18n();

const advisor = computed(() => model.value.advisor);
const isDropped = (key: QuoteSectionKey) => !!props.dropped?.includes(key);

/** Picking a staff member fills the name; the other details stay as typed */
const pickStaff = (userId?: string | number) => {
  const staff = props.staffOptions.find(s => String(s.userId) === String(userId));
  model.value.advisor = {
    ...model.value.advisor,
    userId: staff?.userId ?? null,
    name: staff ? staff.nickName : model.value.advisor.name
  };
};

const move = <T>(list: T[], from: number, to: number) => {
  const next = moveItem(list, from, to);
  list.splice(0, list.length, ...next);
};
const addHighlight = () => model.value.highlights.push({ title: '', summary: '', imageUrl: null, dayNumber: null });
const addAddOn = () =>
  model.value.addOns.push({
    title: '',
    description: '',
    pricePerPerson: undefined,
    dayNumber: null,
    durationText: '',
    imageUrl: null
  });
</script>

<style scoped>
.qp-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.qp-hint {
  margin: 0 0 10px;
}

.qp-advisor {
  display: flex;
  gap: 14px;
  align-items: flex-start;
}

.qp-advisor .qp-grid {
  flex: 1 1 auto;
}

.qp-grid {
  display: grid;
  gap: 0 12px;
  flex: 1 1 auto;
}

.qp-grid--3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.qp-grid--hl {
  grid-template-columns: minmax(0, 1fr) 140px;
}

.qp-grid--addon {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 140px 140px;
}

.qp-span-2 {
  grid-column: span 2;
}

.qp-span-3 {
  grid-column: span 3;
}

.qp-row {
  position: relative;
  display: flex;
  gap: 14px;
  align-items: flex-start;
  padding: 10px 12px 0;
  margin-bottom: 8px;
  border-radius: 6px;
  background: var(--el-fill-color-lighter);
}

.qp-tools {
  display: inline-flex;
  flex: 0 0 auto;
}

.qp-tools .el-button + .el-button {
  margin-left: 0;
}

@media (max-width: 900px) {
  .qp-advisor,
  .qp-row {
    flex-direction: column;
  }

  .qp-grid--3,
  .qp-grid--hl,
  .qp-grid--addon {
    grid-template-columns: minmax(0, 1fr);
  }

  .qp-span-2,
  .qp-span-3 {
    grid-column: auto;
  }
}
</style>
