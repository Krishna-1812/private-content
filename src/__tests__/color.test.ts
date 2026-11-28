import { hexToRgba } from '@/lib/color';

describe('hexToRgba', () => {
  it('converts 6-digit hex', () => {
    expect(hexToRgba('#3BA8F5', 0.5)).toBe('rgba(59, 168, 245, 0.5)');
  });
  it('converts 3-digit hex', () => {
    expect(hexToRgba('#fff', 1)).toBe('rgba(255, 255, 255, 1)');
  });
});
