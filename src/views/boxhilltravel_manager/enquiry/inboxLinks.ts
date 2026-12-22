/**
 * Where links to the merged Enquiries page go (also the old Messages addresses).
 */
import type { LocationQuery, LocationQueryRaw, RouteLocationRaw } from 'vue-router';
import { resolveMenuPath } from '@/router/menuPath';
import router from '@/router';
import { usePermissionStore } from '@/store/modules/permission';

export const ENQUIRY_COMPONENT = 'boxhilltravel_manager/enquiry';
/** Address of the page when the menu does not say otherwise (the backend row and the fallback use it) */
export const ENQUIRY_DEFAULT_PATH = '/boxhilltravel_manager/enquiry';

/** The page's real address from the menu the user got */
export const enquiryPagePath = (): string => {
  try {
    return (
      resolveMenuPath(ENQUIRY_COMPONENT, {
        menuTree: usePermissionStore().getSidebarRoutes() as any,
        registered: router.getRoutes() as any
      }) || ENQUIRY_DEFAULT_PATH
    );
  } catch {
    return ENQUIRY_DEFAULT_PATH;
  }
};

/**
 * An old Messages link (`?id=`, `?readStatus=0`) as an Enquiries link: a record opens on its own
 * tab; a list link opens Other messages, unread only when it asked for unread.
 */
export const messagesQueryToEnquiry = (query: LocationQuery | LocationQueryRaw = {}): LocationQueryRaw => {
  const first = (key: string) => {
    const value = (query as any)[key];
    return Array.isArray(value) ? value[0] : value;
  };
  const id = first('id');
  if (id != null && id !== '') return { id: String(id) };
  const out: LocationQueryRaw = { tab: 'other' };
  if (String(first('readStatus') ?? '') === '0' || String(first('unread') ?? '') === '1') out.unread = '1';
  return out;
};

export const enquiryPageLocation = (messagesQuery?: LocationQuery | LocationQueryRaw): RouteLocationRaw => ({
  path: enquiryPagePath(),
  query: messagesQueryToEnquiry(messagesQuery)
});
