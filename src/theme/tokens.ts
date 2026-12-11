/**
 * My Wallet design tokens — "Pearl Glass".
 * Warm pearl paper, soft pools of muted light, frosted glass on top and
 * near-black ink. Colour comes from muted, solid tints — never gradients.
 */

import { isDark } from './scheme';

const lightPalette = {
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
};

/** Warm night: ink paper, pearl text, the same muted tints lit a little brighter. */
const darkPalette: typeof lightPalette = {
  white: '#FFFFFF',
  canvas: '#131210',
  canvasDeep: '#1C1A17',
  paper: '#211F1B',

  ink: '#F2EFE9',
  inkSoft: '#CBC5BA',
  inkMuted: '#958F84',
  inkFaint: '#5F5A52',

  sky: '#9CC0AC',
  skyDeep: '#B3D1C0',
  skySoft: '#22302A',
  mint: '#8FB3A0',
  mintDeep: '#9CC5AB',
  mintSoft: '#20302A',
  aqua: '#7FA9AD',
  periwinkle: '#8C9DB4',
  lilac: '#B095B4',

  slate: '#5E7290',
  plum: '#8C6E91',
  sage: '#5F8672',
  teal: '#4F8388',
  olive: '#717E50',
  ochre: '#AD7E44',
  clay: '#B46862',

  success: '#86B897',
  warning: '#DDAA62',
  danger: '#E5847A',
  dangerSoft: '#3A2320',
};

export const palette = isDark ? darkPalette : lightPalette;

const lightColors = {
  background: lightPalette.canvas,
  text: lightPalette.ink,
  textSecondary: lightPalette.inkSoft,
  textMuted: lightPalette.inkMuted,
  textFaint: lightPalette.inkFaint,
  textOnAccent: '#FFFFFF',
  /** Primary actions are solid ink. */
  ink: lightPalette.ink,
  onInk: '#F6F3EE',
  accent: lightPalette.sky,
  accentDeep: lightPalette.skyDeep,
  accentSoft: lightPalette.skySoft,
  positive: lightPalette.success,
  warning: lightPalette.warning,
  danger: lightPalette.danger,
  dangerSoft: lightPalette.dangerSoft,

  // Frosted glass surfaces
  glass: 'rgba(255,255,255,0.52)',
  glassStrong: 'rgba(255,255,255,0.74)',
  glassSubtle: 'rgba(255,255,255,0.34)',
  glassBorder: 'rgba(255,255,255,0.86)',
  /** The bright rim where light catches a glass edge. */
  rimLight: 'rgba(255,255,255,1)',
  rimSide: 'rgba(255,255,255,0.55)',
  rimShade: 'rgba(26,25,22,0.05)',
  /** An opaque surface for inputs, chips and sheets. */
  surface: '#FFFFFF',
  hairline: 'rgba(26,25,22,0.08)',
  hairlineStrong: 'rgba(26,25,22,0.14)',
  overlay: 'rgba(26,25,22,0.32)',
  /** Text and icons on a solid category tint. */
  onTint: '#F6F3EE',
  onTintSoft: 'rgba(246,243,238,0.72)',
  tintWash: 'rgba(255,255,255,0.16)',
};

const darkColors: typeof lightColors = {
  background: darkPalette.canvas,
  text: darkPalette.ink,
  textSecondary: darkPalette.inkSoft,
  textMuted: darkPalette.inkMuted,
  textFaint: darkPalette.inkFaint,
  textOnAccent: '#131210',
  // In the dark, primary actions are solid pearl with ink text.
  ink: '#F2EFE9',
  onInk: '#151412',
  accent: darkPalette.sky,
  accentDeep: darkPalette.skyDeep,
  accentSoft: darkPalette.skySoft,
  positive: darkPalette.success,
  warning: darkPalette.warning,
  danger: darkPalette.danger,
  dangerSoft: darkPalette.dangerSoft,

  glass: 'rgba(255,255,255,0.07)',
  glassStrong: 'rgba(255,255,255,0.11)',
  glassSubtle: 'rgba(255,255,255,0.045)',
  glassBorder: 'rgba(255,255,255,0.16)',
  rimLight: 'rgba(255,255,255,0.22)',
  rimSide: 'rgba(255,255,255,0.09)',
  rimShade: 'rgba(0,0,0,0.25)',
  surface: '#22201C',
  hairline: 'rgba(255,255,255,0.08)',
  hairlineStrong: 'rgba(255,255,255,0.15)',
  overlay: 'rgba(0,0,0,0.55)',
  onTint: '#F6F3EE',
  onTintSoft: 'rgba(246,243,238,0.72)',
  tintWash: 'rgba(255,255,255,0.14)',
};

export const colors = isDark ? darkColors : lightColors;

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

/** The sections of the vault, each with its own colour world. */
export type World =
  'home' | 'cards' | 'photos' | 'ids' | 'passwords' | 'bank' | 'notes' | 'medical' | 'settings';

/**
 * Each section's background light: three soft pools behind its pages, drawn
 * from its tint, so Passwords feels teal and Notes feels ochre without ever
 * using a gradient on a surface.
 */
const lightWorlds: Record<World, readonly [string, string, string]> = {
  // A step deeper than the old pearl light, so clear glass has colour to catch. Still muted.
  home: ['#A3C1AE', '#E3B59C', '#A9B8D2'],
  settings: ['#C9C2B5', '#A9B8D2', '#A3C1AE'],
  cards: ['#A9B8D2', '#D6C08E', '#9DADCC'],
  photos: ['#CDB0CD', '#E3B59C', '#B6A3CE'],
  ids: ['#A3C1AE', '#C2D2AE', '#A9B8D2'],
  passwords: ['#9CC2C5', '#A9B8D2', '#A3C1AE'],
  bank: ['#BEC59A', '#DCC69A', '#A3C1AE'],
  notes: ['#E3C394', '#E3B59C', '#D2C5A4'],
  medical: ['#E3ABA3', '#E3B59C', '#CDB0CD'],
};
const darkWorlds: Record<World, readonly [string, string, string]> = {
  home: ['#22443A', '#4E2E25', '#24365A'],
  settings: ['#2A2722', '#1F2F4A', '#1E3A2F'],
  cards: ['#1F2F4A', '#3D3320', '#22304F'],
  photos: ['#3A2440', '#4A2A22', '#2E2448'],
  ids: ['#1E3A2F', '#2C3A22', '#1F2F4A'],
  passwords: ['#173A3D', '#1F2F4A', '#1E3A2F'],
  bank: ['#2F3A1C', '#43361C', '#1E3A2F'],
  notes: ['#4A3418', '#4A2A22', '#3A3220'],
  medical: ['#4A2220', '#4A2A22', '#3A2440'],
};
export const worlds = isDark ? darkWorlds : lightWorlds;

/** The accent tint of each section's world. */
export const worldTint: Record<World, string> = {
  home: palette.sage,
  settings: palette.slate,
  cards: tints.cards,
  photos: tints.photos,
  ids: tints.ids,
  passwords: tints.passwords,
  bank: tints.bank,
  notes: tints.notes,
  medical: tints.medical,
};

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
export const shadows = isDark
  ? ({
      none: undefined,
      xs: '0px 1px 4px rgba(0, 0, 0, 0.3)',
      sm: '0px 4px 14px rgba(0, 0, 0, 0.32)',
      md: '0px 10px 28px rgba(0, 0, 0, 0.36)',
      lg: '0px 18px 44px rgba(0, 0, 0, 0.45)',
      glow: '0px 8px 20px rgba(0, 0, 0, 0.4)',
      glowMint: '0px 8px 20px rgba(0, 0, 0, 0.4)',
    } as const)
  : ({
      none: undefined,
      xs: '0px 1px 4px rgba(40, 36, 30, 0.06)',
      sm: '0px 4px 14px rgba(40, 36, 30, 0.07)',
      md: '0px 10px 28px rgba(40, 36, 30, 0.09)',
      lg: '0px 18px 44px rgba(40, 36, 30, 0.13)',
      glow: '0px 8px 20px rgba(26, 25, 22, 0.18)',
      glowMint: '0px 8px 20px rgba(26, 25, 22, 0.18)',
    } as const);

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
