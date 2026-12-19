<template>
  <div ref="container" class="warm-flow-designer-page">
    <iframe ref="iframe" :src="iframeUrl" frameborder="0" class="warm-flow-designer-page__iframe"></iframe>
  </div>
</template>

<script setup name="WarmFlow" lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import tab from '@/plugins/tab';
import { getToken } from '@/utils/auth';

const route = useRoute();
// definitionId is the process definition id to query,
// disabled indicates whether it is editable, e.g. not editable or savable when viewing
const iframeUrl = ref('');
const baseUrl = import.meta.env.VITE_APP_BASE_API;

const onDesignerMessage = (event: MessageEvent) => {
  if (event.data?.method === 'close') {
    close();
  }
};
const open = async (definitionId, disabled) => {
  const url = baseUrl + `/warm-flow-ui/index.html?id=${definitionId}&onlyDesignShow=true`;
  iframeUrl.value = url + '&Authorization=Bearer ' + getToken() + '&clientid=' + import.meta.env.VITE_APP_CLIENT_ID;
};
/** Close button */
function close() {
  const obj = {
    path: '/workflow/processDefinition',
    query: { activeName: route.query.activeName }
  };
  tab.closeOpenPage(obj);
}

onMounted(() => {
  window.addEventListener('message', onDesignerMessage);
  open(route.query.definitionId, route.query.disabled);
});

onBeforeUnmount(() => {
  window.removeEventListener('message', onDesignerMessage);
});
/**
 * Expose child component methods
 */
defineExpose({
  open
});
</script>

<style lang="scss" scoped>
.warm-flow-designer-page {
  width: 100%;
  height: calc(100vh - 123px);
  overflow: hidden;
}

.warm-flow-designer-page__iframe {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
