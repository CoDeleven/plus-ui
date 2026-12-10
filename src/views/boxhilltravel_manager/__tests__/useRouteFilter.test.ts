import { beforeEach, describe, expect, it, vi } from 'vitest';

const route: { path: string; query: Record<string, string>; hash: string } = { path: '/customer-messages', query: {}, hash: '' };
const replace = vi.fn((to: { query: Record<string, string> }) => {
  route.query = to.query;
});
let activated: () => void = () => {};

vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ replace }) }));
vi.mock('vue', () => ({ onActivated: (fn: () => void) => (activated = fn) }));

const { useRouteFilter } = await import('../useRouteFilter');

describe('useRouteFilter', () => {
  beforeEach(() => {
    route.query = {};
    replace.mockClear();
  });

  it('opens the same ?id= again when the kept page is shown with it a second time', () => {
    const apply = vi.fn();
    const reload = vi.fn();
    route.query = { id: '7' };
    useRouteFilter(apply, reload);
    expect(apply).toHaveBeenCalledTimes(1);
    // ?id= is removed once handled, filters kept
    expect(replace).toHaveBeenCalledWith(expect.objectContaining({ query: {} }));

    activated(); // first activation right after mount: already handled
    expect(apply).toHaveBeenCalledTimes(1);

    route.query = { id: '7' }; // same message clicked again on the home page
    activated();
    expect(apply).toHaveBeenCalledTimes(2);
    expect(apply).toHaveBeenLastCalledWith({ id: '7' });
    expect(reload).toHaveBeenCalledTimes(1);

    activated(); // back to the tab later, no id: nothing reopens
    expect(apply).toHaveBeenCalledTimes(2);
  });

  it('still applies changed filters and ignores an unchanged URL', () => {
    const apply = vi.fn();
    const reload = vi.fn();
    route.query = { readStatus: '0' };
    useRouteFilter(apply, reload);
    activated();
    activated();
    expect(apply).toHaveBeenCalledTimes(1);
    route.query = { readStatus: '1' };
    activated();
    expect(apply).toHaveBeenCalledTimes(2);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
  });
});
