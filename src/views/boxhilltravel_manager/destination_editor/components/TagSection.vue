<template>
  <div v-loading="loading">
    <p class="te-hint">{{ bt('deTagsHint') }}</p>

    <div v-if="!tags.length && !loading" class="te-muted de-empty-line">{{ bt('deNoTags') }}</div>
    <div v-for="tag in tags" :key="tag.id" class="de-tag-row">
      <el-tag :type="tagType(tag.dictValue)" disable-transitions>{{ tag.dictLabel || labelOf(tag.dictValue) }}</el-tag>
      <span class="te-muted te-small de-tag-desc">{{ describe(tag.dictValue) }}</span>
      <span class="de-tag-order">
        <span class="te-muted te-small">{{ bt('deOrderInList') }}</span>
        <el-input-number
          v-model="orderDraft[tag.id]"
          :min="0"
          size="small"
          controls-position="right"
          :disabled="!canEdit"
          @change="(v: number | undefined) => onOrderChange(tag, v)"
        />
      </span>
      <el-button v-if="canRemove" link type="danger" icon="Delete" @click="removeTag(tag)">{{ bt('remove') }}</el-button>
    </div>

    <div v-if="canAdd && freeOptions.length" class="de-tag-add">
      <el-select v-model="newTag" :placeholder="bt('selectTag')" style="width: 220px" clearable>
        <el-option v-for="item in freeOptions" :key="item.dictValue" :label="item.dictLabel" :value="item.dictValue" />
      </el-select>
      <el-input-number v-model="newOrder" :min="0" controls-position="right" style="width: 120px" />
      <el-button type="primary" plain icon="Plus" :disabled="!newTag" :loading="adding" @click="addTag">{{ bt('deAddTag') }}</el-button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { addDestinationTag, delDestinationTag, listDestinationTag, updateDestinationTagSort } from '@/api/boxhilltravel_manager/destination_tag';
import type { DestinationTagVO } from '@/api/boxhilltravel_manager/destination_tag/types';
import { getDicts } from '@/api/system/dict/data';
import type { DictDataVO } from '@/api/system/dict/data/types';
import { checkPermi } from '@/utils/permission';
import modal from '@/plugins/modal';

const props = defineProps<{ destinationId: string | number }>();
const emit = defineEmits<{ (e: 'count', value: number): void }>();
const { bt } = useBoxhillI18n();

const loading = ref(false);
const adding = ref(false);
const tags = ref<DestinationTagVO[]>([]);
const tagOptions = ref<DictDataVO[]>([]);
const orderDraft = reactive<Record<string, number | undefined>>({});
const newTag = ref<string>();
const newOrder = ref(0);

const canAdd = checkPermi(['boxhilltravel_manager:destination_tag:add']);
const canEdit = checkPermi(['boxhilltravel_manager:destination_tag:edit']);
const canRemove = checkPermi(['boxhilltravel_manager:destination_tag:remove']);

const labelOf = (value: string) => tagOptions.value.find((o) => o.dictValue === value)?.dictLabel || value;
const tagType = (value: string) => (value === '1' ? 'primary' : value === '2' ? 'success' : 'info');
/** What the website does with each tag (values from the backend: 1 = home page popular, 2 = featured) */
const describe = (value: string) => (value === '1' ? bt('deTagPopularTip') : value === '2' ? bt('deTagFeaturedTip') : '');
const freeOptions = computed(() => tagOptions.value.filter((o) => !tags.value.some((t) => t.dictValue === o.dictValue)));

const load = async () => {
  loading.value = true;
  try {
    const [res, dict] = await Promise.all([
      listDestinationTag({ destinationId: props.destinationId, pageNum: 1, pageSize: 50 }),
      tagOptions.value.length ? Promise.resolve({ data: tagOptions.value }) : getDicts('holidays_destination_tag')
    ]);
    tagOptions.value = (dict.data as DictDataVO[]) || [];
    // the list filters by destination on the backend; filter again in case an older backend ignores it
    tags.value = (res.data?.rows || []).filter((t) => String(t.destinationId) === String(props.destinationId));
    tags.value.forEach((t) => (orderDraft[t.id] = t.sortOrder));
    emit('count', tags.value.length);
  } finally {
    loading.value = false;
  }
};

let orderTimer: ReturnType<typeof setTimeout> | undefined;
/** The order number saves on its own shortly after it changes */
const onOrderChange = (tag: DestinationTagVO, value: number | undefined) => {
  if (value === undefined || value === tag.sortOrder) return;
  clearTimeout(orderTimer);
  orderTimer = setTimeout(async () => {
    await updateDestinationTagSort(tag.id, value);
    tag.sortOrder = value;
    modal.msgSuccess(bt('teOrderSaved'));
  }, 600);
};

const addTag = async () => {
  if (!newTag.value) return;
  adding.value = true;
  try {
    await addDestinationTag({ destinationId: props.destinationId, dictValue: newTag.value, sortOrder: newOrder.value });
    modal.msgSuccess(bt('addSuccess'));
    newTag.value = undefined;
    newOrder.value = 0;
    await load();
  } finally {
    adding.value = false;
  }
};

const removeTag = async (tag: DestinationTagVO) => {
  await modal.confirm(bt('deConfirmRemoveTag', { tag: tag.dictLabel || labelOf(tag.dictValue) }));
  await delDestinationTag(tag.id);
  modal.msgSuccess(bt('deleteSuccess'));
  await load();
};

watch(() => props.destinationId, load, { immediate: true });
onBeforeUnmount(() => clearTimeout(orderTimer));
</script>
