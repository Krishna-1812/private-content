import type { StyleProp, ViewProps, ViewStyle } from 'react-native';

import { ClearGlass, type ClearGlassVariant } from '@/components/glass/ClearGlass';
import { radii, spacing } from '@/theme';

type GlassVariant = 'default' | 'strong' | 'subtle' | 'clear';

export interface GlassCardProps extends ViewProps {
  variant?: GlassVariant;
  padding?: number;
  radius?: number;
  elevated?: boolean;
  /** Colours the glass, for tiles that carry a section's colour. */
  tint?: string;
  style?: StyleProp<ViewStyle>;
}

const material: Record<GlassVariant, ClearGlassVariant> = {
  default: 'regular',
  strong: 'strong',
  subtle: 'subtle',
  clear: 'clear',
};

/**
 * A content surface of clear glass, in the spirit of iOS 26: the colour
 * behind shows through a real blur, and the edges catch the light (a bright
 * line along the top, softer rims down the sides). See `ClearGlass`.
 */
export function GlassCard({
  variant = 'default',
  padding = spacing.lg,
  radius = radii.xl,
  elevated = true,
  tint,
  style,
  children,
  ...rest
}: GlassCardProps) {
  return (
    <ClearGlass
      {...rest}
      variant={material[variant]}
      radius={radius}
      elevated={elevated}
      tint={tint}
      style={[{ padding }, style]}
    >
      {children}
    </ClearGlass>
  );
}
