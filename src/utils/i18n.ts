// translate router.meta.title, be used in breadcrumb sidebar tagsview
import i18n from '@/lang/index';
import { menuTitleAliases, menuTitles } from '@/lang/menuTitles';

/** Menu names from the backend → key in `menuTitles`, filled from the menu tree by component/path */
const registeredTitleKeys = new Map<string, string>();

const normalizeMenuComponent = (value: string) =>
  value
    .replace(/^\/+/, '')
    .replace(/\/index$/, '')
    .replace(/^boxhilltravel-tours\//, 'boxhilltravel_manager/');

/** Key in `menuTitles` for a backend menu, from its component (pages) or path (directories, links) */
export const menuTitleKeyOf = (component: string | undefined, path: string | undefined): string | undefined => {
  const routePath = String(path ?? '');
  if (/^https?:\/\//.test(routePath)) {
    return routePath.includes('RuoYi-Vue-Plus') ? 'link:plus' : undefined;
  }
  const comp = String(component ?? '');
  if (comp && !['Layout', 'ParentView', 'InnerLink'].includes(comp)) {
    const key = normalizeMenuComponent(comp);
    return menuTitles[key] ? key : undefined;
  }
  const dirKey = 'dir:' + routePath.replace(/^\/+/, '').split('/').pop();
  return menuTitles[dirKey] ? dirKey : undefined;
};

/** Remember which `menuTitles` entry a backend menu name belongs to */
export const registerMenuTitle = (title: unknown, component: string | undefined, path: string | undefined) => {
  if (!title) return;
  const key = menuTitleKeyOf(component, path);
  // The first menu with a given name wins (e.g. a visible list page before its hidden edit page)
  if (key && !registeredTitleKeys.has(String(title))) registeredTitleKeys.set(String(title), key);
};

const hasChinese = (value: string) => /[一-鿿]/.test(value);

export const translateRouteTitle = (title: string): string => {
  const locale = String((i18n.global.locale as any).value ?? i18n.global.locale);
  // Titles set on the frontend (regrouped travel menus) are keys of `menuTitles`: both languages come from there
  const own = menuTitles[title];
  if (own) return locale === 'zh_CN' ? own.zh : own.en;
  const key = registeredTitleKeys.get(title) || menuTitleAliases[title];
  const entry = key ? menuTitles[key] : undefined;
  if (entry) {
    if (locale === 'zh_CN') {
      // Chinese mode keeps the Chinese name stored in the backend
      return hasChinese(title) ? title : entry.zh;
    }
    return entry.en;
  }
  if (i18n.global.te('route.' + title)) {
    return i18n.global.t('route.' + title);
  }
  return title;
};
