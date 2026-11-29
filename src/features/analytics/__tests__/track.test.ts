import { __analytics, configureAnalytics, normalizeScreen, track } from '../track';

describe('usage analytics', () => {
  beforeEach(() => __analytics.reset());

  it('records nothing without a signed-in, consented account', () => {
    configureAnalytics({ token: () => null, send: async () => {} });
    track('item_added', { type: 'card' });
    expect(__analytics.queue()).toHaveLength(0);
  });

  it('queues events with snake_case names once signed in', () => {
    configureAnalytics({ token: () => 'token', send: async () => {} });
    track('pinChanged');
    track('item_added', { type: 'card' });
    expect(__analytics.queue().map((e) => e.name)).toEqual(['pin_changed', 'item_added']);
    expect(__analytics.queue()[1]?.props).toEqual({ type: 'card' });
  });

  it('groups screens by route, hiding record ids', () => {
    expect(normalizeScreen('/cards/k2j3h4g5f6d7s8')).toBe('/cards/:id');
    expect(normalizeScreen('/photos/album/0a1b2c3d4e5f')).toBe('/photos/album/:id');
    expect(normalizeScreen('/settings')).toBe('/settings');
    expect(normalizeScreen('')).toBe('/');
  });
});
