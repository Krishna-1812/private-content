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
 * Frosted glass surface. On the airy Soft Light canvas a translucent white
 * fill + bright hairline border + long sky-tinted shadow reads as frosted
 * glass while staying fast on every device.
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
  base: {
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  highlight: {
    ...StyleSheet.absoluteFill,
    borderTopWidth: 1.5,
    borderColor: 'rgba(255,255,255,1)',
    opacity: 0.9,
  },
});
