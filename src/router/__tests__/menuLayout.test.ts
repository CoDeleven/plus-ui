import { describe, expect, it } from 'vitest';
import { regroupMenus } from '../menuLayout';

const page = (name: string) => ({ path: name, name, component: `boxhilltravel_manager/${name}/index`, meta: { title: name } });

describe('regroupMenus (top menu owner layout)', () => {
  it('orders Tours, Bookings, Website, Destinations and puts Enquiries under Bookings', () => {
    const backend = [
      { path: '/index', component: 'Layout', redirect: '/index', children: [] },
      {
        path: '/bht',
        component: 'Layout',
        meta: { title: 'BoxHillTravel管理' },
        children: ['destination', 'faq_item', 'home_banner', 'enquiry', 'featured_tour', 'faq_group', 'order', 'contact_us', 'tour', 'hot_deal_tour', 'destination_tag'].map(page)
      },
      { path: '/system', component: 'Layout', meta: { title: 'System' }, children: [{ path: 'user', component: 'system/user/index' }] }
    ];
    const tree = regroupMenus(structuredClone(backend) as any);
    expect(tree.map(r => r.path)).toEqual(['/index', '/bht-tours', '/bht-orders', '/bht-website', '/bht-destinations', '/system']);
    const children = (p: string) => tree.find(r => r.path === p)!.children!.map(c => c.path);
    expect(children('/bht-orders')).toEqual(['/bht/enquiry', '/bht/order', '/bht/contact_us']);
    expect(children('/bht-website')).toEqual(['/bht/featured_tour', '/bht/hot_deal_tour', '/bht/destination_tag', '/bht/home_banner', '/bht/faq_group', '/bht/faq_item']);
  });
});
