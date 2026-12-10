import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import modal from '@/plugins/modal';
import { menuTitles } from '@/lang/menuTitles';
import { normalizeMenuComponent } from '@/router/menuLayout';
import { resolveMenuPath } from '@/router/menuPath';
import { usePermissionStore } from '@/store/modules/permission';
import { checkPermi } from '@/utils/permission';
import { useBoxhillI18n } from './useBoxhillI18n';

/** List permission of a travel page: 'boxhilltravel_manager/contact_us' → 'boxhilltravel_manager:contact_us:list' */
export const listPermissionOf = (component: string): string => `${normalizeMenuComponent(component).replace(/\//g, ':')}:list`;

/**
 * Open another admin page by its component (e.g. 'boxhilltravel_manager/order'), using the URL
 * of its menu row, never a guessed path (see router/menuPath.ts).
 */
export const useMenuNav = () => {
  const router = useRouter();
  const permissionStore = usePermissionStore();
  const { bt } = useBoxhillI18n();
  const { locale } = useI18n();

  const pathOf = (component: string): string | undefined =>
    resolveMenuPath(component, {
      menuTree: permissionStore.getSidebarRoutes() as any,
      registered: router.getRoutes() as any
    });

  const pageName = (component: string) => {
    const key = normalizeMenuComponent(component);
    const entry = menuTitles[key];
    if (!entry) return key;
    return String(locale.value).startsWith('zh') ? entry.zh : entry.en;
  };

  /**
   * Say plainly why a page cannot be opened: the user's role does not allow it, or the role allows it
   * but the backend menu (System > Menu) has no row for that page, so it has no URL.
   */
  const warnUnavailable = (component: string, permission = listPermissionOf(component)) => {
    const page = pageName(component);
    if (!checkPermi([permission])) modal.msgWarning(bt('homeNoAccess', { page }));
    else modal.msgWarning(bt('homePageMissingFromMenu', { page, component: `${normalizeMenuComponent(component)}/index` }));
  };

  const openPage = (component: string, query?: Record<string, string>) => {
    const path = pathOf(component);
    if (path) router.push({ path, query });
    else warnUnavailable(component);
  };

  return { pathOf, openPage, warnUnavailable };
};
