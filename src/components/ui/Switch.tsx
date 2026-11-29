import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptics } from '@/lib/haptics';
import { colors } from '@/theme';
import { springs } from '@/theme/motion';

const W = 52;
const H = 32;
const KNOB = 26;

export function Switch({
  value,
  onValueChange,
  disabled,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (v: boolean) => void;
  disabled?: boolean;
  accessibilityLabel: string;
}) {
  const t = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    t.set(withSpring(value ? 1 : 0, springs.gentle));
  }, [value, t]);

  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(t.get(), [0, 1], [3, W - KNOB - 3]) }],
  }));
  const fill = useAnimatedStyle(() => ({ opacity: t.get() }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      hitSlop={8}
      onPress={() => {
        haptics.select();
        onValueChange(!value);
      }}
      style={[styles.track, disabled && { opacity: 0.45 }]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.on, fill]} />
      <Animated.View style={[styles.knob, knob]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: W,
    height: H,
    borderRadius: H / 2,
    backgroundColor: 'rgba(26,25,22,0.12)',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  on: { backgroundColor: colors.accent, borderRadius: H / 2 },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: '#FFFFFF',
    boxShadow: '0px 2px 6px rgba(26,25,22,0.22)',
  },
});
