import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { hexToRgba } from '@/lib/color';
import { colors, tints, type GradientName } from '@/theme';

export interface GradientIconProps {
  icon: LucideIcon;
  /** Which category tint to use (the name is historical — it's a solid tint now). */
  gradient?: GradientName;
  size?: number;
  iconSize?: number;
  radius?: number;
  /** Solid fill with a light icon, for hero moments. */
  solid?: boolean;
  /** @deprecated No glow in Pearl Glass; ignored. */
  glow?: boolean;
}

/**
 * A category badge: a frosted tile washed with the category's muted tint and
 * the icon drawn in that tint. The brand tint is solid ink.
 */
export function GradientIcon({
  icon: Icon,
  gradient = 'brand',
  size = 44,
  iconSize,
  radius,
  solid,
}: GradientIconProps) {
  const tint = tints[gradient];
  const r = radius ?? size * 0.3;
  const filled = solid || gradient === 'brand';
  return (
    <View
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: r,
          backgroundColor: filled ? tint : hexToRgba(tint, 0.13),
          borderColor: filled ? 'transparent' : hexToRgba(tint, 0.16),
        },
      ]}
    >
      <Icon
        size={iconSize ?? size * 0.46}
        color={filled ? colors.onInk : tint}
        strokeWidth={filled ? 2 : 1.9}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
