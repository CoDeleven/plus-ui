<template>
  <el-select :model-value="modelValue ?? undefined" clearable :placeholder="bt('tmQAnyDay')" style="width: 100%" @update:model-value="(v: number | undefined) => (modelValue = v ?? null)">
    <el-option v-for="n in dayCount" :key="n" :label="bt('teDayN', { n })" :value="n" />
  </el-select>
</template>

<script setup lang="ts">
/** Picks a day of the proposal (1..dayCount) */
import { useBoxhillI18n } from '../../useBoxhillI18n';

defineProps<{ dayCount: number }>();
const modelValue = defineModel<number | null | undefined>();
const { bt } = useBoxhillI18n();
</script>
