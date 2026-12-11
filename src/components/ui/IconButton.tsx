import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { LiquidGlass } from '@/components/glass';
import type { HapticName } from '@/lib/haptics';
import { colors } from '@/theme';

import { PressableScale } from './PressableScale';

export interface IconButtonProps {
  icon: LucideIcon;
  onPress?: () => void;
  accessibilityLabel: string;
  size?: number;
  tone?: 'glass' | 'plain';
  color?: string;
  style?: StyleProp<ViewStyle>;
  /** Override the tap feel (e.g. `lock` for the lock button). */
  haptic?: HapticName | 'none';
}

/**
 * A round control. The glass tone is a floating bead of liquid glass that
 * swells under the finger like iOS 26 controls (rather than sinking).
 */
export function IconButton({
  icon: Icon,
  onPress,
  accessibilityLabel,
  size = 44,
  tone = 'glass',
  color = colors.text,
  style,
  haptic,
}: IconButtonProps) {
  const glass = tone === 'glass';
  return (
    <PressableScale
      onPress={onPress}
      haptic={haptic}
      accessibilityLabel={accessibilityLabel}
      scaleTo={glass ? 1.1 : 0.9}
      hitSlop={8}
      style={[styles.base, { width: size, height: size, borderRadius: size / 2 }, style]}
    >
      {glass ? (
        <LiquidGlass radius={size / 2} interactive style={[StyleSheet.absoluteFill, styles.base]}>
          <Icon size={size * 0.45} color={color} strokeWidth={2} />
        </LiquidGlass>
      ) : (
        <Icon size={size * 0.45} color={color} strokeWidth={2} />
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
});
