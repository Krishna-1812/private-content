import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOutDown, SlideInDown } from 'react-native-reanimated';

import { LiquidGlass } from '@/components/glass';
import { PressableScale, Text } from '@/components/ui';
import { colors, fonts, radii, spacing } from '@/theme';

export interface BarAction {
  key: string;
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  danger?: boolean;
  active?: boolean;
}

/** Floating action bar shown while items are selected. */
export function SelectionBar({
  actions,
  disabled,
  bottom,
}: {
  actions: BarAction[];
  disabled?: boolean;
  bottom: number;
}) {
  return (
    <Animated.View
      entering={SlideInDown.springify().damping(20)}
      exiting={FadeOutDown.duration(160)}
      style={[styles.wrap, { bottom }]}
    >
      <LiquidGlass
        variant="tinted"
        tint={colors.ink}
        radius={radii.xl}
        shadow="0px 18px 40px rgba(26,25,22,0.3)"
        style={styles.bar}
      >
        {actions.map(({ key, icon: Icon, label, onPress, danger, active }) => (
          <PressableScale
            key={key}
            onPress={onPress}
            disabled={disabled}
            scaleTo={0.88}
            haptic="tap"
            accessibilityLabel={label}
            style={[styles.action, disabled && styles.disabled]}
          >
            <View>
              <Icon
                size={21}
                color={danger ? '#E8A39A' : active ? '#E8A39A' : '#FFFFFF'}
                fill={active ? '#E8A39A' : 'transparent'}
                strokeWidth={2.1}
              />
            </View>
            <Text style={[styles.label, danger && styles.danger]} numberOfLines={1}>
              {label}
            </Text>
          </PressableScale>
        ))}
      </LiquidGlass>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.lg, right: spacing.lg },
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  action: { flex: 1, alignItems: 'center', gap: 4 },
  disabled: { opacity: 0.4 },
  label: { color: 'rgba(255,255,255,0.86)', fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14 },
  danger: { color: '#E8A39A' },
});
