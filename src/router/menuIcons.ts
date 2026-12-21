/**
 * Side-menu icons: every menu and sub-menu item gets one.
 *
 * Menu icons come from the menu data (System > Menu, field "icon"). An item shows no icon when that
 * field is empty, "#", or names an icon the admin screen does not have (src/assets/icons/svg).
 * Such items get a fallback here, chosen by the page (component) or the directory (path), so the
 * menu data does not have to be changed. An icon set in the menu data always wins when it exists.
 */
import type { RouteRecordRaw } from 'vue-router';

/** Names of the icons in src/assets/icons/svg (the ones <svg-icon> can draw) */
const SVG_ICONS = new Set(
  Object.keys(import.meta.glob('../assets/icons/svg/*.svg')).map(path => path.replace(/^.*\/([^/]+)\.svg$/, '$1'))
);

/** Fallback per page component (without `/index`) */
const PAGE_ICONS: Record<string, string> = {
  // BoxHillTravel
  'boxhilltravel_manager/tour': 'guide',
  'boxhilltravel_manager/hot_deal_tour': 'money',
  'boxhilltravel_manager/featured_tour': 'star',
  'boxhilltravel_manager/departure': 'date',
  'boxhilltravel_manager/tour_itinerary': 'list',
  'boxhilltravel_manager/tour_itinerary_activity': 'time',
  'boxhilltravel_manager/tour_service_item': 'checkbox',
  'boxhilltravel_manager/tour_editor': 'edit',
  'boxhilltravel_manager/destination': 'international',
  'boxhilltravel_manager/destination_editor': 'edit',
  'boxhilltravel_manager/featured_destination': 'star',
  'boxhilltravel_manager/destination_page_content': 'documentation',
  'boxhilltravel_manager/destination_tag': 'tab',
  'boxhilltravel_manager/order': 'shopping',
  'boxhilltravel_manager/order_arrivals': 'guide',
  'boxhilltravel_manager/customer_user': 'peoples',
  'boxhilltravel_manager/review': 'rate',
  'boxhilltravel_manager/contact_us': 'email',
  'boxhilltravel_manager/enquiry': 'message',
  'boxhilltravel_manager/tm_proposal': 'documentation',
  'boxhilltravel_manager/resource_hotel': 'company',
  'boxhilltravel_manager/resource_sight': 'eye-open',
  'boxhilltravel_manager/resource_experience': 'skill',
  'boxhilltravel_manager/resource_restaurant': 'food',
  'boxhilltravel_manager/resource_package': 'ship',
  'boxhilltravel_manager/resource_vehicle': 'car',
  'boxhilltravel_manager/resource_guide': 'people',
  'boxhilltravel_manager/resource_transport': 'train',
  'boxhilltravel_manager/resource_service': 'tool',
  'boxhilltravel_manager/resource_rate_card': 'money',
  'boxhilltravel_manager/home_banner': 'picture',
  'boxhilltravel_manager/faq_group': 'list',
  'boxhilltravel_manager/faq_item': 'question',
  // System / monitoring / tools / workflow / demo
  'system/user': 'user',
  'system/role': 'peoples',
  'system/menu': 'tree-table',
  'system/dept': 'tree',
  'system/post': 'post',
  'system/dict': 'dict',
  'system/config': 'edit',
  'system/notice': 'message',
  'system/oss': 'upload',
  'system/client': 'international',
  'system/tenant': 'company',
  'system/tenantPackage': 'form',
  'system/social': 'link',
  'monitor/online': 'online',
  'monitor/admin': 'dashboard',
  'monitor/cache': 'redis',
  'monitor/snailjob': 'job',
  'monitor/snailai': 'skill',
  'monitor/operlog': 'form',
  'monitor/logininfo': 'logininfo',
  'tool/gen': 'code',
  'workflow/category': 'category',
  'workflow/spel': 'input',
  'workflow/processDefinition': 'process-definition',
  'workflow/processInstance': 'tree-table',
  'workflow/task/allTaskWaiting': 'waiting',
  'workflow/task/myDocument': 'guide',
  'workflow/task/taskWaiting': 'waiting',
  'workflow/task/taskFinish': 'finish',
  'workflow/task/taskCopyList': 'my-copy',
  'workflow/leave': 'form',
  'demo/demo': 'table',
  'demo/tree': 'tree-table',
  'ai/chat': 'message'
};

/** Fallback per directory path (last path segment) */
const DIRECTORY_ICONS: Record<string, string> = {
  system: 'system',
  monitor: 'monitor',
  tool: 'tool',
  demo: 'example',
  workflow: 'workflow',
  task: 'my-task',
  log: 'log',
  processMonitor: 'monitor',
  boxhilltravel_manager: 'example',
  'boxhilltravel-tours': 'example'
};

const DEFAULT_PAGE_ICON = 'documentation';
const DEFAULT_DIRECTORY_ICON = 'nested';

/** True when <svg-icon> can draw this icon (an icon file of the admin screen, or an Iconify "set:name") */
export const isUsableMenuIcon = (icon: unknown): boolean => {
  const name = String(icon ?? '')
    .trim()
    .replace(/^i-/, '');
  if (!name || name === '#') return false;
  return name.includes(':') || SVG_ICONS.has(name);
};

const componentKey = (component: unknown) =>
  String(component ?? '')
    .replace(/^\/+/, '')
    .replace(/\/index$/, '')
    .replace(/^boxhilltravel-tours\//, 'boxhilltravel_manager/');

const lastSegment = (path: unknown) => String(path ?? '').replace(/\/+$/, '').split('/').pop() || '';

/** The icon an item should show: its own when usable, otherwise a fallback */
export const menuIconFor = (route: Pick<RouteRecordRaw, 'path' | 'component' | 'children' | 'meta'>): string => {
  const own = route.meta?.icon;
  if (isUsableMenuIcon(own)) return String(own);
  const component = typeof route.component === 'string' || route.component instanceof String ? componentKey(route.component) : '';
  const byPage = PAGE_ICONS[component];
  if (byPage) return byPage;
  const byPath = DIRECTORY_ICONS[lastSegment(route.path)];
  if (byPath) return byPath;
  const isDirectory = !component || component === 'Layout' || component === 'ParentView' || !!route.children?.length;
  return isDirectory ? DEFAULT_DIRECTORY_ICON : DEFAULT_PAGE_ICON;
};

/**
 * Give every item of a raw backend menu tree (before components are resolved) an icon it can draw.
 * Changes the tree in place and returns it.
 */
export const fillMenuIcons = <T extends RouteRecordRaw>(routes: T[]): T[] => {
  routes.forEach(route => {
    if (route.meta) {
      const icon = menuIconFor(route);
      if (icon !== route.meta.icon) route.meta = { ...route.meta, icon };
    }
    if (route.children?.length) fillMenuIcons(route.children as T[]);
  });
  return routes;
};
