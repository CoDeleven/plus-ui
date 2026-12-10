import { describe, expect, it } from 'vitest';
import { findPathInMenuTree, findPathInRegisteredRoutes, resolveMenuPath } from '../menuPath';

// A backend menu whose URLs have nothing to do with the file paths of the pages
const menuTree = [
  { path: '/index', meta: { title: 'dashboard' } },
  {
    path: '/bht-orders',
    meta: { title: 'group:orders', menuGroup: true },
    children: [
      { path: '/travel/bookings', meta: { title: 'boxhilltravel_manager/order', componentPath: 'boxhilltravel-tours/order/index' } },
      { path: '/travel/messages', meta: { title: 'boxhilltravel_manager/contact_us', componentPath: 'boxhilltravel-tours/contact_us/index' } }
    ]
  },
  {
    path: '/site',
    meta: { title: '网站' },
    children: [
      { path: 'reviews-admin', meta: { title: '评价管理', componentPath: '/boxhilltravel_manager/review/index' } },
      { path: 'trips', meta: { title: '线路', componentPath: 'boxhilltravel_manager/tour' } }
    ]
  }
];

const registered = [
  { path: '/:pathMatch(.*)*', meta: {} },
  { path: '/boxhilltravel_manager/tour_editor', meta: { title: 'Tour Editor' } },
  { path: '/x/countries', meta: { title: '国家', componentPath: 'boxhilltravel_manager/destination/index' } }
];

describe('resolveMenuPath', () => {
  it('finds pages by component, not by file path', () => {
    expect(resolveMenuPath('boxhilltravel_manager/contact_us', { menuTree, registered })).toBe('/travel/messages');
    expect(resolveMenuPath('boxhilltravel_manager/order', { menuTree, registered })).toBe('/travel/bookings');
  });
  it('joins relative child paths and accepts other component spellings', () => {
    expect(resolveMenuPath('boxhilltravel_manager/review', { menuTree, registered })).toBe('/site/reviews-admin');
    expect(resolveMenuPath('boxhilltravel_manager/tour/index', { menuTree, registered })).toBe('/site/trips');
  });
  it('falls back to registered routes', () => {
    expect(resolveMenuPath('boxhilltravel_manager/destination', { menuTree, registered })).toBe('/x/countries');
  });
  it('never guesses a URL for a page that is not in the menu', () => {
    expect(resolveMenuPath('boxhilltravel_manager/faq_item', { menuTree, registered })).toBeUndefined();
    expect(resolveMenuPath('boxhilltravel_manager/contact_us', {})).toBeUndefined();
    expect(findPathInMenuTree(undefined, 'a/b')).toBeUndefined();
    expect(findPathInRegisteredRoutes([{ path: '/:id', meta: { componentPath: 'a/b' } }], 'a/b')).toBeUndefined();
  });
  it('accepts the component spellings the page loader accepts', () => {
    const tree = [
      { path: '/a', meta: { title: 'x', componentPath: 'views/boxhilltravel_manager/contact_us/index.vue' } },
      { path: '/b', meta: { title: 'y', componentPath: 'boxhilltravel_manager/order' } }
    ];
    expect(resolveMenuPath('boxhilltravel_manager/contact_us', { menuTree: tree })).toBe('/a');
    expect(resolveMenuPath('boxhilltravel_manager/order/index', { menuTree: tree })).toBe('/b');
  });
  it('finds a page by its backend menu name when the component does not match', () => {
    const tree = [
      { path: '/travel', meta: { title: '联系我们' }, children: [{ path: 'inbox', meta: { title: '联系我们', componentPath: 'something/else/index' } }] }
    ];
    expect(resolveMenuPath('boxhilltravel_manager/contact_us', { menuTree: tree })).toBe('/travel/inbox');
  });
});
