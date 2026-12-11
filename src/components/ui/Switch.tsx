import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { GlassRim } from '@/components/glass';
import { haptics } from '@/lib/haptics';
import { colors } from '@/theme';
import { springs } from '@/theme/motion';

const W = 52;
const H = 32;
const KNOB = 26;
/** How much wider the thumb grows when it lifts into a lens. */
const STRETCH = 9;

/**
 * An iOS-style switch whose thumb lifts into a clear glass lens while you
 * touch or drag it (liquid_glass_widgets' `GlassSwitch`), then drops back to
 * a solid pearl thumb.
 */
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
  const lift = useSharedValue(0);
  const start = useSharedValue(0);
  const dragging = useSharedValue(false);

  useEffect(() => {
    if (!dragging.value) t.set(withSpring(value ? 1 : 0, springs.gentle));
  }, [value, t, dragging]);

  const set = (next: boolean) => {
    if (next !== value) {
      if (next) haptics.toggleOn();
      else haptics.toggleOff();
      onValueChange(next);
    } else {
      haptics.select();
      t.set(withSpring(value ? 1 : 0, springs.gentle));
    }
  };

  const pan = usePanGesture({
    enabled: !disabled,
    activeOffsetX: [-4, 4],
    onActivate: () => {
      'worklet';
      dragging.set(true);
      start.set(t.value);
      lift.set(withSpring(1, springs.press));
    },
    onUpdate: (e) => {
      'worklet';
      t.set(Math.max(0, Math.min(1, start.value + e.translationX / (W - KNOB - 6))));
    },
    onDeactivate: () => {
      'worklet';
      const next = t.value > 0.5;
      t.set(withSpring(next ? 1 : 0, springs.gentle));
      scheduleOnRN(set, next);
    },
    onFinalize: () => {
      'worklet';
      dragging.set(false);
      lift.set(withDelay(80, withSpring(0, springs.gentle)));
    },
  });

  const knob = useAnimatedStyle(() => {
    const w = KNOB + STRETCH * lift.value;
    return {
      width: w,
      transform: [{ translateX: 3 + t.value * (W - w - 6) }, { scale: 1 + 0.14 * lift.value }],
    };
  });
  const knobFill = useAnimatedStyle(() => ({ opacity: 1 - 0.85 * lift.value }));
  const fill = useAnimatedStyle(() => ({ opacity: t.value }));

  return (
    <GestureDetector gesture={pan}>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: value, disabled }}
        accessibilityLabel={accessibilityLabel}
        disabled={disabled}
        hitSlop={8}
        onPressIn={() => lift.set(withSpring(1, springs.press))}
        onPressOut={() => {
          if (!dragging.value) lift.set(withDelay(120, withSpring(0, springs.gentle)));
        }}
        onPress={() => set(!value)}
        style={[styles.track, disabled && { opacity: 0.45 }]}
      >
        <Animated.View style={[StyleSheet.absoluteFill, styles.on, fill]} />
        <Animated.View style={[styles.knob, knob]}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.knobFill, knobFill]} />
          <GlassRim variant="clear" radius={KNOB / 2} lift={lift} sheen={0.4} />
        </Animated.View>
      </Pressable>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  track: {
    width: W,
    height: H,
    borderRadius: H / 2,
    backgroundColor: colors.hairlineStrong,
    justifyContent: 'center',
  },
  on: { backgroundColor: colors.accent, borderRadius: H / 2 },
  knob: {
    height: KNOB,
    borderRadius: KNOB / 2,
    boxShadow: '0px 2px 6px rgba(26,25,22,0.22)',
  },
  knobFill: { borderRadius: KNOB / 2, backgroundColor: '#FFFFFF' },
});
