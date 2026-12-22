import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import Layout from '@/layout/index.vue';
import { CUSTOMER_MESSAGES_PATH, CUSTOMER_MESSAGES_ROUTE } from '@/router/fixedPages';

export const constantRoutes: RouteRecordRaw[] = [
  {
    path: '/redirect',
    component: Layout,
    hidden: true,
    children: [
      {
        path: '/redirect/:path(.*)',
        component: () => import('@/views/redirect/index.vue')
      }
    ]
  },
  {
    path: '/social-callback',
    hidden: true,
    component: () => import('@/layout/components/SocialCallback/index.vue')
  },
  {
    path: '/login',
    component: () => import('@/views/login.vue'),
    hidden: true
  },
  {
    path: '/register',
    component: () => import('@/views/register.vue'),
    hidden: true
  },
  {
    path: '/:pathMatch(.*)*',
    component: () => import('@/views/error/404.vue'),
    hidden: true
  },
  {
    path: '/401',
    component: () => import('@/views/error/401.vue'),
    hidden: true
  },
  {
    path: '',
    component: Layout,
    redirect: '/index',
    children: [
      {
        path: '/index',
        component: () => import('@/views/index.vue'),
        name: 'Index',
        meta: { title: 'dashboard', icon: 'dashboard', affix: true }
      }
    ]
  },
  {
    // Phone workbench: its own screen without the desktop menu (see views/mobile)
    path: '/m',
    component: () => import('@/views/mobile/MobileShell.vue'),
    hidden: true,
    children: [
      { path: '', name: 'WorkbenchHome', component: () => import('@/views/mobile/WorkbenchHome.vue'), meta: { title: 'workbench', label: 'mwTitle' } },
      { path: 'orders', name: 'WorkbenchOrders', component: () => import('@/views/mobile/WorkbenchOrders.vue'), meta: { title: 'workbench', label: 'mwTabOrders' } },
      {
        path: 'orders/:id',
        name: 'WorkbenchOrderDetail',
        component: () => import('@/views/mobile/WorkbenchOrderDetail.vue'),
        meta: { title: 'workbench', label: 'mwTabOrders', tab: 'WorkbenchOrders', detail: true }
      },
      { path: 'messages', name: 'WorkbenchMessages', component: () => import('@/views/mobile/WorkbenchMessages.vue'), meta: { title: 'workbench', label: 'mwTabMessages' } },
      {
        path: 'messages/:id',
        name: 'WorkbenchMessageDetail',
        component: () => import('@/views/mobile/WorkbenchMessageDetail.vue'),
        meta: { title: 'workbench', label: 'mwTabMessages', tab: 'WorkbenchMessages', detail: true }
      },
      { path: 'reviews', name: 'WorkbenchReviews', component: () => import('@/views/mobile/WorkbenchReviews.vue'), meta: { title: 'workbench', label: 'mwTabReviews' } },
      { path: 'departures', name: 'WorkbenchDepartures', component: () => import('@/views/mobile/WorkbenchDepartures.vue'), meta: { title: 'workbench', label: 'mwTabDepartures' } }
    ]
  },
  {
    path: '/user',
    component: Layout,
    hidden: true,
    redirect: 'noredirect',
    children: [
      {
        path: 'profile',
        component: () => import('@/views/system/user/profile/index.vue'),
        name: 'Profile',
        meta: { title: 'profile', icon: 'user' }
      }
    ]
  }
];

export const dynamicRoutes: RouteRecordRaw[] = [
  {
    path: '/boxhilltravel_manager',
    component: Layout,
    hidden: true,
    permissions: ['boxhilltravel_manager:tour_itinerary:list'],
    children: [
      {
        path: 'tour_itinerary',
        component: () => import('@/views/boxhilltravel_manager/tour_itinerary/index.vue'),
        name: 'TourItinerary',
        meta: { title: 'boxhilltravel.itinerary', activeMenu: '/boxhilltravel_manager/tour', noCache: true }
      }
    ]
  },
  {
    path: '/boxhilltravel_manager/tour_itinerary_activity',
    component: Layout,
    hidden: true,
    permissions: ['boxhilltravel_manager:tour_itinerary_activity:list'],
    children: [
      {
        path: '',
        component: () => import('@/views/boxhilltravel_manager/tour_itinerary_activity/index.vue'),
        name: 'TourItineraryActivity',
        meta: { title: 'boxhilltravel.activity', activeMenu: '/boxhilltravel_manager/tour', noCache: true }
      }
    ]
  },
  {
    path: '/boxhilltravel_manager/tour_service_item',
    component: Layout,
    hidden: true,
    permissions: ['boxhilltravel_manager:tour_service_item:list'],
    children: [
      {
        path: '',
        component: () => import('@/views/boxhilltravel_manager/tour_service_item/index.vue'),
        name: 'TourServiceItem',
        meta: { title: 'boxhilltravel.serviceItem', activeMenu: '/boxhilltravel_manager/tour', noCache: true }
      }
    ]
  },
  {
    path: '/boxhilltravel_manager/departure',
    component: Layout,
    hidden: true,
    permissions: ['boxhilltravel_manager:departure:list'],
    children: [
      {
        path: '',
        component: () => import('@/views/boxhilltravel_manager/departure/index.vue'),
        name: 'Departure',
        meta: { title: 'boxhilltravel.departure', activeMenu: '/boxhilltravel_manager/tour', noCache: true }
      }
    ]
  },
  {
    // Messages page at a fixed address built into the admin (like the mobile workbench), for the
    // home page's "View all" and "Customer messages" links: works whatever the backend menu holds.
    // The side menu keeps its own entry (backend menu row, or the menuFallback row).
    path: CUSTOMER_MESSAGES_PATH,
    component: Layout,
    hidden: true,
    permissions: ['boxhilltravel_manager:contact_us:list'],
    children: [
      {
        path: '',
        component: () => import('@/views/boxhilltravel_manager/contact_us/index.vue'),
        // Same name as the page component, so the open tab is kept like other pages
        name: CUSTOMER_MESSAGES_ROUTE,
        meta: { title: 'boxhilltravel_manager/contact_us', activeMenu: '/boxhilltravel_manager/contact_us' }
      }
    ]
  },
  {
    path: '/boxhilltravel_manager/tour_editor',
    component: Layout,
    hidden: true,
    permissions: ['boxhilltravel_manager:tour:edit', 'boxhilltravel_manager:tour:add'],
    children: [
      {
        path: '',
        component: () => import('@/views/boxhilltravel_manager/tour_editor/index.vue'),
        name: 'TourEditor',
        meta: { title: 'Tour Editor', activeMenu: '/boxhilltravel_manager/tour', noCache: true }
      }
    ]
  },
  {
    // Tailor-made proposal editor (#142 Step 2), opened from an enquiry: ?enquiryId=&proposalId=&versionId=
    // The backend menu row for it ("Proposal editor", hidden) only carries its permissions.
    path: '/boxhilltravel_manager/enquiry/proposal',
    component: Layout,
    hidden: true,
    permissions: ['boxhilltravel_manager:tm_proposal:query'],
    children: [
      {
        path: '',
        component: () => import('@/views/boxhilltravel_manager/enquiry/proposal.vue'),
        name: 'TmProposalEditor',
        meta: { title: 'Proposal editor', activeMenu: '/boxhilltravel_manager/enquiry', noCache: true }
      }
    ]
  },
  {
    path: '/boxhilltravel_manager/destination_editor',
    component: Layout,
    hidden: true,
    permissions: ['boxhilltravel_manager:destination:edit'],
    children: [
      {
        path: '',
        component: () => import('@/views/boxhilltravel_manager/destination_editor/index.vue'),
        name: 'DestinationEditor',
        meta: { title: 'Destination Editor', activeMenu: '/boxhilltravel_manager/destination', noCache: true }
      }
    ]
  }
];


const router = createRouter({
  history: createWebHistory(import.meta.env.VITE_APP_CONTEXT_PATH),
  routes: constantRoutes,

  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition;
    }
    return { top: 0 };
  }
});

export default router;
