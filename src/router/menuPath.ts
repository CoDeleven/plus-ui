/**
 * Find the real URL of a menu page at runtime.
 *
 * Page URLs come from the backend menu (sys_menu → getRouters), not from the file path of the
 * page: production can serve `views/boxhilltravel_manager/contact_us/index.vue` under any path
 * its menu row says. So links between pages must look the page up by its component instead of
 * hard-coding `/boxhilltravel_manager/...`.
 */
import { normalizeMenuComponent } from '@/router/menuLayout';
import { menuTitleAliases } from '@/lang/menuTitles';

interface MenuNode {
  path: string;
  meta?: Record<string | number | symbol, unknown>;
  children?: MenuNode[];
}

const joinPath = (parent: string, path: string) => (path.startsWith('/') ? path : `${parent.replace(/\/$/, '')}/${path}`);

/**
 * Normalised component (`boxhilltravel_manager/contact_us`), also for the spellings the page loader
 * accepts (`views/…`, `….vue`, `boxhilltravel-tours` anywhere), so a page that opens from the side
 * menu is always found here too.
 */
const looseComponent = (value: unknown): string =>
  normalizeMenuComponent(
    String(value ?? '')
      .trim()
      .replace(/\.vue$/, '')
      .replace(/^\/*(src\/)?views\//, '')
      .replace(/boxhilltravel-tours/g, 'boxhilltravel_manager')
  );

/** Normalised component of a menu node, from meta.componentPath */
const componentOf = (node: MenuNode): string => looseComponent(node.meta?.componentPath);

/** Page key of a menu title: a regrouped title is the key itself; a backend name is looked up in the aliases (e.g. 联系我们) */
const titleKeyOf = (node: MenuNode): string => {
  const title = String(node.meta?.title ?? '');
  return menuTitleAliases[title] ?? title;
};

/** A page menu matches by its component, or (pages only, not directories) by its name */
const matches = (node: MenuNode, component: string) =>
  componentOf(node) === component || (!node.children?.length && titleKeyOf(node) === component);

const isUsablePath = (path: string) => Boolean(path) && !path.includes(':') && !/^https?:/i.test(path) && !path.includes('*');

/** Full path of the menu page whose component is `component`, walking a menu tree (sidebar routes). */
export const findPathInMenuTree = (nodes: MenuNode[] | undefined, component: string, parentPath = ''): string | undefined => {
  for (const node of nodes ?? []) {
    const path = joinPath(parentPath, node.path ?? '');
    if (isUsablePath(path) && matches(node, component)) return path;
    const found = findPathInMenuTree(node.children, component, path);
    if (found) return found;
  }
  return undefined;
};

/** Path of the registered route (router.getRoutes(), already full paths) whose component is `component`. */
export const findPathInRegisteredRoutes = (routes: MenuNode[], component: string): string | undefined =>
  routes.find(route => isUsablePath(route.path) && matches(route, component))?.path;

/**
 * Real URL of a menu page, or undefined when this user has no such menu.
 * `component` is the page's component without `/index`, e.g. 'boxhilltravel_manager/contact_us'.
 * Never guesses a URL: a guessed one is exactly what produced the 404s.
 */
export const resolveMenuPath = (component: string, sources: { menuTree?: MenuNode[]; registered?: MenuNode[] }): string | undefined => {
  const key = looseComponent(component);
  return findPathInMenuTree(sources.menuTree, key) ?? findPathInRegisteredRoutes(sources.registered ?? [], key);
};
