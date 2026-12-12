import { BlurView } from 'expo-blur';
import { GlassView } from 'expo-glass-effect';
import { useState, type ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { useGlassBackdrop, type GlassTarget } from './backdrop';
import { GlassOptics } from './GlassOptics';
import { glassPlatform, hasNativeGlass } from './native';
import { MATERIALS, TINT_ALPHA, withAlpha, type GlassMaterial, type GlassVariant } from './presets';
import { isDark } from '@/theme';

/** The soft, warm shadow under floating glass. */
export const GLASS_SHADOW = isDark
  ? '0px 10px 26px rgba(0,0,0,0.38), 0px 2px 6px rgba(0,0,0,0.2)'
  : '0px 10px 26px rgba(40,36,30,0.10), 0px 2px 6px rgba(40,36,30,0.05)';

export interface LiquidGlassProps extends Omit<ViewProps, 'style'> {
  /** Corner radius in points, or `'pill'` for fully rounded ends. */
  radius?: number | 'pill';
  variant?: GlassVariant;
  /** Solid colour for `tinted` glass. */
  tint?: string;
  /** Native touch response on iOS 26 (the glass flexes and glints under the finger). */
  interactive?: boolean;
  /** 0–1 lens lift, for lifted-lens controls. */
  lift?: SharedValue<number>;
  /** Specular pools that follow tilt (hero surfaces). Defaults per material. */
  sheen?: number;
  /** A soft drop shadow (custom `boxShadow` string, or `false`). */
  shadow?: boolean | string;
  /** Android: the content to blur (defaults to the nearest `GlassBackdrop`). */
  blurTarget?: GlassTarget | null;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/**
 * A pane of liquid glass.
 *
 * - iOS 26+: Apple's own Liquid Glass (`expo-glass-effect`), with true
 *   refraction and the system's touch response.
 * - Everywhere else: a real backdrop blur with a warm pearl frost, and our
 *   GPU shader on top drawing the rim light, edge shading and specular that
 *   make glass read as glass (see `shader.ts`).
 */
export function LiquidGlass({
  radius = 24,
  variant = 'regular',
  tint,
  interactive,
  lift,
  sheen,
  shadow = true,
  blurTarget,
  style,
  children,
  onLayout,
  ...rest
}: LiquidGlassProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const contextTarget = useGlassBackdrop();
  const target = blurTarget === undefined ? contextTarget : blurTarget;
  const material = MATERIALS[variant];
  const r = radius === 'pill' ? size.height / 2 || 999 : radius;

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    // A hidden screen (display: none on web) reports 0×0; keep the canvas so
    // going back does not rebuild its WebGL context.
    const hidden = width === 0 && height === 0;
    if (!hidden && (width !== size.width || height !== size.height)) setSize({ width, height });
    onLayout?.(e);
  };

  const optics = (m: GlassMaterial, sheenAmount?: number) =>
    size.width > 0 ? (
      <GlassOptics
        width={size.width}
        height={size.height}
        radius={r}
        material={m}
        lift={lift}
        sheen={sheenAmount}
      />
    ) : null;

  if (hasNativeGlass()) {
    // Apple draws the rim and refraction; we only add tilt-following light
    // to hero surfaces and lifted lenses.
    const extra = lift || (sheen ?? 0) > 0;
    return (
      <GlassView
        {...rest}
        onLayout={handleLayout}
        glassEffectStyle={variant === 'clear' ? 'clear' : 'regular'}
        tintColor={variant === 'tinted' ? tint : undefined}
        isInteractive={interactive}
        colorScheme={isDark ? 'dark' : 'light'}
        style={[{ borderRadius: r }, style]}
      >
        {extra ? (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { borderRadius: r, overflow: 'hidden' }]}
          >
            {optics(
              { ...material, rimShade: 0, absorb: 0, rimLight: lift ? material.rimLight * 0.6 : 0.2 },
              sheen,
            )}
          </View>
        ) : null}
        {children}
      </GlassView>
    );
  }

  // Android blurs only a target, and only fast enough on Android 12+ (older
  // versions get the denser frost instead).
  const androidBlur = !!target && (Platform.OS !== 'android' || Number(Platform.Version) >= 31);
  const realBlur = glassPlatform() !== 'android' || androidBlur;
  const fill =
    variant === 'tinted' && tint
      ? withAlpha(tint, realBlur ? TINT_ALPHA : 0.97)
      : realBlur
        ? material.fill
        : material.fillOpaque;
  const boxShadow = shadow === false ? undefined : typeof shadow === 'string' ? shadow : GLASS_SHADOW;

  return (
    <View {...rest} onLayout={handleLayout} style={[{ borderRadius: r, boxShadow }, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.behind, { borderRadius: r }]}>
        {realBlur ? (
          <BlurView
            intensity={material.blur}
            tint={isDark ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
            {...(Platform.OS === 'android' && target
              ? { blurTarget: target, blurMethod: 'dimezisBlurViewSdk31Plus' as const }
              : {})}
          />
        ) : null}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
        {optics(material, sheen)}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  // Behind the content: on web, icons and text inputs aren't positioned, so
  // without this the glass would paint over them.
  behind: { overflow: 'hidden', zIndex: -1 },
});
