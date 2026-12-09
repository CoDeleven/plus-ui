<template>
  <el-tree-select
    :model-value="modelValue"
    :data="options"
    :props="treeProps as any"
    value-key="id"
    node-key="id"
    :placeholder="placeholder"
    check-strictly
    filterable
    remote
    :remote-method="remoteSearch"
    :loading="searching"
    clearable
    lazy
    :load="loadNode"
    :cache-data="cacheOptions"
    style="width: 100%"
    @update:model-value="(value: string | number | undefined) => emit('update:modelValue', value ?? undefined)"
  />
</template>

<script setup lang="ts">
/**
 * Destination picker (country > city tree), same behaviour as the one on the old Itinerary page:
 * lazy tree from /destination/list, remote search via /destination/tree.
 */
import type { LoadFunction } from 'element-plus';
import { getDestination, listDestination, listDestinationTree } from '@/api/boxhilltravel_manager/destination';
import type { DestinationTreeOption, DestinationVO } from '@/api/boxhilltravel_manager/destination/types';

type DestinationOption = { id: string | number; label: string; children?: DestinationOption[]; isLeaf?: boolean };

const props = defineProps<{ modelValue?: string | number; placeholder?: string }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: string | number | undefined): void }>();

const treeProps = { value: 'id', label: 'label', children: 'children', isLeaf: 'isLeaf' };
const options = ref<DestinationOption[]>([]);
const cacheOptions = ref<DestinationOption[]>([]);
const searching = ref(false);
let searchTimer: ReturnType<typeof setTimeout> | undefined;

const hasChildLayer = (row: { level?: number | string | null }) => row.level == null || Number(row.level) < 3;
const toOption = (row: DestinationVO): DestinationOption => ({
  id: row.id,
  label: row.nameEn || row.name || String(row.id),
  isLeaf: !hasChildLayer(row)
});
const toTreeOption = (row: DestinationTreeOption): DestinationOption => ({
  id: row.id,
  label: row.label || row.nameEn || row.name || String(row.id),
  isLeaf: !hasChildLayer(row),
  children: row.children?.map(toTreeOption)
});

const childrenOf = async (parentId: string | number) => {
  const res = await listDestination({ parentId, pageNum: 1, pageSize: 10000 });
  return (res.data?.rows || []).map(toOption);
};

const loadRoot = async () => {
  options.value = await childrenOf(0);
};

const remoteSearch = (keyword: string) => {
  if (searchTimer) clearTimeout(searchTimer);
  const text = keyword.trim();
  if (!text) {
    loadRoot();
    return;
  }
  searchTimer = setTimeout(async () => {
    searching.value = true;
    try {
      const res = await listDestinationTree({ nameEn: text, pageNum: 1, pageSize: 10000 });
      options.value = (res.data || []).map(toTreeOption);
    } finally {
      searching.value = false;
    }
  }, 300);
};

const loadNode: LoadFunction = async (node, resolve) => {
  if (node.level === 0) {
    resolve(options.value);
    return;
  }
  const current = node.data as DestinationOption | undefined;
  if (!current || current.isLeaf) {
    resolve([]);
    return;
  }
  resolve(await childrenOf(current.id));
};

/** Make sure the current value shows its name even before the tree is expanded */
watch(
  () => props.modelValue,
  async (id) => {
    if (!id || cacheOptions.value.some((item) => String(item.id) === String(id))) return;
    const res = await getDestination(id);
    if (res.data) cacheOptions.value = [...cacheOptions.value, toOption(res.data)];
  },
  { immediate: true }
);

onMounted(loadRoot);
onBeforeUnmount(() => searchTimer && clearTimeout(searchTimer));
</script>
