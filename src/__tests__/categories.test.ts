import { CATEGORIES, CATEGORY_IDS, CATEGORY_LIST, isCategoryId } from '@/features/vault/categories';
import en from '@/i18n/locales/en';
import { gradients } from '@/theme';

describe('vault categories', () => {
  it('lists every category exactly once, in order', () => {
    expect(CATEGORY_LIST.map((c) => c.id)).toEqual([...CATEGORY_IDS]);
  });

  it('only references gradients that exist', () => {
    for (const c of CATEGORY_LIST) expect(gradients[c.gradient]).toBeDefined();
  });

  it('assigns every section to one of the 10 build phases', () => {
    for (const c of CATEGORY_LIST) {
      expect(c.phase).toBeGreaterThanOrEqual(1);
      expect(c.phase).toBeLessThanOrEqual(10);
    }
  });

  it('has English copy for every category and empty state', () => {
    for (const id of CATEGORY_IDS) {
      expect(en.categories[id].title).toBeTruthy();
      expect(en.categories[id].subtitle).toBeTruthy();
      expect(en.categoryEmpty[id].title).toBeTruthy();
      expect(en.categoryEmpty[id].body).toBeTruthy();
      expect(en.categoryEmpty[id].cta).toBeTruthy();
    }
  });

  it('validates category ids', () => {
    expect(isCategoryId('cards')).toBe(true);
    expect(isCategoryId('medical')).toBe(true);
    expect(isCategoryId('nope')).toBe(false);
    expect(isCategoryId(undefined)).toBe(false);
    expect(CATEGORIES.photos.id).toBe('photos');
  });
});
