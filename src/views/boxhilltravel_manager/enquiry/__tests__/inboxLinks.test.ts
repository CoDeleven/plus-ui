import { describe, expect, it, vi } from 'vitest';

vi.mock('@/router', () => ({ default: { getRoutes: () => [] } }));
vi.mock('@/store/modules/permission', () => ({ usePermissionStore: () => ({ getSidebarRoutes: () => [] }) }));

import { messagesQueryToEnquiry } from '../inboxLinks';

describe('old Messages links', () => {
  it('open the record on its own tab', () => {
    expect(messagesQueryToEnquiry({ id: '12', readStatus: '0' })).toEqual({ id: '12' });
  });
  it('open Other messages, unread only when asked', () => {
    expect(messagesQueryToEnquiry({})).toEqual({ tab: 'other' });
    expect(messagesQueryToEnquiry({ readStatus: '0' })).toEqual({ tab: 'other', unread: '1' });
    expect(messagesQueryToEnquiry({ readStatus: '1' })).toEqual({ tab: 'other' });
  });
});
