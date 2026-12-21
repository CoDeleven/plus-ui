<!--
  The five steps of a booked order with what is missing in plain words. `compact` is the list
  column: one coloured mark per step, the missing words in the tooltip.
-->
<template>
  <div v-if="compact" class="tps-compact">
    <el-tooltip v-for="step in steps" :key="step.key" placement="top" :show-after="200" :disabled="step.state === 'na'">
      <template #content>
        <strong>{{ bt(`tpStep${step.key}`) }}</strong>
        <div v-if="step.state === 'done'">{{ step.summary }}</div>
        <div v-for="line in step.missing" :key="line">{{ line }}</div>
      </template>
      <span class="tps-dot" :class="`is-${step.state}`" :aria-label="`${bt(`tpStep${step.key}`)}: ${step.state}`">
        <el-icon v-if="step.state === 'done'"><Check /></el-icon>
        <el-icon v-else-if="step.state === 'late'"><WarningFilled /></el-icon>
        <span v-else-if="step.state === 'todo'">{{ bt(`tpCol${step.key}`).slice(0, 1) }}</span>
        <span v-else>-</span>
      </span>
    </el-tooltip>
    <el-tooltip v-if="changes" placement="top" :content="bt('tpChanged')">
      <el-tag type="danger" size="small" effect="dark" class="tps-changed">!</el-tag>
    </el-tooltip>
  </div>
  <div v-else class="tps">
    <div v-for="(step, i) in steps" :key="step.key" class="tps-step" :class="`is-${step.state}`">
      <div class="tps-head">
        <span class="tps-num">
          <el-icon v-if="step.state === 'done'"><Check /></el-icon>
          <el-icon v-else-if="step.state === 'late'"><WarningFilled /></el-icon>
          <template v-else>{{ i + 1 }}</template>
        </span>
        <strong>{{ bt(`tpStep${step.key}`) }}</strong>
      </div>
      <div class="tps-summary">{{ step.state === 'na' ? bt('tpNa') : step.summary }}</div>
      <ul v-if="step.missing.length" class="tps-missing">
        <li v-for="line in step.missing" :key="line">{{ line }}</li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { TripStep } from '@/api/boxhilltravel_manager/order_trip/tripProgress';
import { useBoxhillI18n } from '../../useBoxhillI18n';

defineProps<{ steps: TripStep[]; compact?: boolean; changes?: number }>();
const { bt } = useBoxhillI18n();
</script>

<style scoped>
.tps {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}

.tps-step {
  padding: 8px 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-top: 3px solid var(--el-color-warning);
  border-radius: 6px;
  background: var(--el-bg-color);
  min-width: 0;
}

.tps-step.is-done {
  border-top-color: var(--el-color-success);
}

.tps-step.is-late {
  border-top-color: var(--el-color-danger);
  background: var(--el-color-danger-light-9);
}

.tps-step.is-na {
  border-top-color: var(--el-border-color);
  color: var(--el-text-color-secondary);
}

.tps-head {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tps-num {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  font-size: 12px;
  color: #fff;
  background: var(--el-color-warning);
  flex: none;
}

.is-done .tps-num {
  background: var(--el-color-success);
}

.is-late .tps-num {
  background: var(--el-color-danger);
}

.is-na .tps-num {
  background: var(--el-border-color);
}

.tps-summary {
  margin: 4px 0 0 26px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.tps-missing {
  margin: 4px 0 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--el-text-color-regular);
}

.is-late .tps-missing {
  color: var(--el-color-danger);
}

.tps-compact {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}

.tps-dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  font-size: 11px;
  color: #fff;
  background: var(--el-color-warning);
}

.tps-dot.is-done {
  background: var(--el-color-success);
}

.tps-dot.is-late {
  background: var(--el-color-danger);
}

.tps-dot.is-na {
  color: var(--el-text-color-placeholder);
  background: var(--el-fill-color);
}

.tps-changed {
  margin-left: 2px;
}
</style>
