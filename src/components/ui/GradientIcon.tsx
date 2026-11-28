import { LinearGradient } from 'expo-linear-gradient';
import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { hexToRgba } from '@/lib/color';
import { gradients, type GradientName } from '@/theme';

export interface GradientIconProps {
  icon: LucideIcon;
  gradient?: GradientName;
  size?: number;
  iconSize?: number;
  radius?: number;
  glow?: boolean;
}

/** A glossy gradient "app-icon" style badge with a white line icon. */
export function GradientIcon({
  icon: Icon,
  gradient = 'brand',
  size = 44,
  iconSize,
  radius,
  glow = true,
}: GradientIconProps) {
  const [start, end] = gradients[gradient];
  const r = radius ?? size * 0.32;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: r,
        boxShadow: glow ? `0px ${size * 0.18}px ${size * 0.4}px ${hexToRgba(end, 0.35)}` : undefined,
      }}
    >
      <LinearGradient
        colors={[start, end]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: r }]}
      />
      {/* Glossy top sheen */}
      <LinearGradient
        colors={['rgba(255,255,255,0.45)', 'rgba(255,255,255,0)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.6 }}
        style={[StyleSheet.absoluteFill, { borderRadius: r }]}
      />
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Icon size={iconSize ?? size * 0.48} color="#FFFFFF" strokeWidth={2} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
