import type { RouteRecordRaw } from 'vue-router';
import { defineStore } from 'pinia';
import { ref } from 'vue';
import { getRouters } from '@/api/menu';
import ParentView from '@/components/ParentView/index.vue';
import InnerLink from '@/layout/components/InnerLink/index.vue';
import Layout from '@/layout/index.vue';
import auth from '@/plugins/auth';
import router, { constantRoutes, dynamicRoutes } from '@/router';
import store from '@/store';
import { createCustomNameComponent } from '@/utils/createCustomNameComponent';
import { registerMenuTitle } from '@/utils/i18n';
import { regroupMenus, retitleRegroupedPages } from '@/router/menuLayout';
import { fillMenuIcons } from '@/router/menuIcons';
import { addMissingMenuPages } from '@/router/menuFallback';

// 匹配views里面所有的.vue文件，预建查找表避免每次 O(n) 扫描
const modules = import.meta.glob('./../../views/**/*.vue');
const viewModuleMap = new Map<string, () => Promise<any>>();
for (const path in modules) {
  const viewsIndex = path.indexOf('/views/');
  if (viewsIndex === -1) continue;
  const dir = path.substring(viewsIndex + 7, path.lastIndexOf('.vue'));
  viewModuleMap.set(dir, modules[path] as () => Promise<any>);
}
export const usePermissionStore = defineStore('permission', () => {
  const routes = ref<RouteRecordRaw[]>([]);
  const addRoutes = ref<RouteRecordRaw[]>([]);
  const defaultRoutes = ref<RouteRecordRaw[]>([]);
  const topbarRouters = ref<RouteRecordRaw[]>([]);
  const sidebarRouters = ref<RouteRecordRaw[]>([]);

  const getRoutes = (): RouteRecordRaw[] => {
    return routes.value as RouteRecordRaw[];
  };
  const getDefaultRoutes = (): RouteRecordRaw[] => {
    return defaultRoutes.value as RouteRecordRaw[];
  };
  const getSidebarRoutes = (): RouteRecordRaw[] => {
    return sidebarRouters.value as RouteRecordRaw[];
  };
  const getTopbarRoutes = (): RouteRecordRaw[] => {
    return topbarRouters.value as RouteRecordRaw[];
  };

  const setRoutes = (newRoutes: RouteRecordRaw[]): void => {
    addRoutes.value = newRoutes;
    routes.value = constantRoutes.concat(newRoutes);
  };
  const setDefaultRoutes = (routes: RouteRecordRaw[]): void => {
    defaultRoutes.value = constantRoutes.concat(routes);
  };
  const setTopbarRoutes = (routes: RouteRecordRaw[]): void => {
    topbarRouters.value = routes;
  };
  const setSidebarRouters = (routes: RouteRecordRaw[]): void => {
    sidebarRouters.value = routes;
  };
  const generateRoutes = async (): Promise<RouteRecordRaw[]> => {
    const res = await getRouters();
    // 后台菜单缺少的订单与客户页面（如线上没有“联系我们”菜单）：有权限时由前端补上（src/router/menuFallback.ts），已有菜单则不补
    const data = addMissingMenuPages(Array.isArray(res.data) ? res.data : [], permission => auth.hasPermi(permission));
    // 侧边栏/顶部栏/搜索/面包屑：旅游业务菜单按前端分组展示（src/router/menuLayout.ts），页面地址不变
    // 菜单图标：后台没有设置或设置了前端没有的图标时，按页面/目录补一个（src/router/menuIcons.ts）
    const sdata = fillMenuIcons(regroupMenus(structuredClone(data)));
    const rdata = fillMenuIcons(structuredClone(data));
    const defaultData = fillMenuIcons(regroupMenus(structuredClone(data)));
    // 实际注册的路由只改名称（标签页、浏览器标题与菜单一致），结构和地址不变
    retitleRegroupedPages(rdata);
    const sidebarRoutes = filterAsyncRouter(sdata);
    const rewriteRoutes = filterAsyncRouter(rdata, undefined, true);
    const defaultRoutes = filterAsyncRouter(defaultData);
    const asyncRoutes = filterDynamicRoutes(dynamicRoutes);
    // 隐藏页（线路编辑器、目的地编辑器等）高亮其列表菜单：使用后台菜单里列表页的实际路径
    const activeMenuRewrites: Record<string, string | undefined> = {
      '/boxhilltravel_manager/tour': findMenuPathByComponent(sidebarRoutes, TOUR_LIST_COMPONENT),
      '/boxhilltravel_manager/destination': findMenuPathByComponent(sidebarRoutes, DESTINATION_LIST_COMPONENT),
      // The old Messages address forwards to Enquiries, whose menu entry stays highlighted
      '/boxhilltravel_manager/contact_us': findMenuPathByComponent(sidebarRoutes, CONTACT_US_COMPONENT),
      '/boxhilltravel_manager/enquiry': findMenuPathByComponent(sidebarRoutes, ENQUIRY_COMPONENT)
    };
    asyncRoutes.forEach(route =>
      route.children?.forEach(child => {
        const actualPath = activeMenuRewrites[String(child.meta?.activeMenu ?? '')];
        if (actualPath) {
          child.meta = { ...child.meta, activeMenu: actualPath };
        }
      })
    );
    asyncRoutes.forEach(route => {
      router.addRoute(route);
    });
    setRoutes(rewriteRoutes);
    setSidebarRouters(constantRoutes.concat(sidebarRoutes));
    setDefaultRoutes(sidebarRoutes);
    setTopbarRoutes(defaultRoutes);
    // 路由name重复检查
    duplicateRouteChecker(asyncRoutes, sidebarRoutes);
    return rewriteRoutes;
  };

  /**
   * 遍历后台传来的路由字符串，转换为组件对象
   * @param asyncRouterMap 后台传来的路由字符串
   * @param lastRouter 上一级路由
   * @param type 是否是重写路由
   */
  const filterAsyncRouter = (
    asyncRouterMap: RouteRecordRaw[],
    lastRouter?: RouteRecordRaw,
    type = false
  ): RouteRecordRaw[] => {
    return asyncRouterMap.filter(route => {
      if (type && route.children) {
        route.children = filterChildren(route.children, undefined);
      }
      // 记录菜单的组件路径（如 boxhilltravel_manager/tour/index），便于按组件查找菜单的实际路径
      if (typeof route.component === 'string' || route.component instanceof String) {
        route.meta = { ...route.meta, componentPath: route.component.toString() };
      }
      // 菜单名称来自后台（通常是中文），按组件/路径登记其中英文名，供侧边栏/面包屑/标签页翻译
      registerMenuTitle(route.meta?.title, route.component?.toString(), route.path);
      // Layout ParentView 组件特殊处理
      if (route.component?.toString() === 'Layout') {
        route.component = Layout;
      } else if (route.component?.toString() === 'ParentView') {
        route.component = ParentView;
      } else if (route.component?.toString() === 'InnerLink') {
        route.component = InnerLink;
      } else {
        route.component = loadView(route.component, route.name as string);
      }
      if (route.children != null && route.children && route.children.length) {
        route.children = filterAsyncRouter(route.children, route, type);
      } else {
        delete route.children;
        delete route.redirect;
      }
      return true;
    });
  };
  const filterChildren = (childrenMap: RouteRecordRaw[], lastRouter?: RouteRecordRaw): RouteRecordRaw[] => {
    let children: RouteRecordRaw[] = [];
    childrenMap.forEach(el => {
      el.path = lastRouter ? lastRouter.path + '/' + el.path : el.path;
      if (el.children && el.children.length && el.component?.toString() === 'ParentView') {
        children = children.concat(filterChildren(el.children, el));
      } else {
        children.push(el);
      }
    });
    return children;
  };
  return {
    routes,
    topbarRouters,
    sidebarRouters,
    defaultRoutes,

    getRoutes,
    getDefaultRoutes,
    getSidebarRoutes,
    getTopbarRoutes,

    setRoutes,
    generateRoutes,
    setSidebarRouters
  };
});

// 动态路由遍历，验证是否具备权限
export const filterDynamicRoutes = (routes: RouteRecordRaw[]) => {
  const res: RouteRecordRaw[] = [];
  routes.forEach(route => {
    if (route.permissions) {
      if (auth.hasPermiOr(route.permissions)) {
        res.push(route);
      }
    } else if (route.roles) {
      if (auth.hasRoleOr(route.roles)) {
        res.push(route);
      }
    }
  });
  return res;
};

/** Component of the Tours list page, as the backend menu may write it */
export const TOUR_LIST_COMPONENT = 'boxhilltravel_manager/tour';
/** Components of the destination pages, as the backend menu may write them */
export const DESTINATION_LIST_COMPONENT = 'boxhilltravel_manager/destination';
/** Component of the customer messages page */
export const CONTACT_US_COMPONENT = 'boxhilltravel_manager/contact_us';
/** Component of the Enquiries page (Messages is part of it) */
export const ENQUIRY_COMPONENT = 'boxhilltravel_manager/enquiry';
export const DESTINATION_PAGE_CONTENT_COMPONENT = 'boxhilltravel_manager/destination_page_content';
export const DESTINATION_TAG_COMPONENT = 'boxhilltravel_manager/destination_tag';

const normalizeComponentPath = (value: unknown) =>
  String(value ?? '')
    .replace(/^\/+/, '')
    .replace(/\/index$/, '')
    .replace('boxhilltravel-tours', 'boxhilltravel_manager');

/** Full path of the menu whose component is `component` (e.g. 'boxhilltravel_manager/tour'), from the backend menu tree */
export const findMenuPathByComponent = (routes: RouteRecordRaw[], component: string, parentPath = ''): string | undefined => {
  for (const route of routes) {
    const path = route.path.startsWith('/') ? route.path : `${parentPath.replace(/\/$/, '')}/${route.path}`;
    if (normalizeComponentPath(route.meta?.componentPath) === component) return path;
    if (route.children?.length) {
      const found = findMenuPathByComponent(route.children, component, path);
      if (found) return found;
    }
  }
  return undefined;
};

export const loadView = (view: any, name: string) => {
  const viewPath = view?.toString();
  const candidates = [
    viewPath,
    `${viewPath}/index`,
    viewPath?.replace('boxhilltravel-tours', 'boxhilltravel_manager'),
    viewPath?.replace('boxhilltravel-tours', 'boxhilltravel_manager') + '/index'
  ].filter(Boolean) as string[];
  const loader = candidates.map(item => viewModuleMap.get(item)).find(Boolean);
  if (loader) {
    return createCustomNameComponent(loader, { name });
  }
  return undefined;
};

// 非setup
export const usePermissionStoreHook = () => {
  return usePermissionStore(store);
};

interface Route {
  name?: string | symbol;
  path: string;
  children?: Route[];
}

/**
 * 检查路由name是否重复
 * @param localRoutes 本地路由
 * @param routes 动态路由
 */
function duplicateRouteChecker(localRoutes: Route[], routes: Route[]) {
  // 展平
  function flatRoutes(routes: Route[]) {
    const res: Route[] = [];
    routes.forEach(route => {
      if (route.children) {
        res.push(...flatRoutes(route.children));
      } else {
        res.push(route);
      }
    });
    return res;
  }

  const allRoutes = flatRoutes([...localRoutes, ...routes]);

  const nameList: string[] = [];
  allRoutes.forEach(route => {
    const name = route.name?.toString() ?? '';
    if (!name) return;
    if (nameList.includes(name)) {
      const message = `路由名称: [${name}] 重复, 会造成 404`;
      console.error(message);
      ElNotification({
        title: '路由名称重复',
        message,
        type: 'error'
      });
      return;
    }
    nameList.push(name);
  });
}
