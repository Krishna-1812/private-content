import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptics } from '@/lib/haptics';
import { gradients } from '@/theme';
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
      <Animated.View style={[StyleSheet.absoluteFill, fill]}>
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: H / 2 }]}
        />
      </Animated.View>
      <Animated.View style={[styles.knob, knob]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: W,
    height: H,
    borderRadius: H / 2,
    backgroundColor: 'rgba(14,42,63,0.12)',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  knob: {
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: '#FFFFFF',
    boxShadow: '0px 2px 6px rgba(14,42,63,0.22)',
  },
});
