<template>
  <div v-loading="true" class="p-2 page-shell" style="min-height: 200px" />
</template>

<script setup name="CustomerContactUs" lang="ts">
/**
 * Messages was merged into Enquiries (owner decision): this address (the backend menu row, the
 * old /customer-messages link, bookmarks) now opens Bookings > Enquiries, on the Other messages
 * tab, or on the record when an id is given. See enquiry/inbox.ts.
 */
import { onActivated } from 'vue';
import { type RouteLocationNormalized, useRoute, useRouter } from 'vue-router';
import { useTagsViewStore } from '@/store/modules/tagsView';
import { enquiryPageLocation } from '../enquiry/inboxLinks';

const route = useRoute();
const router = useRouter();
const tagsView = useTagsViewStore();

const forward = async () => {
  const from = { ...route } as RouteLocationNormalized;
  await router.replace(enquiryPageLocation(route.query));
  // No "Messages" tab left behind in the open-pages bar
  tagsView.delView(from);
};
forward();
// The page may be kept alive by the tab cache: forward again whenever it is shown
onActivated(() => {
  if (route.path === router.currentRoute.value.path) forward();
});
</script>
