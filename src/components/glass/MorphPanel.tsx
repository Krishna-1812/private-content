import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Anchor } from './anchor';
import { LiquidGlass, GLASS_SHADOW } from './LiquidGlass';
import type { GlassVariant } from './presets';
import { colors } from '@/theme';

/** Underdamped, so the glass overshoots a touch and settles like a drop. */
const MORPH_IN = { damping: 17, stiffness: 170, mass: 0.9 } as const;
const MORPH_OUT = { duration: 230 } as const;

export interface MorphPanelProps {
  /** Shown (true) or morphing back into its anchor (false). */
  open: boolean;
  /** Called once the panel has morphed back closed. */
  onClosed?: () => void;
  /** The element it grows out of. Without one it swells from its own centre. */
  anchor: Anchor | null;
  /** 0 closed → 1 open; drive a backdrop from it. */
  progress: SharedValue<number>;
  radius: number;
  variant?: GlassVariant;
  tint?: string;
  /** Final size and padding of the panel. */
  style?: StyleProp<ViewStyle>;
  /** How far the panel has been pulled down (see useSheetDrag). */
  drag?: SharedValue<number>;
  children: ReactNode;
}

/**
 * A glass panel that grows out of the button that opened it and shrinks back
 * into it when dismissed — liquid_glass_widgets' liquid morph (`morphFrom:`)
 * for dialogs and sheets. The glass is laid out once at its final size; only
 * a rounded clip around it animates, so the morph stays on the UI thread.
 */
export function MorphPanel({
  open,
  onClosed,
  anchor,
  progress,
  radius,
  variant = 'regular',
  tint,
  style,
  drag,
  children,
}: MorphPanelProps) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  // Latest close callback, without restarting the morph when it changes.
  const closedRef = useRef(onClosed);
  useEffect(() => {
    closedRef.current = onClosed;
  });
  const reduceMotion = useReducedMotion();
  const [measured, setMeasured] = useState(false);
  const fw = useSharedValue(0);
  const fh = useSharedValue(0);
  // Anchor frame relative to the panel's final frame.
  const ax = useSharedValue(0);
  const ay = useSharedValue(0);
  const aw = useSharedValue(0);
  const ah = useSharedValue(0);
  const ar = useSharedValue(radius);

  const measure = () => {
    ref.current?.measureInWindow((x, y, width, height) => {
      if (width <= 0) return;
      fw.set(width);
      fh.set(height);
      const a = anchor ?? {
        x: x + width * 0.3,
        y: y + height * 0.3,
        width: width * 0.4,
        height: height * 0.4,
        radius,
      };
      ax.set(a.x - x);
      ay.set(a.y - y);
      aw.set(a.width);
      ah.set(a.height);
      ar.set(Math.min(a.radius, a.height / 2));
      setMeasured(true);
    });
  };

  useEffect(() => {
    if (!measured) return;
    if (open) {
      progress.set(reduceMotion ? withTiming(1, { duration: 160 }) : withSpring(1, MORPH_IN));
    } else {
      const finish = () => closedRef.current?.();
      progress.set(
        withTiming(0, MORPH_OUT, (done) => {
          if (done) scheduleOnRN(finish);
        }),
      );
    }
  }, [open, measured, progress, reduceMotion]);

  const clip = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, progress.value));
    return {
      left: ax.value * (1 - p),
      top: ay.value * (1 - p),
      width: aw.value + (fw.value - aw.value) * p,
      height: ah.value + (fh.value - ah.value) * p,
      borderRadius: ar.value + (radius - ar.value) * p,
      opacity: interpolate(progress.value, [0, 0.08], [0, 1], 'clamp'),
    };
  });
  // The glass stays put at its final frame while the clip moves over it.
  const glass = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, progress.value));
    return { left: -ax.value * (1 - p), top: -ay.value * (1 - p), width: fw.value, height: fh.value };
  });
  // Overshoot past 1 becomes a gentle swell of the whole panel.
  const swell = useAnimatedStyle(() => {
    const over = Math.max(0, progress.value - 1);
    return {
      transform: [
        { translateY: drag ? drag.get() : 0 },
        { scaleX: 1 + over * 0.5 },
        { scaleY: 1 + over * 0.35 },
      ],
    };
  });
  const content = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.45, 0.9], [0, 1], 'clamp'),
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.94, 1], 'clamp') }],
  }));

  return (
    <Animated.View ref={ref} onLayout={measure} style={[style, swell, !measured && styles.hidden]}>
      <Animated.View pointerEvents="none" style={[styles.abs, styles.shadow, clip]} />
      <Animated.View pointerEvents="none" style={[styles.abs, styles.clip, clip]}>
        <Animated.View style={[styles.abs, glass]}>
          <LiquidGlass
            radius={radius}
            variant={variant}
            tint={tint}
            shadow={false}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </Animated.View>
      <Animated.View style={content}>{children}</Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hidden: { opacity: 0 },
  abs: { position: 'absolute' },
  clip: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.glassBorder },
  shadow: { boxShadow: GLASS_SHADOW },
});
