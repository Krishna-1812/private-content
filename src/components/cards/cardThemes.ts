/** Card finishes. Pure data so non-UI code (and tests) can reference them. */
export const CARD_THEMES = {
  // Rich, solid finishes (keys are stored in the vault, so they keep their old names).
  sky: { colors: ['#1F2F4A', '#1F2F4A', '#1F2F4A'], ink: '#EEF0F3' }, // navy
  mint: { colors: ['#1E3A2F', '#1E3A2F', '#1E3A2F'], ink: '#EDEFE8' }, // forest
  aurora: { colors: ['#3A3B3F', '#3A3B3F', '#3A3B3F'], ink: '#F1F0EE' }, // graphite
  coral: { colors: ['#5A1F2B', '#5A1F2B', '#5A1F2B'], ink: '#F3E9E6' }, // burgundy
  sunset: { colors: ['#8A4B36', '#8A4B36', '#8A4B36'], ink: '#F6ECE4' }, // terracotta
  midnight: { colors: ['#151A22', '#151A22', '#151A22'], ink: '#E9ECF1' }, // midnight
  onyx: { colors: ['#111111', '#111111', '#111111'], ink: '#EFEDE8' }, // black
  gold: { colors: ['#CDB98F', '#CDB98F', '#CDB98F'], ink: '#2E2512' }, // champagne
  pearl: { colors: ['#EFE8DA', '#EFE8DA', '#EFE8DA'], ink: '#1A1916' }, // ivory
} as const;

export type CardThemeName = keyof typeof CARD_THEMES;

export const CARD_THEME_NAMES = Object.keys(CARD_THEMES) as CardThemeName[];

export function isCardTheme(value: unknown): value is CardThemeName {
  return typeof value === 'string' && value in CARD_THEMES;
}

/** Light finishes need dark secondary text. */
export const isLightTheme = (theme: CardThemeName) => theme === 'pearl' || theme === 'gold';
