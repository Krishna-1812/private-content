/** Card finishes. Pure data so non-UI code (and tests) can reference them. */
export const CARD_THEMES = {
  sky: { colors: ['#5BBEFF', '#3D8BF2', '#5B6CF0'], ink: '#FFFFFF' },
  mint: { colors: ['#58E3BD', '#22BFA0', '#1E9FC4'], ink: '#FFFFFF' },
  aurora: { colors: ['#A99CFF', '#6EB7FF', '#5BE3C4'], ink: '#FFFFFF' },
  coral: { colors: ['#FF9A8B', '#FF6F91', '#C56CF0'], ink: '#FFFFFF' },
  sunset: { colors: ['#FFC371', '#FF8F70', '#FF5F8F'], ink: '#FFFFFF' },
  midnight: { colors: ['#1B3550', '#0E2235', '#173E52'], ink: '#EAF6FF' },
  onyx: { colors: ['#3A3F47', '#16191E', '#2A2E35'], ink: '#F2F4F7' },
  gold: { colors: ['#F3DFA2', '#D4AF62', '#B8893D'], ink: '#3A2A0C' },
  pearl: { colors: ['#FFFFFF', '#EEF6FC', '#DDEEF8'], ink: '#0E2A3F' },
} as const;

export type CardThemeName = keyof typeof CARD_THEMES;

export const CARD_THEME_NAMES = Object.keys(CARD_THEMES) as CardThemeName[];

export function isCardTheme(value: unknown): value is CardThemeName {
  return typeof value === 'string' && value in CARD_THEMES;
}

/** Light finishes need dark secondary text. */
export const isLightTheme = (theme: CardThemeName) => theme === 'pearl' || theme === 'gold';
