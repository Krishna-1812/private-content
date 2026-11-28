import { LinearGradient } from 'expo-linear-gradient';
import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, gradients, radii, shadows, spacing } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface ChoiceChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: LucideIcon;
  style?: StyleProp<ViewStyle>;
}

/** A selectable pill — filters, card types, suggestions. */
export function ChoiceChip({ label, selected = false, onPress, icon: Icon, style }: ChoiceChipProps) {
  const fg = selected ? '#FFFFFF' : colors.textSecondary;
  return (
    <PressableScale
      onPress={onPress}
      haptic="select"
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[styles.base, selected ? styles.on : styles.off, style]}
    >
      {selected && (
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: radii.pill }]}
        />
      )}
      {Icon && (
        <View>
          <Icon size={15} color={fg} strokeWidth={2.4} />
        </View>
      )}
      <Text variant="label" color={fg}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.lg - 2,
    height: 38,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  off: {
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.xs,
  },
  on: { boxShadow: shadows.glow },
});
