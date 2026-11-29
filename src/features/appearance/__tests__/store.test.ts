import { readAppearance } from '@/theme/preference';
import { resolveScheme, scheme, systemScheme } from '@/theme/scheme';

import { schemeIsStale, useAppearance } from '../store';

// jest hoists this above the imports.
jest.mock('expo', () => ({ reloadAppAsync: jest.fn(() => Promise.resolve()) }));

describe('appearance', () => {
  it('starts by following the phone', () => {
    expect(useAppearance.getState().pref).toBe('system');
    expect(scheme).toBe(systemScheme());
  });

  it('saves the choice so the next launch reads it', () => {
    useAppearance.getState().setPref('dark');
    expect(readAppearance()).toBe('dark');
    useAppearance.getState().setPref('light');
    expect(readAppearance()).toBe('light');
  });

  it('asks for a restart only when the look would change', () => {
    const other = scheme === 'dark' ? 'light' : 'dark';
    useAppearance.getState().setPref(other);
    expect(useAppearance.getState().pending).toBe(true);
    expect(schemeIsStale()).toBe(true);
    useAppearance.getState().setPref(scheme);
    expect(useAppearance.getState().pending).toBe(false);
    useAppearance.getState().setPref('system');
    expect(schemeIsStale()).toBe(resolveScheme('system') !== scheme);
  });
});
