import { recentPressAnchor, setPressAnchor } from '../anchor';
import { MATERIALS, withAlpha } from '../presets';
import { GLASS_SKSL } from '../shader';

describe('liquid glass', () => {
  it('declares every uniform the optics canvas sends', () => {
    const sent = [
      'uSize',
      'uRadius',
      'uLight',
      'uRimLight',
      'uRimShade',
      'uAbsorb',
      'uBevel',
      'uSheen',
      'uSpot',
      'uLift',
      'uDark',
    ];
    const declared = [...GLASS_SKSL.matchAll(/uniform \w+ (\w+);/g)].map((m) => m[1]);
    expect(declared).toEqual(sent);
  });

  it('turns hex tints into rgba', () => {
    expect(withAlpha('#1E3A2F', 0.84)).toBe('rgba(30,58,47,0.84)');
    expect(withAlpha('#fff', 0.5)).toBe('rgba(255,255,255,0.5)');
  });

  it('keeps clear glass clearer than regular, and dialogs densest', () => {
    const alpha = (rgba: string) => Number(/,([\d.]+)\)$/.exec(rgba)?.[1]);
    expect(alpha(MATERIALS.clear.fill)).toBeLessThan(alpha(MATERIALS.regular.fill));
    expect(alpha(MATERIALS.regular.fill)).toBeLessThan(alpha(MATERIALS.thick.fill));
  });

  it('only morphs from a recent tap', () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    setPressAnchor({ x: 10, y: 20, width: 44, height: 44, radius: 22 });
    expect(recentPressAnchor()).toMatchObject({ x: 10, y: 20, width: 44 });
    now.mockReturnValue(1_000 + 5_000);
    expect(recentPressAnchor()).toBeNull();
    now.mockRestore();
  });
});
