/**
 * My Wallet design tokens — "Soft Light · Sky & Mint".
 * Morning sky through frosted glass: calm, bright, trustworthy, premium.
 */

export const palette = {
  // Base
  white: '#FFFFFF',
  canvas: '#F4F9FC',
  canvasDeep: '#E8F2F9',

  // Ink (text)
  ink: '#0E2A3F',
  inkSoft: '#46627A',
  inkMuted: '#8AA0B3',
  inkFaint: '#B9C8D5',

  // Brand
  sky: '#3BA8F5',
  skyDeep: '#1D84D4',
  skySoft: '#DCEFFD',
  mint: '#3DDBB1',
  mintDeep: '#12B088',
  mintSoft: '#D6F7EC',
  aqua: '#5CD6E8',
  periwinkle: '#7C9BFF',
  lilac: '#A99CFF',

  // Semantic
  success: '#12B088',
  warning: '#F2A93B',
  danger: '#EF5F6C',
  dangerSoft: '#FDE6E8',
} as const;

export const colors = {
  background: palette.canvas,
  text: palette.ink,
  textSecondary: palette.inkSoft,
  textMuted: palette.inkMuted,
  textFaint: palette.inkFaint,
  textOnAccent: palette.white,
  accent: palette.sky,
  accentDeep: palette.skyDeep,
  accentSoft: palette.skySoft,
  positive: palette.success,
  warning: palette.warning,
  danger: palette.danger,
  dangerSoft: palette.dangerSoft,

  // Frosted glass surfaces
  glass: 'rgba(255,255,255,0.66)',
  glassStrong: 'rgba(255,255,255,0.86)',
  glassSubtle: 'rgba(255,255,255,0.42)',
  glassBorder: 'rgba(255,255,255,0.95)',
  hairline: 'rgba(14,42,63,0.07)',
  hairlineStrong: 'rgba(14,42,63,0.12)',
  overlay: 'rgba(14,42,63,0.28)',
} as const;

/** Gradients are [start, end] pairs, drawn top-left → bottom-right. */
export const gradients = {
  brand: ['#2D93E8', '#13AE8C'],
  brandSoft: ['#E3F2FE', '#DDF8EF'],
  sky: ['#6CC2FF', '#3B98F0'],
  mint: ['#5BE6C0', '#22BE96'],
  sunrise: ['#FFFFFF', '#EAF5FC'],

  // Category gradients
  cards: ['#5DB8FF', '#7C8CFF'],
  photos: ['#B3A4FF', '#6EC3FF'],
  ids: ['#45DDB6', '#4FBFF0'],
  passwords: ['#62D9EA', '#4A8FF5'],
  bank: ['#2FC7A7', '#2E86D6'],
  notes: ['#FFD27A', '#FFAD85'],
  medical: ['#FF8C9E', '#FFB59B'],
} as const satisfies Record<string, readonly [string, string]>;

export type GradientName = keyof typeof gradients;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
  /** Standard horizontal screen gutter. */
  gutter: 20,
} as const;

export const radii = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 22,
  xl: 28,
  xxl: 34,
  pill: 999,
} as const;

/**
 * Soft, sky-tinted shadows. React Native 0.76+ supports the CSS-like
 * `boxShadow` style on iOS, Android and web.
 */
export const shadows = {
  none: undefined,
  xs: '0px 2px 6px rgba(29, 92, 140, 0.06)',
  sm: '0px 6px 16px rgba(29, 92, 140, 0.08)',
  md: '0px 12px 32px rgba(29, 92, 140, 0.11)',
  lg: '0px 20px 48px rgba(29, 92, 140, 0.14)',
  glow: '0px 12px 28px rgba(45, 147, 232, 0.35)',
  glowMint: '0px 12px 28px rgba(61, 219, 177, 0.38)',
} as const;

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
  mono: 'DMMono_400Regular',
  monoMedium: 'DMMono_500Medium',
} as const;

export const typography = {
  hero: { fontFamily: fonts.extrabold, fontSize: 40, lineHeight: 46, letterSpacing: -1.2 },
  display: { fontFamily: fonts.extrabold, fontSize: 32, lineHeight: 38, letterSpacing: -0.9 },
  title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, letterSpacing: -0.5 },
  headline: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.25 },
  body: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 23, letterSpacing: -0.1 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 23, letterSpacing: -0.15 },
  callout: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21, letterSpacing: -0.1 },
  label: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19, letterSpacing: -0.05 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  overline: {
    fontFamily: fonts.bold,
    fontSize: 11.5,
    lineHeight: 15,
    letterSpacing: 1.3,
    textTransform: 'uppercase' as const,
  },
  mono: { fontFamily: fonts.mono, fontSize: 16, lineHeight: 22, letterSpacing: 1.2 },
  monoLarge: { fontFamily: fonts.monoMedium, fontSize: 21, lineHeight: 28, letterSpacing: 2.4 },
} as const;

export type TypographyVariant = keyof typeof typography;

export const layout = {
  tabBarHeight: 68,
  tabBarBottomGap: 12,
  maxContentWidth: 560,
} as const;
