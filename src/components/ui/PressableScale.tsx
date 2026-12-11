import { useRef, type ComponentRef } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { setPressAnchor } from '@/components/glass/anchor';
import { haptics, type HapticName } from '@/lib/haptics';
import { springs } from '@/theme/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Browsers only allow haptics during the tap (click), not when the finger lands. */
const WEB_TAP_HAPTIC = Platform.OS === 'web';

/** The wobble after release — an underdamped spring, like a drop settling. */
const JELLY = { damping: 6, stiffness: 280, mass: 0.55 } as const;

export interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  /** Scale while pressed: below 1 sinks in, above 1 swells like iOS glass controls. */
  scaleTo?: number;
  /** Haptic feedback on press-in (on the web, on the tap itself). */
  haptic?: HapticName | 'none';
  /** Liquid squash-and-stretch while pressed and dragged (0 turns it off). */
  jelly?: number;
}

/**
 * The base of every tappable surface in My Wallet. It behaves like liquid
 * (after liquid_glass_widgets' `LiquidStretch`): it sinks or swells under the
 * finger, follows a drag a little and stretches towards it, then wobbles back
 * into shape on release. It also records where it was tapped so overlays can
 * morph out of it.
 */
export function PressableScale({
  style,
  scaleTo = 0.96,
  haptic = 'tap',
  jelly = 1,
  onPress,
  onPressIn,
  onPressOut,
  onLayout,
  onTouchStart,
  onTouchMove,
  disabled,
  children,
  onLongPress,
  ...rest
}: PressableScaleProps) {
  const ref = useRef<ComponentRef<typeof Pressable>>(null);
  const reduceMotion = useReducedMotion();
  const liquid = reduceMotion ? 0 : jelly;
  const scale = useSharedValue(1);
  const wobble = useSharedValue(0);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const pressed = useRef(false);
  const origin = useRef({ x: 0, y: 0 });
  const boxW = useSharedValue(100);
  const boxH = useSharedValue(100);

  const animatedStyle = useAnimatedStyle(() => {
    const ax = Math.abs(dx.value);
    const ay = Math.abs(dy.value);
    // Rubber-band the drag, then stretch along it and thin across it.
    const stretchX = Math.min(0.1, ax / (boxW.value * 3.2)) * liquid;
    const stretchY = Math.min(0.1, ay / (boxH.value * 3.2)) * liquid;
    const w = wobble.value * 0.045 * liquid;
    return {
      transform: [
        { translateX: (dx.value / (1 + ax / 90)) * 0.16 * liquid },
        { translateY: (dy.value / (1 + ay / 90)) * 0.16 * liquid },
        { scaleX: scale.value * (1 + w + stretchX - stretchY * 0.5) },
        { scaleY: scale.value * (1 - w + stretchY - stretchX * 0.5) },
      ],
    };
  });

  const release = () => {
    pressed.current = false;
    scale.set(withSpring(1, springs.press));
    dx.set(withSpring(0, JELLY));
    dy.set(withSpring(0, JELLY));
    if (liquid > 0) wobble.set(withSequence(withTiming(1, { duration: 80 }), withSpring(0, JELLY)));
  };

  return (
    <AnimatedPressable
      ref={ref}
      accessibilityRole="button"
      disabled={disabled}
      onLayout={(e) => {
        boxW.set(e.nativeEvent.layout.width || 1);
        boxH.set(e.nativeEvent.layout.height || 1);
        onLayout?.(e);
      }}
      onTouchStart={(e: GestureResponderEvent) => {
        origin.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
        onTouchStart?.(e);
      }}
      onTouchMove={(e: GestureResponderEvent) => {
        if (pressed.current && liquid > 0) {
          dx.set(e.nativeEvent.pageX - origin.current.x);
          dy.set(e.nativeEvent.pageY - origin.current.y);
        }
        onTouchMove?.(e);
      }}
      onPressIn={(e) => {
        pressed.current = true;
        scale.set(withSpring(scaleTo, springs.press));
        // On the web, a phone only allows haptics from the tap itself (see onPress).
        if (haptic !== 'none' && !WEB_TAP_HAPTIC) haptics.play(haptic);
        const radius = Number(StyleSheet.flatten(style)?.borderRadius ?? 20) || 20;
        ref.current?.measureInWindow?.((x, y, width, height) => {
          if (width > 0) setPressAnchor({ x, y, width, height, radius });
        });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        release();
        onPressOut?.(e);
      }}
      onPress={
        onPress
          ? (e) => {
              if (haptic !== 'none' && WEB_TAP_HAPTIC) haptics.play(haptic);
              onPress(e);
            }
          : undefined
      }
      onLongPress={
        onLongPress
          ? (e) => {
              // A firmer press as the hold lands, like iOS context menus.
              if (haptic !== 'none') haptics.longPress();
              onLongPress(e);
            }
          : undefined
      }
      style={[style, animatedStyle, disabled ? { opacity: 0.5 } : null]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
