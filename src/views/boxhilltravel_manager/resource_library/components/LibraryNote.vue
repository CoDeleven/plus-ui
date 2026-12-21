<!--
  Small line under a hotel or activity in the quote editor:
  - picked from the library: "From library" (a copy: edits here only change this quote);
  - typed by hand, for staff who may add to the library: "Save to library" (a choice of library
    when more than one is allowed).
-->
<template>
  <div v-if="linked || canSave" class="rl-note">
    <el-tooltip v-if="linked" :content="bt('rlCopyTooltip')" placement="top" :show-after="300">
      <el-tag size="small" type="success" effect="plain" disable-transitions><el-icon class="rl-note-icon"><Collection /></el-icon>{{ bt('rlFromLibraryTag') }}</el-tag>
    </el-tooltip>
    <template v-else>
      <el-dropdown v-if="(saveTypes?.length || 0) > 1" trigger="click" @command="(type: ResourceType) => emit('save', type)">
        <el-button link type="primary" size="small" icon="FolderAdd">{{ bt('rlSaveToLibrary') }}<el-icon class="el-icon--right"><ArrowDown /></el-icon></el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item v-for="type in saveTypes" :key="type" :command="type">{{ bt(`rlSaveAs${type}`) }}</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
      <el-button v-else link type="primary" size="small" icon="FolderAdd" @click="emit('save', saveTypes?.[0])">{{ bt('rlSaveToLibrary') }}</el-button>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { ResourceType } from '@/api/boxhilltravel_manager/resource/types';
import { useBoxhillI18n } from '../../useBoxhillI18n';

defineProps<{ linked: boolean; canSave: boolean; saveTypes?: ResourceType[] }>();
const emit = defineEmits<{ save: [type?: ResourceType] }>();
const { bt } = useBoxhillI18n();
</script>

<style scoped>
.rl-note {
  margin-top: 4px;
  line-height: 1;
}

.rl-note-icon {
  margin-right: 3px;
  vertical-align: -2px;
}
</style>
