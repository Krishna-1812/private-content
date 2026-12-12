import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { useGlassBackdrop } from './backdrop';
import { glassPlatform } from './native';
import { withAlpha } from './presets';
import { isDark } from '@/theme/scheme';

export type ClearGlassVariant = 'clear' | 'regular' | 'strong' | 'subtle';

/**
 * How see-through each kind of glass is. Light glass is mostly the colour
 * behind it; dark glass is a faint lift off the night.
 */
const FILL: Record<ClearGlassVariant, number> = isDark
  ? { clear: 0.055, regular: 0.075, strong: 0.115, subtle: 0.045 }
  : { clear: 0.22, regular: 0.34, strong: 0.56, subtle: 0.18 };

/** Where nothing behind can be blurred (older Android), the frost is denser so text stays readable. */
const FILL_OPAQUE: Record<ClearGlassVariant, string> = isDark
  ? {
      clear: 'rgba(40,38,34,0.9)',
      regular: 'rgba(40,38,34,0.92)',
      strong: 'rgba(46,44,40,0.95)',
      subtle: 'rgba(36,34,30,0.9)',
    }
  : {
      clear: 'rgba(250,249,245,0.82)',
      regular: 'rgba(250,249,245,0.86)',
      strong: 'rgba(252,251,248,0.92)',
      subtle: 'rgba(250,249,245,0.78)',
    };

/**
 * The light of the glass: a bright specular line along the top edge, softer
 * rims down the sides and bottom, and a faint glow just inside the edge, which
 * is what makes a pane look thick, like Apple's glass. No gradients: these
 * are inset shadows.
 */
export const GLASS_RIMS = isDark
  ? 'inset 0px 1px 0px rgba(255,255,255,0.30), inset 0px -1px 0px rgba(255,255,255,0.07), inset 1px 0px 0px rgba(255,255,255,0.09), inset -1px 0px 0px rgba(255,255,255,0.09), inset 0px 0px 18px rgba(255,255,255,0.045)'
  : 'inset 0px 1.2px 0px rgba(255,255,255,0.95), inset 0px -1px 0px rgba(255,255,255,0.45), inset 1px 0px 0px rgba(255,255,255,0.5), inset -1px 0px 0px rgba(255,255,255,0.5), inset 0px 0px 18px rgba(255,255,255,0.3)';

/** The soft drop under a pane: warm in the light, deeper at night. Never a coloured glow. */
export const GLASS_DROP = isDark
  ? '0px 14px 34px rgba(0,0,0,0.42), 0px 2px 6px rgba(0,0,0,0.2)'
  : '0px 12px 32px rgba(60,45,30,0.11), 0px 2px 6px rgba(60,45,30,0.05)';

/** Web blur: enough to melt the colour behind into light, with the saturation lift Apple uses. */
const WEB_BLUR = 'blur(22px) saturate(190%)';

export interface ClearGlassProps extends ViewProps {
  variant?: ClearGlassVariant;
  radius?: number;
  /** Colours the glass (as coloured glass, not paint). */
  tint?: string;
  /** How strongly `tint` colours the glass, 0–1. */
  tintAlpha?: number;
  /** Drop shadow under the pane. */
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/**
 * A pane of clear glass for content: tiles, cards, grouped lists and fields.
 *
 * Lighter than `LiquidGlass` (no shader), so a screen can hold many of them:
 * a real backdrop blur (CSS on web, the system material on iOS, the screen's
 * blur target on Android 12+), a see-through fill, and the rims above.
 */
export function ClearGlass({
  variant = 'regular',
  radius = 24,
  tint,
  tintAlpha,
  elevated = true,
  style,
  children,
  ...rest
}: ClearGlassProps) {
  const target = useGlassBackdrop();
  const platform = glassPlatform();
  const androidBlur = !!target && (Platform.OS !== 'android' || Number(Platform.Version) >= 31);
  const realBlur = platform !== 'android' || androidBlur;

  const fill = tint
    ? withAlpha(tint, realBlur ? (tintAlpha ?? (isDark ? 0.5 : 0.62)) : 0.95)
    : realBlur
      ? `rgba(255,255,255,${FILL[variant]})`
      : FILL_OPAQUE[variant];

  return (
    <View {...rest} style={[{ borderRadius: radius, boxShadow: elevated ? GLASS_DROP : undefined }, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.behind, { borderRadius: radius }]}>
        {realBlur ? <Frost target={platform === 'android' ? target : null} /> : null}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
      </View>
      {children}
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: radius, boxShadow: GLASS_RIMS }]}
      />
    </View>
  );
}

function Frost({ target }: { target: ReturnType<typeof useGlassBackdrop> }) {
  if (Platform.OS === 'web') {
    // react-native-web passes `backdropFilter` through (and adds the -webkit- prefix Safari needs).
    return <View style={[StyleSheet.absoluteFill, { backdropFilter: WEB_BLUR } as ViewStyle]} />;
  }
  return (
    <BlurView
      intensity={isDark ? 55 : 45}
      tint={isDark ? 'systemUltraThinMaterialDark' : 'systemUltraThinMaterialLight'}
      style={StyleSheet.absoluteFill}
      {...(Platform.OS === 'android' && target
        ? { blurTarget: target, blurMethod: 'dimezisBlurViewSdk31Plus' as const }
        : {})}
    />
  );
}

const styles = StyleSheet.create({
  // Behind the content: on web, icons and text inputs aren't positioned, so
  // without this the glass would paint over them.
  behind: { overflow: 'hidden', zIndex: -1 },
});

/** Fill for a small surface on native, where it isn't blurred: frosted but still see-through. */
const FACE_NATIVE: Record<ClearGlassVariant, string> = isDark
  ? {
      clear: 'rgba(255,255,255,0.06)',
      regular: 'rgba(255,255,255,0.08)',
      strong: 'rgba(255,255,255,0.11)',
      subtle: 'rgba(255,255,255,0.045)',
    }
  : {
      clear: 'rgba(255,255,255,0.46)',
      regular: 'rgba(255,255,255,0.56)',
      strong: 'rgba(255,255,255,0.74)',
      subtle: 'rgba(255,255,255,0.34)',
    };

/** Web fill is lighter: the blur behind does the frosting. */
const FACE_WEB: Record<ClearGlassVariant, string> = isDark
  ? {
      clear: 'rgba(255,255,255,0.055)',
      regular: 'rgba(255,255,255,0.075)',
      strong: 'rgba(255,255,255,0.11)',
      subtle: 'rgba(255,255,255,0.045)',
    }
  : {
      clear: 'rgba(255,255,255,0.3)',
      regular: 'rgba(255,255,255,0.42)',
      strong: 'rgba(255,255,255,0.6)',
      subtle: 'rgba(255,255,255,0.24)',
    };

/**
 * The look of clear glass as a plain style, for small surfaces such as chips,
 * fields and rows where a full `ClearGlass` per item would be heavy: the same
 * rims, a see-through fill and, on web, a real backdrop blur.
 * `shadow` adds a drop shadow (a `shadows.*` token) under the rims.
 */
export function glassFace(variant: ClearGlassVariant = 'regular', shadow?: string): ViewStyle {
  const web = Platform.OS === 'web';
  return {
    backgroundColor: (web ? FACE_WEB : FACE_NATIVE)[variant],
    boxShadow: shadow ? `${GLASS_RIMS}, ${shadow}` : GLASS_RIMS,
    ...(web ? ({ backdropFilter: 'blur(18px) saturate(180%)' } as ViewStyle) : null),
  };
}
