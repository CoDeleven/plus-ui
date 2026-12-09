/**
 * Find the real URL of a menu page at runtime.
 *
 * Page URLs come from the backend menu (sys_menu → getRouters), not from the file path of the
 * page: production can serve `views/boxhilltravel_manager/contact_us/index.vue` under any path
 * its menu row says. So links between pages must look the page up by its component instead of
 * hard-coding `/boxhilltravel_manager/...`.
 */
import { normalizeMenuComponent } from '@/router/menuLayout';

interface MenuNode {
  path: string;
  meta?: Record<string | number | symbol, unknown>;
  children?: MenuNode[];
}

const joinPath = (parent: string, path: string) => (path.startsWith('/') ? path : `${parent.replace(/\/$/, '')}/${path}`);

/** Normalised component of a menu node (`boxhilltravel_manager/contact_us`), from meta.componentPath or a regrouped title. */
const componentOf = (node: MenuNode): string => {
  const fromComponent = normalizeMenuComponent(node.meta?.componentPath);
  return fromComponent || '';
};

const isUsablePath = (path: string) => Boolean(path) && !path.includes(':') && !/^https?:/i.test(path) && !path.includes('*');

/** Full path of the menu page whose component is `component`, walking a menu tree (sidebar routes). */
export const findPathInMenuTree = (nodes: MenuNode[] | undefined, component: string, parentPath = ''): string | undefined => {
  for (const node of nodes ?? []) {
    const path = joinPath(parentPath, node.path ?? '');
    if (isUsablePath(path) && (componentOf(node) === component || node.meta?.title === component)) return path;
    const found = findPathInMenuTree(node.children, component, path);
    if (found) return found;
  }
  return undefined;
};

/** Path of the registered route (router.getRoutes(), already full paths) whose component is `component`. */
export const findPathInRegisteredRoutes = (routes: MenuNode[], component: string): string | undefined =>
  routes.find(route => isUsablePath(route.path) && (componentOf(route) === component || route.meta?.title === component))?.path;

/**
 * Real URL of a menu page, or undefined when this user has no such menu.
 * `component` is the page's component without `/index`, e.g. 'boxhilltravel_manager/contact_us'.
 * Never guesses a URL: a guessed one is exactly what produced the 404s.
 */
export const resolveMenuPath = (component: string, sources: { menuTree?: MenuNode[]; registered?: MenuNode[] }): string | undefined => {
  const key = normalizeMenuComponent(component);
  return findPathInMenuTree(sources.menuTree, key) ?? findPathInRegisteredRoutes(sources.registered ?? [], key);
};
