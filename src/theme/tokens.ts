/**
 * My Wallet design tokens — "Pearl Glass".
 * Warm pearl paper, soft pools of muted light, frosted glass on top and
 * near-black ink. Colour comes from muted, solid tints — never gradients.
 */

export const palette = {
  // Base
  white: '#FFFFFF',
  canvas: '#F2EFE9',
  canvasDeep: '#E8E3DA',
  paper: '#FBFAF7',

  // Ink (text)
  ink: '#1A1916',
  inkSoft: '#57534C',
  inkMuted: '#8B867C',
  inkFaint: '#BDB7AC',

  // Accent: deep sage, used sparingly (links, selected states, progress)
  sky: '#3F6656',
  skyDeep: '#2F5143',
  skySoft: '#E2EAE4',
  mint: '#5F8270',
  mintDeep: '#4E7F62',
  mintSoft: '#E1EBE3',
  aqua: '#4F7F84',
  periwinkle: '#5C6F86',
  lilac: '#86698A',

  // Muted category tints (solid)
  slate: '#5C6F86',
  plum: '#86698A',
  sage: '#5F8270',
  teal: '#4F7F84',
  olive: '#6E7A4F',
  ochre: '#A97A42',
  clay: '#B0645F',

  // Semantic
  success: '#4E7F62',
  warning: '#B8803A',
  danger: '#B5524A',
  dangerSoft: '#F4E2DE',
} as const;

export const colors = {
  background: palette.canvas,
  text: palette.ink,
  textSecondary: palette.inkSoft,
  textMuted: palette.inkMuted,
  textFaint: palette.inkFaint,
  textOnAccent: palette.white,
  /** Primary actions are solid ink. */
  ink: palette.ink,
  onInk: '#F6F3EE',
  accent: palette.sky,
  accentDeep: palette.skyDeep,
  accentSoft: palette.skySoft,
  positive: palette.success,
  warning: palette.warning,
  danger: palette.danger,
  dangerSoft: palette.dangerSoft,

  // Frosted glass surfaces
  glass: 'rgba(255,255,255,0.52)',
  glassStrong: 'rgba(255,255,255,0.74)',
  glassSubtle: 'rgba(255,255,255,0.34)',
  glassBorder: 'rgba(255,255,255,0.86)',
  hairline: 'rgba(26,25,22,0.08)',
  hairlineStrong: 'rgba(26,25,22,0.14)',
  overlay: 'rgba(26,25,22,0.32)',
} as const;

/** Category tints: one muted, solid colour per kind of thing. */
export const tints = {
  brand: palette.ink,
  brandSoft: palette.canvasDeep,
  sky: palette.slate,
  mint: palette.sage,
  sunrise: palette.paper,
  cards: palette.slate,
  photos: palette.plum,
  ids: palette.sage,
  passwords: palette.teal,
  bank: palette.olive,
  notes: palette.ochre,
  medical: palette.clay,
} as const;

export type GradientName = keyof typeof tints;

/**
 * Legacy name kept for the few places that still take a colour pair: every
 * pair is now a single solid colour, so nothing renders as a gradient.
 */
export const gradients = Object.fromEntries(Object.entries(tints).map(([k, c]) => [k, [c, c] as const])) as {
  [K in GradientName]: readonly [string, string];
};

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
 * Soft, warm-neutral shadows (no coloured glows). React Native 0.76+
 * supports the CSS-like `boxShadow` style on iOS, Android and web.
 */
export const shadows = {
  none: undefined,
  xs: '0px 1px 4px rgba(40, 36, 30, 0.06)',
  sm: '0px 4px 14px rgba(40, 36, 30, 0.07)',
  md: '0px 10px 28px rgba(40, 36, 30, 0.09)',
  lg: '0px 18px 44px rgba(40, 36, 30, 0.13)',
  glow: '0px 8px 20px rgba(26, 25, 22, 0.18)',
  glowMint: '0px 8px 20px rgba(26, 25, 22, 0.18)',
} as const;

export const fonts = {
  // Body: Geist, a clean sans-serif.
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
  extrabold: 'Geist_800ExtraBold',
  // Brand and large titles: Bricolage Grotesque.
  display: 'BricolageGrotesque_700Bold',
  displayHeavy: 'BricolageGrotesque_800ExtraBold',
  displayMedium: 'BricolageGrotesque_600SemiBold',
  mono: 'DMMono_400Regular',
  monoMedium: 'DMMono_500Medium',
} as const;

export const typography = {
  hero: { fontFamily: fonts.displayHeavy, fontSize: 42, lineHeight: 46, letterSpacing: -1.4 },
  display: { fontFamily: fonts.displayHeavy, fontSize: 34, lineHeight: 38, letterSpacing: -1.1 },
  title: { fontFamily: fonts.display, fontSize: 25, lineHeight: 30, letterSpacing: -0.6 },
  headline: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24, letterSpacing: -0.3 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, letterSpacing: -0.1 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 23, letterSpacing: -0.15 },
  callout: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, letterSpacing: -0.1 },
  label: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 19, letterSpacing: -0.05 },
  caption: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 18, letterSpacing: 0 },
  overline: {
    fontFamily: fonts.semibold,
    fontSize: 11.5,
    lineHeight: 15,
    letterSpacing: 1.2,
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
