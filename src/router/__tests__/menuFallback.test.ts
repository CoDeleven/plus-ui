import { describe, expect, it } from 'vitest';
import { addMissingMenuPages, missingMenuPages } from '../menuFallback';
import { regroupMenus } from '../menuLayout';
import { resolveMenuPath } from '../menuPath';

const backend = () =>
  [
    {
      path: '/travel',
      component: 'Layout',
      meta: { title: 'BoxHillTravel管理' },
      children: [
        { path: 'tour', component: 'boxhilltravel_manager/tour/index', meta: { title: '线路' } },
        { path: 'bookings', component: 'boxhilltravel-tours/order/index', meta: { title: '订单管理' } },
        { path: 'reviews', component: 'boxhilltravel_manager/review/index', meta: { title: '评价管理' } }
      ]
    }
  ] as any[];

const all = () => true;

describe('addMissingMenuPages', () => {
  it('adds only the booking pages the backend menu lacks', () => {
    expect(missingMenuPages(backend(), all).map(p => p.component)).toEqual([
      'boxhilltravel_manager/customer_user',
      'boxhilltravel_manager/enquiry',
      'boxhilltravel_manager/tm_proposal'
    ]);
  });
  it('adds nothing the user may not open', () => {
    // Messages is part of Enquiries: the old Messages permission alone still gets the Enquiries page
    const only = (perm: string) => perm === 'boxhilltravel_manager:contact_us:list';
    expect(missingMenuPages(backend(), only).map(p => p.component)).toEqual(['boxhilltravel_manager/enquiry']);
    expect(addMissingMenuPages(backend(), () => false)).toHaveLength(1);
  });
  it('never duplicates a page the backend has', () => {
    const data = backend();
    data[0].children.push({ path: 'inbox', component: 'boxhilltravel_manager/contact_us/index', meta: { title: '联系我们' } });
    data[0].children.push({ path: 'customers', component: 'boxhilltravel_manager/customer_user/index', meta: { title: '客户用户' } });
    data[0].children.push({ path: 'enquiry', component: 'boxhilltravel_manager/enquiry/index', meta: { title: 'Enquiries' } });
    data[0].children.push({ path: 'proposals', component: 'boxhilltravel_manager/tm_proposal/index', meta: { title: 'Proposals' } });
    expect(addMissingMenuPages(data, all)).toBe(data);
  });
  it('puts an added page in the Bookings group, where the home page finds it', () => {
    const tree = regroupMenus(addMissingMenuPages(backend(), all) as any);
    expect(tree.some(r => r.path === '/bht-fallback')).toBe(false);
    const bookings = tree.find(r => r.path === '/bht-orders')!;
    expect(bookings.children!.map(c => c.path)).toEqual([
      '/boxhilltravel_manager/enquiry',
      '/boxhilltravel_manager/tm_proposal',
      '/travel/bookings',
      '/boxhilltravel_manager/customer_user',
      '/travel/reviews'
    ]);
    const withMeta = (nodes: any[]): any[] =>
      nodes.map(n => ({ ...n, meta: { ...n.meta, componentPath: n.component }, children: n.children && withMeta(n.children) }));
    expect(resolveMenuPath('boxhilltravel_manager/enquiry', { menuTree: withMeta(tree) })).toBe('/boxhilltravel_manager/enquiry');
  });
  it('keeps a backend Messages row out of the menu (merged into Enquiries) but still routable', () => {
    const data = backend();
    data[0].children.push({ path: 'inbox', component: 'boxhilltravel_manager/contact_us/index', meta: { title: '联系我们' } });
    const tree = regroupMenus(addMissingMenuPages(data, all) as any);
    const bookings = tree.find(r => r.path === '/bht-orders')!;
    const inbox = bookings.children!.find(c => c.path === '/travel/inbox')!;
    expect(inbox.hidden).toBe(true);
    expect(bookings.children!.filter(c => !c.hidden).map(c => c.path)).toContain('/boxhilltravel_manager/enquiry');
  });
});
