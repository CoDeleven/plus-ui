/**
 * Booking pages the backend menu (sys_menu) may not have a row for.
 *
 * On production some travel pages exist in the admin and in the API but have no menu row, so they
 * had no URL: the home page said "missing from the admin menu" (Messages, 2026-12-10). For each page
 * below that the backend menu does not contain, and that the signed-in user may open (its list
 * permission, or super admin), a menu row like the backend would send is added before the menu is
 * regrouped. It then appears in its group of the side menu (Bookings for these) and opens from the
 * home page like any other page. When the backend has its own row, nothing is added: no duplicates.
 * Menu data is not changed; the API still checks the permission on every request.
 */
import type { RouteRecordRaw } from 'vue-router';
import { normalizeMenuComponent } from '@/router/menuLayout';
import { resourceMockOn } from '@/api/boxhilltravel_manager/resource/mock/flag';

export interface FallbackPage {
  /** Component without `/index`, as in MENU_GROUPS */
  component: string;
  /** URL of the page (the same as its file path; nothing else is served there) */
  path: string;
  /** Route name, unique */
  name: string;
  /** Name as the backend would store it (translated by menuTitles) */
  title: string;
  icon: string;
  permission: string;
  /** Only while the dev-server mock of its API is on (the backend and its menu rows do not exist yet) */
  mockOnly?: () => boolean;
}

export const FALLBACK_PAGES: FallbackPage[] = [
  {
    component: 'boxhilltravel_manager/order',
    path: '/boxhilltravel_manager/order',
    name: 'BhtFallbackOrder',
    title: '订单管理',
    icon: 'shopping',
    permission: 'boxhilltravel_manager:order:list'
  },
  {
    component: 'boxhilltravel_manager/customer_user',
    path: '/boxhilltravel_manager/customer_user',
    name: 'BhtFallbackCustomerUser',
    title: '客户用户',
    icon: 'peoples',
    permission: 'boxhilltravel_manager:customer_user:list'
  },
  {
    component: 'boxhilltravel_manager/review',
    path: '/boxhilltravel_manager/review',
    name: 'BhtFallbackReview',
    title: '评价管理',
    icon: 'rate',
    permission: 'boxhilltravel_manager:review:list'
  },
  {
    component: 'boxhilltravel_manager/contact_us',
    path: '/boxhilltravel_manager/contact_us',
    name: 'BhtFallbackContactUs',
    title: '联系我们',
    icon: 'email',
    permission: 'boxhilltravel_manager:contact_us:list'
  },
  {
    // #142 tailor-made: the backend migration adds this menu row; until it runs, this one is used
    component: 'boxhilltravel_manager/enquiry',
    path: '/boxhilltravel_manager/enquiry',
    name: 'BhtFallbackEnquiry',
    title: 'Enquiries',
    icon: 'message',
    permission: 'boxhilltravel_manager:enquiry:list'
  },
  {
    // #142 tailor-made: no backend menu row yet (SQL in the plus-ui PR description)
    component: 'boxhilltravel_manager/tm_proposal',
    path: '/boxhilltravel_manager/tm_proposal',
    name: 'BhtFallbackTmProposal',
    title: 'Proposals',
    icon: 'documentation',
    permission: 'boxhilltravel_manager:tm_proposal:query'
  },
  {
    // Trip operations: no backend menu row yet (developer issue "trip details after booking")
    component: 'boxhilltravel_manager/order_arrivals',
    path: '/boxhilltravel_manager/order_arrivals',
    name: 'BhtFallbackOrderArrivals',
    title: 'Arrivals & departures',
    icon: 'guide',
    permission: 'boxhilltravel_manager:order:arrivals',
    mockOnly: resourceMockOn
  },
  // Resource library: shown here only with VITE_RESOURCE_LIBRARY_MOCK on the dev server. In
  // production the menu rows come from the backend migration (developer issue in CoDeleven/holidays).
  {
    component: 'boxhilltravel_manager/resource_hotel',
    path: '/boxhilltravel_manager/resource_hotel',
    name: 'BhtFallbackResourceHotel',
    title: 'Hotels',
    icon: 'company',
    permission: 'boxhilltravel_manager:resource_hotel:list',
    mockOnly: resourceMockOn
  },
  {
    component: 'boxhilltravel_manager/resource_sight',
    path: '/boxhilltravel_manager/resource_sight',
    name: 'BhtFallbackResourceSight',
    title: 'Sights',
    icon: 'eye-open',
    permission: 'boxhilltravel_manager:resource_sight:list',
    mockOnly: resourceMockOn
  },
  {
    component: 'boxhilltravel_manager/resource_experience',
    path: '/boxhilltravel_manager/resource_experience',
    name: 'BhtFallbackResourceExperience',
    title: 'Experiences',
    icon: 'skill',
    permission: 'boxhilltravel_manager:resource_experience:list',
    mockOnly: resourceMockOn
  },
  {
    component: 'boxhilltravel_manager/resource_restaurant',
    path: '/boxhilltravel_manager/resource_restaurant',
    name: 'BhtFallbackResourceRestaurant',
    title: 'Restaurants',
    icon: 'food',
    permission: 'boxhilltravel_manager:resource_restaurant:list',
    mockOnly: resourceMockOn
  },
  {
    component: 'boxhilltravel_manager/resource_vehicle',
    path: '/boxhilltravel_manager/resource_vehicle',
    name: 'BhtFallbackResourceVehicle',
    title: 'Vehicles',
    icon: 'car',
    permission: 'boxhilltravel_manager:resource_vehicle:list',
    mockOnly: resourceMockOn
  },
  {
    component: 'boxhilltravel_manager/resource_guide',
    path: '/boxhilltravel_manager/resource_guide',
    name: 'BhtFallbackResourceGuide',
    title: 'Guides',
    icon: 'people',
    permission: 'boxhilltravel_manager:resource_guide:list',
    mockOnly: resourceMockOn
  },
  {
    component: 'boxhilltravel_manager/resource_transport',
    path: '/boxhilltravel_manager/resource_transport',
    name: 'BhtFallbackResourceTransport',
    title: 'Intercity transport',
    icon: 'train',
    permission: 'boxhilltravel_manager:resource_transport:list',
    mockOnly: resourceMockOn
  },
  {
    component: 'boxhilltravel_manager/resource_service',
    path: '/boxhilltravel_manager/resource_service',
    name: 'BhtFallbackResourceService',
    title: 'Other services',
    icon: 'tool',
    permission: 'boxhilltravel_manager:resource_service:list',
    mockOnly: resourceMockOn
  },
  {
    component: 'boxhilltravel_manager/resource_package',
    path: '/boxhilltravel_manager/resource_package',
    name: 'BhtFallbackResourcePackage',
    title: 'Cruises & packages',
    icon: 'ship',
    permission: 'boxhilltravel_manager:resource_package:list',
    mockOnly: resourceMockOn
  },
  {
    component: 'boxhilltravel_manager/resource_rate_card',
    path: '/boxhilltravel_manager/resource_rate_card',
    name: 'BhtFallbackResourceRateCard',
    title: 'Rate cards',
    icon: 'money',
    permission: 'boxhilltravel_manager:resource:cost',
    mockOnly: resourceMockOn
  }
];

/** Wrapper directory of the added rows; regroupMenus moves the pages out and drops it */
const FALLBACK_DIR_PATH = '/bht-fallback';

/** Normalised components of every menu in the backend tree */
const componentsIn = (routes: RouteRecordRaw[] | undefined, found = new Set<string>()): Set<string> => {
  routes?.forEach(route => {
    const component = route.component;
    if (typeof component === 'string' || component instanceof String) {
      found.add(
        normalizeMenuComponent(
          String(component)
            .replace(/\.vue$/, '')
            .replace(/boxhilltravel-tours/g, 'boxhilltravel_manager')
        )
      );
    }
    componentsIn(route.children, found);
  });
  return found;
};

/** The pages of FALLBACK_PAGES the backend menu lacks and the user may open */
export const missingMenuPages = (routes: RouteRecordRaw[], hasPermission: (permission: string) => boolean): FallbackPage[] => {
  const present = componentsIn(routes);
  return FALLBACK_PAGES.filter(page => (!page.mockOnly || page.mockOnly()) && !present.has(page.component) && hasPermission(page.permission));
};

/**
 * Raw backend menu data (from getRouters, components still strings) with a row added for each
 * missing page. Returns the same array when nothing is missing.
 */
export const addMissingMenuPages = (routes: RouteRecordRaw[], hasPermission: (permission: string) => boolean): RouteRecordRaw[] => {
  const missing = missingMenuPages(routes, hasPermission);
  if (!missing.length) return routes;
  const dir = {
    path: FALLBACK_DIR_PATH,
    name: 'BhtFallback',
    component: 'Layout',
    hidden: false,
    alwaysShow: true,
    redirect: 'noRedirect',
    meta: { title: 'BoxHillTravel', icon: 'shopping', noCache: false, link: null },
    children: missing.map(page => ({
      // Absolute: the page keeps this URL wherever the menu shows it
      path: page.path,
      name: page.name,
      component: `${page.component}/index`,
      hidden: false,
      meta: { title: page.title, icon: page.icon, noCache: false, link: null }
    }))
  } as unknown as RouteRecordRaw;
  return [...routes, dir];
};
