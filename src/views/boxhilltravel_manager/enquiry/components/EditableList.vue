<template>
  <div class="editable-list">
    <div v-for="(item, index) in items" :key="index" class="el-row-item">
      <span class="el-bullet">{{ index + 1 }}.</span>
      <el-input :model-value="item" :disabled="disabled" :placeholder="placeholder" maxlength="300" @update:model-value="(value: string) => update(index, value)" />
      <template v-if="!disabled">
        <el-button link icon="ArrowUp" :disabled="index === 0" :aria-label="bt('teMoveUp')" @click="move(index, index - 1)" />
        <el-button link icon="ArrowDown" :disabled="index === items.length - 1" :aria-label="bt('teMoveDown')" @click="move(index, index + 1)" />
        <el-button link type="danger" icon="Delete" :aria-label="bt('delete')" @click="remove(index)" />
      </template>
    </div>
    <p v-if="!items.length" class="bht-cell-sub">{{ emptyText }}</p>
    <el-button v-if="!disabled" link type="primary" icon="Plus" @click="add">{{ addText }}</el-button>
  </div>
</template>

<script setup lang="ts">
import { useBoxhillI18n } from '../../useBoxhillI18n';

defineProps<{ disabled?: boolean; placeholder?: string; addText: string; emptyText: string }>();
const items = defineModel<string[]>({ default: () => [] });
const { bt } = useBoxhillI18n();

const update = (index: number, value: string) => {
  const next = [...items.value];
  next[index] = value;
  items.value = next;
};
const add = () => (items.value = [...items.value, '']);
const remove = (index: number) => (items.value = items.value.filter((_, i) => i !== index));
const move = (from: number, to: number) => {
  const next = [...items.value];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  items.value = next;
};
</script>

<style scoped>
.editable-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.el-row-item {
  display: flex;
  align-items: center;
  gap: 6px;
}

.el-row-item .el-button + .el-button {
  margin-left: 0;
}

.el-bullet {
  width: 22px;
  flex: 0 0 22px;
  text-align: right;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
