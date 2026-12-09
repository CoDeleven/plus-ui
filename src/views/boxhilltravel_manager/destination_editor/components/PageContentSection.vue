<template>
  <div v-loading="loading" class="de-pc">
    <!-- Read only here: page content is edited in the old Destination page content page -->
    <el-alert type="info" :closable="false" show-icon class="de-pc-paused">
      <template #title>{{ bt('dePcPausedTitle') }}</template>
      <div>{{ bt('dePcPausedBody') }}</div>
      <el-button class="de-pc-open" size="small" type="primary" plain icon="EditPen" @click="emit('openOldPage')">{{ bt('deOpenPageContentPage') }}</el-button>
    </el-alert>

    <template v-if="!loading && !content">
      <el-empty :description="bt('dePcNone')" :image-size="80" />
    </template>

    <template v-else-if="content">
      <!-- Is it on the website? -->
      <div class="de-pc-status" :class="isPublished ? 'is-on' : 'is-off'">
        <el-icon><component :is="isPublished ? 'CircleCheckFilled' : 'WarningFilled'" /></el-icon>
        <div>
          <strong>{{ isPublished ? bt('dePcPublished') : bt('dePcDraft') }}</strong>
          <div class="te-small">{{ isPublished ? bt('dePcPublishedTip') : bt('dePcDraftTip') }}</div>
        </div>
        <div class="de-pc-meta te-small te-muted">
          <span>{{ bt('completeness') }} {{ content.completeness ?? 0 }}%</span>
          <span v-if="content.missingItems?.length"> · {{ bt('missingItems', { items: content.missingItems.join(', ') }) }}</span>
          <span v-if="content.updateTime"> · {{ bt('updated') }} {{ parseTime(content.updateTime, '{y}-{m}-{d} {h}:{i}') }}</span>
        </div>
      </div>

      <h4 class="de-pc-h">{{ bt('dePcAtAGlance') }}</h4>
      <dl class="de-pc-glance">
        <div><dt>{{ bt('currency') }}</dt><dd>{{ dictLabel(currencyOptions, content.currencyDictValue) }}</dd></div>
        <div><dt>{{ bt('language') }}</dt><dd>{{ dictLabel(languageOptions, content.languageDictValue) }}</dd></div>
        <div><dt>{{ bt('timeZone') }}</dt><dd>{{ dictLabel(timeZoneOptions, content.timeZoneDictValue) }}</dd></div>
      </dl>

      <h4 class="de-pc-h">{{ bt('introduction') }}</h4>
      <div v-if="content.introduction?.length" class="de-pc-intro">
        <p v-for="(p, i) in content.introduction" :key="i">{{ p }}</p>
      </div>
      <p v-else class="te-muted">-</p>

      <h4 class="de-pc-h">{{ bt('highlights') }} <span class="te-muted te-small">({{ content.highlights?.length || 0 }})</span></h4>
      <div class="de-pc-cards">
        <div v-for="(h, i) in content.highlights || []" :key="i" class="de-pc-card">
          <span class="de-pc-icon">{{ h.icon || '•' }}</span>
          <div><strong>{{ h.title || '-' }}</strong><p>{{ h.description }}</p></div>
        </div>
      </div>

      <h4 class="de-pc-h">{{ bt('citiesAttractions') }} <span class="te-muted te-small">({{ content.cities?.length || 0 }})</span></h4>
      <div class="de-pc-cards">
        <div v-for="(c, i) in content.cities || []" :key="i" class="de-pc-card">
          <image-preview v-if="c.imageUrl || c.image" :src="c.imageUrl || c.image" :width="56" :height="56" />
          <div>
            <span v-if="c.label" class="te-muted te-small">{{ c.label }}</span>
            <strong class="te-block">{{ c.name || '-' }}</strong>
            <p>{{ c.description }}</p>
          </div>
        </div>
      </div>

      <!-- Visa + practical info: the website may use its own text instead -->
      <div class="de-pc-legacy">
        <div class="de-pc-legacy-head">
          <h4 class="de-pc-h">{{ bt('dePcVisaPractical') }}</h4>
          <el-tag :type="websiteOwnsIt ? 'info' : 'warning'" effect="plain" size="small" disable-transitions>
            {{ websiteOwnsIt ? bt('dePcNotUsedTag') : bt('dePcFallbackTag') }}
          </el-tag>
        </div>
        <p class="te-hint">{{ websiteOwnsIt ? bt('dePcNotUsedTip', { country: displayName }) : bt('dePcFallbackTip', { country: displayName }) }}</p>
        <dl class="de-pc-glance">
          <div><dt>{{ bt('visa') }}</dt><dd>{{ content.visa || '-' }}</dd></div>
          <div><dt>{{ bt('visaTitle') }}</dt><dd>{{ content.visaTitle || '-' }}</dd></div>
          <div class="de-pc-wide"><dt>{{ bt('visaNote') }}</dt><dd>{{ content.visaNote || '-' }}</dd></div>
        </dl>
        <div v-for="(p, i) in content.practicalInfo || []" :key="i" class="de-pc-practical">
          <strong>{{ p.title }}</strong>
          <span>{{ p.content }}</span>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { getDestinationPageContent, listDestinationPageContent } from '@/api/boxhilltravel_manager/destination_page_content';
import type { DestinationPageContentVO } from '@/api/boxhilltravel_manager/destination_page_content/types';
import { getDicts } from '@/api/system/dict/data';
import type { DictDataVO } from '@/api/system/dict/data/types';
import { parseTime } from '@/utils/ruoyi';
import { websiteOwnsVisaAndFaq } from '../websiteOverrides';

const props = defineProps<{ destinationId: string | number; countryName: string; countryNameEn?: string }>();
const emit = defineEmits<{ (e: 'loaded', value: DestinationPageContentVO | null): void; (e: 'openOldPage'): void }>();
const { bt } = useBoxhillI18n();

const loading = ref(false);
const content = ref<DestinationPageContentVO | null>(null);
const currencyOptions = ref<DictDataVO[]>([]);
const languageOptions = ref<DictDataVO[]>([]);
const timeZoneOptions = ref<DictDataVO[]>([]);

const isPublished = computed(() => Number(content.value?.status) === 1);
const displayName = computed(() => props.countryNameEn || props.countryName);
const websiteOwnsIt = computed(() => websiteOwnsVisaAndFaq(props.countryNameEn || props.countryName));

const dictLabel = (options: DictDataVO[], value?: string) => {
  if (!value) return '-';
  return options.find((item) => String(item.dictValue) === String(value))?.dictLabel || value;
};

/** Read only: list → get. Nothing in this component writes page content. */
const load = async () => {
  loading.value = true;
  try {
    const [list, cur, lang, tz] = await Promise.all([
      listDestinationPageContent({ destinationId: props.destinationId, pageNum: 1, pageSize: 1 }),
      getDicts('holidays_currency_unit'),
      getDicts('holidays_destination_language'),
      getDicts('holidays_destination_time_zone')
    ]);
    currencyOptions.value = cur.data || [];
    languageOptions.value = lang.data || [];
    timeZoneOptions.value = tz.data || [];
    const row = list.data?.rows?.[0];
    content.value = row ? (await getDestinationPageContent(row.id)).data || row : null;
  } finally {
    loading.value = false;
    emit('loaded', content.value);
  }
};

watch(() => props.destinationId, load, { immediate: true });
defineExpose({ reload: load });
</script>
