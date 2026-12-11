import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { colors, isDark, palette, tints, type GradientName } from '@/theme';

export interface GradientIconProps {
  icon: LucideIcon;
  /** Which category tint to use (the name is historical — it's a solid tint now). */
  gradient?: GradientName;
  size?: number;
  iconSize?: number;
  radius?: number;
  /** @deprecated Every badge is solid now; kept so old call sites still compile. */
  solid?: boolean;
  /** @deprecated No glow in Pearl Glass; ignored. */
  glow?: boolean;
}

/** Tints too pale to carry a light icon get a deeper stand-in. */
const SOLID: Partial<Record<GradientName, string>> = {
  brandSoft: palette.slate,
  sunrise: palette.ochre,
};

// A thin lit top edge and a soft lower shade, like an iOS Settings icon.
const BEVEL = isDark
  ? 'inset 0px 1px 0px rgba(255,255,255,0.22), inset 0px -1px 0px rgba(0,0,0,0.18)'
  : 'inset 0px 1px 0px rgba(255,255,255,0.35), inset 0px -1px 0px rgba(0,0,0,0.08)';

/**
 * A category badge: a solid squircle in the category's tint with a light
 * icon, the way iOS draws its Settings icons. The brand tint is ink.
 */
export function GradientIcon({
  icon: Icon,
  gradient = 'brand',
  size = 44,
  iconSize,
  radius,
}: GradientIconProps) {
  const tint = SOLID[gradient] ?? tints[gradient];
  const r = radius ?? size * 0.28;
  const brand = gradient === 'brand';
  return (
    <View
      style={[
        styles.base,
        { width: size, height: size, borderRadius: r, backgroundColor: tint, boxShadow: BEVEL },
      ]}
    >
      <Icon
        size={iconSize ?? size * 0.5}
        color={brand ? colors.onInk : colors.onTint}
        strokeWidth={2}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
});
