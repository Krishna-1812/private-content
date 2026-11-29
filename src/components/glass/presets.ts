/**
 * Glass materials, calibrated for the Pearl Glass canvas.
 *
 * Values follow liquid_glass_widgets' `ios27Light` / `ios27Indicator` presets
 * (frost tint ≈ #F8F8F8 at 53%, rim light 1, rim shade 1, edge absorption
 * 0.035, lit from the top), warmed to our pearl and slightly strengthened so
 * the rim still reads on Android and web, where there's no native glass.
 */
import { isDark } from '@/theme/scheme';

export type GlassVariant = 'regular' | 'thick' | 'clear' | 'tinted';

export interface GlassMaterial {
  /** Frost fill over the blur, where blur is real. */
  fill: string;
  /** Frost fill where nothing behind is blurred (Android without a target). */
  fillOpaque: string;
  /** expo-blur intensity (1–100). */
  blur: number;
  rimLight: number;
  rimShade: number;
  absorb: number;
  /** Bevel width as a fraction of the shortest side (liquidGL `bevelWidth`). */
  bevel: number;
  /** Bevel width cap in points. */
  bevelMax: number;
  sheen: number;
  dark: number;
}

export const MATERIALS: Record<GlassVariant, GlassMaterial> = {
  // Floating controls and bars — `glassEffect(.regular)`.
  regular: {
    fill: isDark ? 'rgba(46,43,38,0.5)' : 'rgba(252,251,248,0.52)',
    fillOpaque: isDark ? 'rgba(36,34,30,0.94)' : 'rgba(250,249,245,0.9)',
    blur: 42,
    rimLight: 1,
    rimShade: 1,
    absorb: 0.035,
    bevel: 0.22,
    bevelMax: 11,
    sheen: 0.55,
    dark: 0,
  },
  // Dialogs and sheets — denser frost so their text stays crisp over anything.
  thick: {
    fill: isDark ? 'rgba(38,36,32,0.84)' : 'rgba(250,249,245,0.82)',
    fillOpaque: isDark ? 'rgba(34,32,28,0.98)' : 'rgba(250,249,245,0.97)',
    blur: 60,
    rimLight: 1,
    rimShade: 0.8,
    absorb: 0.03,
    bevel: 0.2,
    bevelMax: 12,
    sheen: 0.45,
    dark: 0,
  },
  // Lenses (lifted indicators, switch thumbs) — clear, barely frosted.
  clear: {
    fill: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.14)',
    fillOpaque: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.32)',
    blur: 8,
    rimLight: 1.5,
    rimShade: 0.9,
    absorb: 0.05,
    bevel: 0.3,
    bevelMax: 14,
    sheen: 0.8,
    dark: 0,
  },
  // Coloured glass (hero cards, the toast) — the tint carries the colour.
  tinted: {
    fill: 'rgba(0,0,0,0)',
    fillOpaque: 'rgba(0,0,0,0)',
    blur: 50,
    rimLight: 0.9,
    rimShade: 0.4,
    absorb: 0.08,
    bevel: 0.14,
    bevelMax: 22,
    sheen: 1,
    dark: 1,
  },
};

/** How strongly a tint colours tinted glass, where we draw it ourselves. */
export const TINT_ALPHA = 0.84;

/** `#RRGGBB` + alpha → `rgba()`. */
export function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h.slice(0, 6);
  const n = parseInt(full, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
