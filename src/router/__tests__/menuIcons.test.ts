import { describe, expect, it } from 'vitest';
import type { RouteRecordRaw } from 'vue-router';
import { fillMenuIcons, isUsableMenuIcon, menuIconFor } from '../menuIcons';

const page = (component: string, icon?: string, path = 'x') => ({ path, component, meta: { title: 't', icon } }) as unknown as RouteRecordRaw;

describe('menu icons', () => {
  it('accepts icons the admin screen has, and Iconify names', () => {
    expect(isUsableMenuIcon('guide')).toBe(true);
    expect(isUsableMenuIcon('picture')).toBe(true);
    expect(isUsableMenuIcon('mdi:airplane')).toBe(true);
    expect(isUsableMenuIcon('#')).toBe(false);
    expect(isUsableMenuIcon('')).toBe(false);
    expect(isUsableMenuIcon(undefined)).toBe(false);
    expect(isUsableMenuIcon('no-such-icon')).toBe(false);
  });

  it('keeps an icon set in the menu data', () => {
    expect(menuIconFor(page('boxhilltravel_manager/order/index', 'money'))).toBe('money');
  });

  it('falls back by page, then by directory, then a default', () => {
    expect(menuIconFor(page('boxhilltravel_manager/departure/index', '#'))).toBe('date');
    expect(menuIconFor(page('boxhilltravel-tours/review/index', 'unknown-icon'))).toBe('rate');
    expect(menuIconFor({ path: 'log', component: 'ParentView', meta: { title: 'Logs', icon: '' }, children: [page('monitor/operlog/index')] } as any)).toBe('log');
    expect(menuIconFor(page('custom/page/index', '#'))).toBe('documentation');
    expect(menuIconFor({ path: 'other', component: 'Layout', meta: { title: 'x' }, children: [page('a/b')] } as any)).toBe('nested');
  });

  it('fills a whole tree, children included', () => {
    const tree = [{ path: '/demo', component: 'Layout', meta: { title: 'Demo', icon: '#' }, children: [page('demo/demo/index', '#'), page('demo/tree/index', 'tree')] }] as any;
    fillMenuIcons(tree);
    expect(tree[0].meta.icon).toBe('example');
    expect(tree[0].children.map((c: any) => c.meta.icon)).toEqual(['table', 'tree']);
  });
});
