import { useRouter } from 'vue-router';
import modal from '@/plugins/modal';
import { resolveMenuPath } from '@/router/menuPath';
import { usePermissionStore } from '@/store/modules/permission';
import { useBoxhillI18n } from './useBoxhillI18n';

/**
 * Open another admin page by its component (e.g. 'boxhilltravel_manager/order'), using the URL
 * of its menu row, never a guessed path (see router/menuPath.ts).
 */
export const useMenuNav = () => {
  const router = useRouter();
  const permissionStore = usePermissionStore();
  const { bt } = useBoxhillI18n();

  const pathOf = (component: string): string | undefined =>
    resolveMenuPath(component, {
      menuTree: permissionStore.getSidebarRoutes() as any,
      registered: router.getRoutes() as any
    });

  const openPage = (component: string, query?: Record<string, string>) => {
    const path = pathOf(component);
    if (path) router.push({ path, query });
    else modal.msgWarning(bt('homePageNotInMenu'));
  };

  return { pathOf, openPage };
};
