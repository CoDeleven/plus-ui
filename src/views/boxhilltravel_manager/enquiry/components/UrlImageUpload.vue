<template>
  <div class="url-image-upload">
    <image-upload v-if="!disabled" :model-value="shown" :limit="1" :file-size="10" :file-type="['webp', 'jpg', 'jpeg', 'png']" :is-show-tip="false" @update:model-value="onUpload" />
    <el-image v-else-if="modelValue" :src="modelValue" fit="cover" class="url-image-upload__img" />
    <span v-else class="bht-cell-sub">-</span>
  </div>
</template>

<script setup lang="ts">
/**
 * Picture upload that keeps the file's URL (e.g. https://static.boxhilltravel.com/static/…), which is
 * what the quote page reads (highlights, extras, advisor photo). The shared image-upload component
 * gives OSS ids, so the URL is looked up after the upload. The website serves it as WebP.
 */
import { listByIds } from '@/api/system/oss';

defineProps<{ disabled?: boolean }>();
const modelValue = defineModel<string | null | undefined>();

/** image-upload shows a list of URLs as they are */
const shown = computed(() => (modelValue.value ? [modelValue.value] : []));

const onUpload = async (value: string) => {
  const ossId = String(value || '').split(',').filter(Boolean)[0];
  if (!ossId) {
    modelValue.value = null;
    return;
  }
  const res = await listByIds(ossId);
  modelValue.value = res.data?.[0]?.url || null;
};
</script>

<style scoped>
.url-image-upload :deep(.el-upload--picture-card),
.url-image-upload :deep(.el-upload-list__item) {
  width: 96px;
  height: 72px;
}

.url-image-upload__img {
  width: 96px;
  height: 72px;
  border-radius: 4px;
}
</style>
