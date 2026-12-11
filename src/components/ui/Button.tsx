import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { glassFace } from '@/components/glass/ClearGlass';
import type { HapticName } from '@/lib/haptics';
import { colors, radii, shadows, spacing } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  /** Override the press feel (e.g. `lock` for Lock now). */
  haptic?: HapticName | 'none';
}

const heights: Record<Size, number> = { md: 48, lg: 58 };

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon: Icon,
  loading,
  disabled,
  fullWidth,
  style,
  accessibilityHint,
  haptic,
}: ButtonProps) {
  const isPrimary = variant === 'primary';
  const textColor = variant === 'primary' ? colors.onInk : variant === 'danger' ? colors.danger : colors.text;

  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      haptic={haptic ?? (isPrimary ? 'press' : 'tap')}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={[
        styles.base,
        { height: heights[size], alignSelf: fullWidth ? 'stretch' : 'auto' },
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'danger' && styles.danger,
        style,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={textColor} />
        ) : (
          <>
            {Icon && <Icon size={size === 'lg' ? 20 : 18} color={textColor} strokeWidth={2.2} />}
            <Text variant={size === 'lg' ? 'bodyStrong' : 'label'} color={textColor}>
              {label}
            </Text>
          </>
        )}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xxl,
    justifyContent: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  primary: {
    backgroundColor: colors.ink,
    boxShadow: shadows.glow,
  },
  secondary: {
    ...glassFace('strong', shadows.sm),
  },
  danger: {
    backgroundColor: colors.dangerSoft,
  },
});
