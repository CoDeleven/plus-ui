/**
 * BoxHillTravel side-menu layout, applied on the frontend.
 *
 * The backend menu table (sys_menu) puts every travel page under one directory
 * ("BoxHillTravel管理"). This file regroups those pages into clear groups (Tours, Destinations,
 * Orders & Customers, Website) when the menu loads. Only the menu tree is changed:
 * - every page keeps its URL (e.g. /boxhilltravel_manager/tour), so links, bookmarks and the
 *   pages that open each other keep working;
 * - pages are matched by their component, wherever the backend put them, and only pages the
 *   backend returned for the signed-in user are shown, so role permissions are unchanged;
 * - a travel page that is not listed here stays where the backend put it.
 * Names (English / Chinese) live in `src/lang/menuTitles.ts` under the keys used here.
 */
import type { RouteRecordRaw } from 'vue-router';

export interface MenuGroup {
  /** Key in `menuTitles` for the group name */
  title: string;
  /** Virtual path of the group (it is not a page, it only opens/closes the group) */
  path: string;
  name: string;
  icon: string;
  /** Page components in display order (without `/index`) */
  pages: string[];
}

export const MENU_GROUPS: MenuGroup[] = [
  {
    title: 'group:tours',
    path: '/bht-tours',
    name: 'BhtTours',
    icon: 'guide',
    pages: [
      'boxhilltravel_manager/tour',
      'boxhilltravel_manager/hot_deal_tour',
      'boxhilltravel_manager/featured_tour',
      'boxhilltravel_manager/departure',
      'boxhilltravel_manager/tour_itinerary',
      'boxhilltravel_manager/tour_itinerary_activity',
      'boxhilltravel_manager/tour_service_item'
    ]
  },
  {
    title: 'group:destinations',
    path: '/bht-destinations',
    name: 'BhtDestinations',
    icon: 'international',
    pages: [
      'boxhilltravel_manager/destination',
      'boxhilltravel_manager/featured_destination',
      'boxhilltravel_manager/destination_page_content',
      'boxhilltravel_manager/destination_tag'
    ]
  },
  {
    title: 'group:orders',
    path: '/bht-orders',
    name: 'BhtOrders',
    icon: 'shopping',
    pages: [
      'boxhilltravel_manager/order',
      'boxhilltravel_manager/order_arrivals',
      'boxhilltravel_manager/customer_user',
      'boxhilltravel_manager/review',
      'boxhilltravel_manager/contact_us',
      'boxhilltravel_manager/enquiry',
      'boxhilltravel_manager/tm_proposal'
    ]
  },
  {
    // Hotels, sights and experiences staff pick when writing a tailor-made quote
    title: 'group:library',
    path: '/bht-library',
    name: 'BhtLibrary',
    icon: 'component',
    pages: [
      'boxhilltravel_manager/resource_hotel',
      'boxhilltravel_manager/resource_package',
      'boxhilltravel_manager/resource_sight',
      'boxhilltravel_manager/resource_experience',
      'boxhilltravel_manager/resource_restaurant',
      'boxhilltravel_manager/resource_vehicle',
      'boxhilltravel_manager/resource_guide',
      'boxhilltravel_manager/resource_transport',
      'boxhilltravel_manager/resource_service',
      'boxhilltravel_manager/resource_rate_card'
    ]
  },
  {
    title: 'group:website',
    path: '/bht-website',
    name: 'BhtWebsite',
    icon: 'tab',
    pages: ['boxhilltravel_manager/home_banner', 'boxhilltravel_manager/faq_group', 'boxhilltravel_manager/faq_item']
  }
];

/**
 * Pages kept out of the side menu even when the backend menu (sys_menu) still lists them.
 * Featured destinations has no backend API yet, so its page could only show errors.
 */
export const HIDDEN_MENU_PAGES = new Set<string>(['boxhilltravel_manager/featured_destination']);

const pageGroup = new Map<string, { group: MenuGroup; order: number }>();
MENU_GROUPS.forEach(group => group.pages.forEach((page, order) => pageGroup.set(page, { group, order })));

/** `boxhilltravel_manager/tour/index` → `boxhilltravel_manager/tour` (also accepts the old `boxhilltravel-tours/` folder) */
export const normalizeMenuComponent = (value: unknown): string =>
  String(value ?? '')
    .replace(/^\/+/, '')
    .replace(/\/index$/, '')
    .replace(/^boxhilltravel-tours\//, 'boxhilltravel_manager/');

const joinPath = (parent: string, path: string) => (path.startsWith('/') ? path : `${parent.replace(/\/$/, '')}/${path}`);

/** Key in MENU_GROUPS for a backend page menu, or undefined when it is not regrouped */
export const regroupedPageOf = (component: unknown): string | undefined => {
  if (typeof component !== 'string' && !(component instanceof String)) return undefined;
  const key = normalizeMenuComponent(component);
  return pageGroup.has(key) ? key : undefined;
};

/**
 * Give regrouped pages their new name (the `menuTitles` key) in the routes that are registered,
 * so page tabs and the browser title match the side menu. Paths are not touched.
 */
export const retitleRegroupedPages = (routes: RouteRecordRaw[]) => {
  routes.forEach(route => {
    const key = regroupedPageOf(route.component);
    if (key) route.meta = { ...route.meta, title: key };
    if (route.children?.length) retitleRegroupedPages(route.children);
  });
};

/**
 * Regroup the backend menu tree (raw data from getRouters, before components are resolved).
 * Returns a new top-level list; the input is modified (pass a copy).
 */
export const regroupMenus = (routes: RouteRecordRaw[]): RouteRecordRaw[] => {
  const moved = new Map<MenuGroup, { order: number; route: RouteRecordRaw }[]>();
  let insertAt = -1;

  // Detach regrouped pages from wherever they are; returns true when the list lost a page
  const detach = (list: RouteRecordRaw[], parentPath: string, topIndex: number): boolean => {
    let lost = false;
    for (let i = list.length - 1; i >= 0; i--) {
      const route = list[i];
      const fullPath = joinPath(parentPath, route.path);
      const key = regroupedPageOf(route.component);
      if (key) {
        const { group, order } = pageGroup.get(key)!;
        // Absolute path: the side menu links to the page's real URL, unchanged
        const page: RouteRecordRaw = {
          ...route,
          path: fullPath,
          meta: { ...route.meta, title: key },
          ...(HIDDEN_MENU_PAGES.has(key) ? { hidden: true } : {})
        } as RouteRecordRaw;
        if (!moved.has(group)) moved.set(group, []);
        moved.get(group)!.push({ order, route: page });
        list.splice(i, 1);
        lost = true;
        if (insertAt === -1 || topIndex < insertAt) insertAt = topIndex;
        continue;
      }
      if (route.children?.length && detach(route.children, fullPath, topIndex)) {
        lost = true;
        // A directory emptied by the regrouping is removed
        if (route.children.length === 0) list.splice(i, 1);
      }
    }
    return lost;
  };

  for (let i = routes.length - 1; i >= 0; i--) {
    const route = routes[i];
    if (regroupedPageOf(route.component)) {
      // A page at the top level (unusual); handled like the others
      detach([route], '', i) && routes.splice(i, 1);
    } else if (route.children?.length && detach(route.children, joinPath('', route.path), i)) {
      if (route.children.length === 0) {
        routes.splice(i, 1);
      } else {
        // Leftover travel pages unknown to this layout: keep their directory, after the groups
        route.meta = { ...route.meta, menuLeftover: true };
      }
    }
  }
  if (moved.size === 0) return routes;

  const groups: RouteRecordRaw[] = MENU_GROUPS.filter(group => moved.get(group)?.some(p => !p.route.hidden)).map(
    group =>
      ({
        path: group.path,
        name: group.name,
        component: 'Layout',
        hidden: false,
        alwaysShow: true,
        redirect: 'noRedirect',
        meta: { title: group.title, icon: group.icon, noCache: false, link: null, menuGroup: true },
        children: moved
          .get(group)!
          .sort((a, b) => a.order - b.order)
          .map(p => p.route)
      }) as unknown as RouteRecordRaw
  );
  // Groups take the place of the first directory that held travel pages
  const at = Math.min(Math.max(insertAt, 0), routes.length);
  const leftoverIndex = routes.findIndex(r => r.meta?.menuLeftover);
  const result = [...routes];
  result.splice(leftoverIndex >= 0 && leftoverIndex <= at ? leftoverIndex : at, 0, ...groups);
  return result;
};

/**
 * The chain of menus (group → page) that leads to `path` in a regrouped tree, for the breadcrumb.
 * Only returned when the page sits in one of the groups above.
 */
export const findGroupTrail = (routes: RouteRecordRaw[], path: string): RouteRecordRaw[] | undefined => {
  for (const group of routes) {
    if (!group.meta?.menuGroup) continue;
    const page = group.children?.find(child => child.path === path);
    if (page) return [group, page];
  }
  return undefined;
};
