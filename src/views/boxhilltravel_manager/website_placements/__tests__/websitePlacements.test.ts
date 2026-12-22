import { describe, expect, it } from 'vitest';
import { computeWebsiteView, expectedView, placementsOf } from '../../websitePlacements';

const t = (id: number, status = 1) => ({ id, code: `T${id}`, status });

describe('computeWebsiteView', () => {
  it('works out Season pick, Tours menu and the homepage grid like the website', () => {
    const featured = [1, 2, 3, 4, 5, 6].map(id => t(id));
    const hot = [3, 10, 11].map(id => t(id));
    const view = computeWebsiteView(featured, hot);
    expect(view.seasonPick?.id).toBe(1);
    expect(view.toursMenu.map(x => x.id)).toEqual([1, 2]);
    // 3 hot deals + featured (minus pick and tour 3, which shows as a hot deal) up to 8 cards
    expect(view.homepage.map(c => [c.tour.id, c.from])).toEqual([
      [2, 'featured'],
      [4, 'featured'],
      [5, 'featured'],
      [6, 'featured'],
      [3, 'hot'],
      [10, 'hot'],
      [11, 'hot']
    ]);
    expect(placementsOf(view, 1)).toEqual(['seasonPick', 'toursMenu']);
    expect(placementsOf(view, 3)).toEqual(['homepage', 'hotDeal']);
  });

  it('uses only the first 12 featured tours and fills whole rows of 4', () => {
    const featured = Array.from({ length: 15 }, (_, i) => t(i + 1));
    const hot = Array.from({ length: 6 }, (_, i) => t(100 + i));
    const view = computeWebsiteView(featured, hot);
    // 6 hot + min(11, 4) featured = 10 → 12 slots → 6 featured
    expect(view.homepage.filter(c => c.from === 'featured').map(c => c.tour.id)).toEqual([2, 3, 4, 5, 6, 7]);
    expect(view.homepage).toHaveLength(12);
  });
});

describe('expectedView', () => {
  it('skips unpublished and deleted tours like the public API', () => {
    const tours = new Map([1, 2, 3].map(id => [id, t(id, id === 1 ? 2 : 1)]));
    const lists = {
      featured: [1, 9, 2, 3].map((tourId, i) => ({ rowId: i, tourId, sortOrder: i })),
      hot: []
    };
    const view = expectedView(lists, id => tours.get(Number(id)));
    expect(view.seasonPick?.id).toBe(2);
    expect(view.toursMenu.map(x => x.id)).toEqual([2, 3]);
  });
});
