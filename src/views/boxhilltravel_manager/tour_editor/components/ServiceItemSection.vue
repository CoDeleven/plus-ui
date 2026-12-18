<template>
  <div v-loading="loading" class="te-services">
    <p class="te-hint">{{ bt('teServicesHint') }}</p>
    <div class="te-service-columns">
      <div v-for="col in columns" :key="col.type" class="te-service-col">
        <div class="te-subhead">
          <span>
            <el-icon :class="col.type === 1 ? 'te-ok' : 'te-no'"><component :is="col.type === 1 ? 'CircleCheck' : 'CircleClose'" /></el-icon>
            {{ col.label }} <span class="te-muted">({{ list(col.type).length }})</span>
          </span>
          <span>
            <el-button link type="primary" icon="Plus" @click="addItem(col.type)" v-hasPermi="['boxhilltravel_manager:tour_service_item:add']">{{ bt('teAddItem') }}</el-button>
            <el-button link type="primary" @click="openBulk(col.type)" v-hasPermi="['boxhilltravel_manager:tour_service_item:add']">{{ bt('tePasteList') }}</el-button>
          </span>
        </div>

        <el-empty v-if="!list(col.type).length && !newItems[col.type]" :image-size="48" :description="bt('teNoItems')" />

        <template v-for="(item, index) in rowsOf(col.type)" :key="itemKey(item)">
          <div
            v-if="!drafts[itemKey(item)]"
            class="te-service-item"
            :class="{ 'is-drop-target': dragFor(col.type).overIndex.value === index && dragFor(col.type).dragIndex.value !== index }"
            v-bind="dragFor(col.type).itemProps(index, !!item.id)"
          >
            <el-icon class="te-grip" :title="bt('teDragToReorder')"><Rank /></el-icon>
            <span class="te-service-text">{{ item.content }}</span>
            <span class="te-row-tools">
              <el-button link type="primary" @click="editItem(item)" v-hasPermi="['boxhilltravel_manager:tour_service_item:edit']">{{ bt('edit') }}</el-button>
              <el-dropdown v-if="canEditItem || canRemoveItem" trigger="click" @command="(cmd: string) => onMore(cmd, item)">
                <el-button link type="primary"><el-icon><MoreFilled /></el-icon></el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item v-if="canEditItem" command="move">{{ col.type === 1 ? bt('teMoveToExcluded') : bt('teMoveToIncluded') }}</el-dropdown-item>
                    <el-dropdown-item v-if="canRemoveItem" command="delete" :divided="canEditItem">{{ bt('delete') }}</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </span>
          </div>
          <div v-else class="te-inline-form te-inline-form--nested">
            <el-input
              v-model="drafts[itemKey(item)].content"
              type="textarea"
              :autosize="{ minRows: 2, maxRows: 8 }"
              :placeholder="bt('enterServiceItemContent')"
            />
            <div class="te-inline-actions">
              <el-button v-if="checkPermi([item.id ? 'boxhilltravel_manager:tour_service_item:edit' : 'boxhilltravel_manager:tour_service_item:add'])" type="primary" size="small" :loading="savingKey === itemKey(item)" @click="saveItem(item)">{{ bt('teSave') }}</el-button>
              <el-button size="small" @click="cancelItem(item)">{{ bt('cancel') }}</el-button>
            </div>
          </div>
        </template>
      </div>
    </div>

    <el-dialog v-model="bulk.visible" :title="bulk.type === 1 ? bt('tePasteIncluded') : bt('tePasteExcluded')" width="560px" append-to-body>
      <p class="te-muted te-small">{{ bt('tePasteTip') }}</p>
      <el-input v-model="bulk.text" type="textarea" :rows="10" />
      <template #footer>
        <el-button v-hasPermi="['boxhilltravel_manager:tour_service_item:add']" type="primary" :loading="bulk.saving" :disabled="!bulkLines.length" @click="saveBulk">{{ bt('teAddNItems', { n: bulkLines.length }) }}</el-button>
        <el-button @click="bulk.visible = false">{{ bt('cancel') }}</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { useBoxhillI18n } from '../../useBoxhillI18n';
import { addTour_service_item, delTour_service_item, listTour_service_item, updateTour_service_item } from '@/api/boxhilltravel_manager/tour_service_item';
import type { Tour_service_itemVO } from '@/api/boxhilltravel_manager/tour_service_item/types';
import { useDragSort } from '../useDragSort';
import { moveItem } from '../editorUtils';
import { checkPermi } from '@/utils/permission';
import modal from '@/plugins/modal';

const canEditItem = checkPermi(['boxhilltravel_manager:tour_service_item:edit']);
const canRemoveItem = checkPermi(['boxhilltravel_manager:tour_service_item:remove']);

type Item = Partial<Tour_service_itemVO> & { tmpKey?: string };
type ItemType = 1 | 2;

const props = defineProps<{ tourId: string | number }>();
const emit = defineEmits<{ (e: 'dirty', value: boolean): void }>();
const { bt } = useBoxhillI18n();

const columns = [
  { type: 1 as ItemType, label: bt('teIncluded') },
  { type: 2 as ItemType, label: bt('teNotIncluded') }
];

const loading = ref(false);
const savingKey = ref<string>();
const items = ref<Item[]>([]);
const newItems = ref<Partial<Record<ItemType, Item>>>({});
const drafts = reactive<Record<string, { content?: string }>>({});
const originals: Record<string, string> = {};
let tmpSeq = 0;

const itemKey = (item: Item) => (item.id ? `s${item.id}` : item.tmpKey!);
const list = (type: ItemType) =>
  items.value.filter((i) => Number(i.itemType) === type).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || Number(a.id) - Number(b.id));
const rowsOf = (type: ItemType) => (newItems.value[type] ? [...list(type), newItems.value[type]!] : list(type));
const nextSort = (type: ItemType) => {
  const current = list(type);
  return (current[current.length - 1]?.sortOrder ?? current.length) + 1;
};

const load = async () => {
  loading.value = true;
  try {
    const res = await listTour_service_item({ tourId: props.tourId, pageNum: 1, pageSize: 1000 });
    items.value = res.data?.rows || [];
  } finally {
    loading.value = false;
  }
};

const editItem = (item: Item) => {
  drafts[itemKey(item)] = { content: item.content };
  originals[itemKey(item)] = item.content || '';
};
const addItem = (type: ItemType) => {
  if (newItems.value[type]) return;
  const item: Item = { tmpKey: `new-svc-${++tmpSeq}`, itemType: type };
  newItems.value = { ...newItems.value, [type]: item };
  drafts[item.tmpKey!] = { content: '' };
  originals[item.tmpKey!] = '';
};
const dropDraft = (key: string) => {
  delete drafts[key];
  delete originals[key];
};
const cancelItem = (item: Item) => {
  dropDraft(itemKey(item));
  if (!item.id) newItems.value = { ...newItems.value, [item.itemType as ItemType]: undefined };
};

const saveItem = async (item: Item) => {
  const key = itemKey(item);
  const content = drafts[key]?.content?.trim();
  if (!content) {
    modal.msgWarning(bt('contentRequired'));
    return;
  }
  savingKey.value = key;
  try {
    const type = item.itemType as ItemType;
    const payload = { id: item.id, tourId: props.tourId, itemType: type, content, sortOrder: item.id ? (item.sortOrder ?? nextSort(type)) : nextSort(type) };
    if (item.id) await updateTour_service_item(payload);
    else await addTour_service_item(payload);
    dropDraft(key);
    if (!item.id) newItems.value = { ...newItems.value, [type]: undefined };
    modal.msgSuccess(bt('teSaved'));
    await load();
  } finally {
    savingKey.value = undefined;
  }
};

const onMore = async (cmd: string, item: Item) => {
  if (cmd === 'delete') {
    await modal.confirm(bt('teConfirmDeleteItem', { content: item.content }));
    await delTour_service_item(item.id!);
    dropDraft(itemKey(item));
    modal.msgSuccess(bt('deleteSuccess'));
  } else if (cmd === 'move') {
    const target: ItemType = Number(item.itemType) === 1 ? 2 : 1;
    await updateTour_service_item({ ...item, tourId: props.tourId, itemType: target, sortOrder: nextSort(target) } as any);
    modal.msgSuccess(bt('teSaved'));
  }
  await load();
};

const drags: Partial<Record<ItemType, ReturnType<typeof useDragSort>>> = {};
const dragFor = (type: ItemType) =>
  (drags[type] ||= useDragSort(async (from, to) => {
    const ordered = moveItem(list(type), from, to);
    const changed = ordered.filter((item, i) => item.sortOrder !== i + 1);
    ordered.forEach((item, i) => (item.sortOrder = i + 1));
    try {
      await Promise.all(changed.map((item) => updateTour_service_item({ ...item, tourId: props.tourId } as any)));
      if (changed.length) modal.msgSuccess(bt('teOrderSaved'));
    } catch {
      await load();
    }
  }));

/* paste several lines at once: one item per non-empty line */
const bulk = reactive({ visible: false, type: 1 as ItemType, text: '', saving: false });
const bulkLines = computed(() =>
  bulk.text
    .split('\n')
    .map((line) => line.replace(/^\s*[-•*·]\s*/, '').trim())
    .filter(Boolean)
);
const openBulk = (type: ItemType) => {
  bulk.type = type;
  bulk.text = '';
  bulk.visible = true;
};
const saveBulk = async () => {
  bulk.saving = true;
  try {
    let sort = nextSort(bulk.type);
    for (const content of bulkLines.value) {
      await addTour_service_item({ tourId: props.tourId, itemType: bulk.type, content, sortOrder: sort++ });
    }
    bulk.visible = false;
    modal.msgSuccess(bt('teSaved'));
    await load();
  } finally {
    bulk.saving = false;
  }
};

const dirty = computed(() => Object.keys(drafts).some((key) => (drafts[key].content || '') !== originals[key] || key.startsWith('new-')));
watch(dirty, (value) => emit('dirty', value), { immediate: true });

const discardAll = () => {
  Object.keys(drafts).forEach(dropDraft);
  newItems.value = {};
};

watch(
  () => props.tourId,
  (id) => id && load(),
  { immediate: true }
);

defineExpose({ reload: load, discardAll });
</script>
