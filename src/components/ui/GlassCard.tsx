import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { colors, radii, shadows, spacing } from '@/theme';

type GlassVariant = 'default' | 'strong' | 'subtle';

export interface GlassCardProps extends ViewProps {
  variant?: GlassVariant;
  padding?: number;
  radius?: number;
  elevated?: boolean;
  style?: StyleProp<ViewStyle>;
}

const fill: Record<GlassVariant, string> = {
  default: colors.glass,
  strong: colors.glassStrong,
  subtle: colors.glassSubtle,
};

/**
 * A calm pearl content surface. Following Apple's rule (and
 * liquid_glass_widgets' `GlassSurfaceStyle.solid`), content cards stay quiet
 * so the floating liquid glass reads clearly above them; they borrow its
 * lighting, though: a bright rim where the light from the top catches the
 * edge, and a faint shaded rim along the bottom.
 */
export function GlassCard({
  variant = 'default',
  padding = spacing.lg,
  radius = radii.xl,
  elevated = true,
  style,
  children,
  ...rest
}: GlassCardProps) {
  return (
    <View
      {...rest}
      style={[
        styles.base,
        {
          backgroundColor: fill[variant],
          borderRadius: radius,
          padding,
          boxShadow: elevated ? shadows.md : undefined,
        },
        style,
      ]}
    >
      {/* Top highlight — the "light catching the glass edge" detail. */}
      <View pointerEvents="none" style={[styles.highlight, { borderRadius: radius }]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {},
  highlight: {
    ...StyleSheet.absoluteFill,
    borderWidth: 1,
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(255,255,255,1)',
    borderLeftColor: 'rgba(255,255,255,0.55)',
    borderRightColor: 'rgba(255,255,255,0.55)',
    borderBottomColor: 'rgba(26,25,22,0.05)',
  },
});
