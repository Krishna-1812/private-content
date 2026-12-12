import type { LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { GlassRim, LiquidGlass } from '@/components/glass';
import { haptics } from '@/lib/haptics';
import { colors, fonts, isDark } from '@/theme';
import { springs } from '@/theme/motion';

import { Text } from './Text';

export interface Segment<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

const H = 46;
const PAD = 4;
const SETTLE = { damping: 15, stiffness: 200, mass: 0.7 } as const;

function SegmentLabel({
  index,
  width,
  lensX,
  lift,
  selected,
  segment,
}: {
  index: number;
  width: number;
  lensX: SharedValue<number>;
  lift: SharedValue<number>;
  selected: boolean;
  segment: Segment<string>;
}) {
  const style = useAnimatedStyle(() => {
    const near = Math.max(0, 1 - Math.abs(index * width - lensX.value) / width);
    return { transform: [{ scale: 1 + 0.1 * lift.value * near }] };
  });
  const Icon = segment.icon;
  const tone = selected ? colors.text : colors.textSecondary;
  return (
    <Animated.View style={[styles.labelRow, style]}>
      {Icon ? <Icon size={16} color={tone} strokeWidth={selected ? 2.4 : 2} /> : null}
      <Text variant="label" numberOfLines={1} style={[styles.label, { color: tone }]}>
        {segment.label}
      </Text>
    </Animated.View>
  );
}

/**
 * A glass segmented control. The selection is a lens that lifts and turns
 * clear while touched, follows a drag across the segments and settles on
 * release (liquid_glass_widgets' `GlassSegmentedControl`).
 */
export function SegmentedControl<T extends string>({
  segments,
  value,
  onChange,
  style,
  accessibilityLabel,
}: {
  segments: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const [width, setWidth] = useState(0);
  const segW = segments.length ? (width - PAD * 2) / segments.length : 0;
  const index = Math.max(
    0,
    segments.findIndex((s) => s.value === value),
  );
  const lensX = useSharedValue(0);
  const lift = useSharedValue(0);
  const dragging = useSharedValue(false);
  const hover = useSharedValue(-1);

  useEffect(() => {
    if (segW > 0 && !dragging.value) lensX.set(withSpring(index * segW, SETTLE));
  }, [index, segW, lensX, dragging]);

  const pick = (i: number) => {
    const s = segments[i];
    if (!s) return;
    if (s.value !== value) onChange(s.value);
    else lensX.set(withSpring(i * segW, SETTLE));
  };
  const tick = () => haptics.detent();

  const pan = usePanGesture({
    activeOffsetX: [-6, 6],
    onActivate: () => {
      'worklet';
      dragging.set(true);
      lift.set(withSpring(1, springs.press));
    },
    onUpdate: (e) => {
      'worklet';
      if (segW <= 0) return;
      const x = Math.max(0, Math.min(segW * (segments.length - 1), e.x - PAD - segW / 2));
      lensX.set(x);
      const i = Math.round(x / segW);
      if (i !== hover.value) {
        hover.set(i);
        scheduleOnRN(tick);
      }
    },
    onDeactivate: () => {
      'worklet';
      if (segW <= 0) return;
      const i = Math.round(lensX.value / segW);
      lensX.set(withSpring(i * segW, SETTLE));
      scheduleOnRN(pick, i);
    },
    onFinalize: () => {
      'worklet';
      dragging.set(false);
      hover.set(-1);
      lift.set(withDelay(80, withSpring(0, SETTLE)));
    },
  });

  const lensStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: lensX.value },
      { scaleX: 1 + 0.06 * lift.value },
      { scaleY: 1 + 0.18 * lift.value },
    ],
  }));
  const lensFill = useAnimatedStyle(() => ({ opacity: 0.95 - 0.8 * lift.value }));

  return (
    <GestureDetector gesture={pan}>
      <LiquidGlass
        radius="pill"
        shadow="0px 6px 16px rgba(40,36,30,0.07)"
        style={[styles.track, style]}
        onLayout={(e) => {
          if (e.nativeEvent.layout.width > 0) setWidth(e.nativeEvent.layout.width);
        }}
        accessibilityRole="radiogroup"
        accessibilityLabel={accessibilityLabel}
      >
        {segW > 0 && (
          <Animated.View pointerEvents="none" style={[styles.lens, { width: segW }, lensStyle]}>
            <Animated.View style={[StyleSheet.absoluteFill, styles.lensFill, lensFill]} />
            <GlassRim variant="clear" radius={(H - PAD * 2) / 2} lift={lift} />
          </Animated.View>
        )}
        <View style={styles.row}>
          {segments.map((s, i) => (
            <Pressable
              key={s.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: i === index }}
              accessibilityLabel={s.label}
              onPressIn={() => {
                haptics.select();
                if (i === index) lift.set(withSpring(1, springs.press));
              }}
              onPressOut={() => {
                if (!dragging.value) lift.set(withDelay(140, withSpring(0, SETTLE)));
              }}
              onPress={() => pick(i)}
              style={styles.segment}
            >
              <SegmentLabel
                index={i}
                width={segW}
                lensX={lensX}
                lift={lift}
                selected={i === index}
                segment={s}
              />
            </Pressable>
          ))}
        </View>
      </LiquidGlass>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  track: { height: H, padding: PAD },
  row: { flex: 1, flexDirection: 'row' },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 6 },
  label: { fontFamily: fonts.semibold, fontSize: 14 },
  lens: {
    position: 'absolute',
    top: PAD,
    left: PAD,
    height: H - PAD * 2,
    borderRadius: (H - PAD * 2) / 2,
    boxShadow: isDark ? '0px 3px 10px rgba(0,0,0,0.4)' : '0px 3px 10px rgba(40,36,30,0.12)',
  },
  lensFill: { borderRadius: (H - PAD * 2) / 2, backgroundColor: isDark ? '#3A3631' : '#FFFFFF' },
});
