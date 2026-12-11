import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { PressableScale } from '@/components/ui';
import { haptics } from '@/lib/haptics';
import { springs } from '@/theme/motion';

import { CARD_ASPECT } from './PaymentCardArt';

export interface FlipCardProps {
  width: number;
  flipped: boolean;
  front: ReactNode;
  back: ReactNode;
  /** Tap: usually flips the card. */
  onTap?: () => void;
  /** Press-and-hold: reveal while held. */
  onHoldChange?: (holding: boolean) => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

/**
 * A card that turns over in 3D. Tap to flip, press and hold to reveal.
 * Faces also cross-fade at the halfway point, so it looks right even where
 * backface culling is unreliable (Android, web).
 */
export function FlipCard({
  width,
  flipped,
  front,
  back,
  onTap,
  onHoldChange,
  accessibilityLabel,
  accessibilityHint,
}: FlipCardProps) {
  const reduceMotion = useReducedMotion();
  const rotation = useSharedValue(flipped ? 180 : 0);
  const holding = useRef(false);

  useEffect(() => {
    const target = flipped ? 180 : 0;
    rotation.set(reduceMotion ? withTiming(target, { duration: 0 }) : withSpring(target, springs.heavy));
  }, [flipped, reduceMotion, rotation]);

  const frontStyle = useAnimatedStyle(() => {
    const r = rotation.get();
    return {
      opacity: r < 90 ? 1 : 0,
      transform: [{ perspective: 1400 }, { rotateY: `${r}deg` }],
    };
  });
  const backStyle = useAnimatedStyle(() => {
    const r = rotation.get();
    return {
      opacity: r >= 90 ? 1 : 0,
      transform: [{ perspective: 1400 }, { rotateY: `${r - 180}deg` }],
    };
  });
  const lift = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(Math.sin((rotation.get() / 180) * Math.PI), [0, 1], [0, -10]) }],
  }));

  const height = width / CARD_ASPECT;

  return (
    <PressableScale
      scaleTo={0.97}
      haptic="none"
      delayLongPress={260}
      onPress={() => {
        haptics.tap();
        onTap?.();
      }}
      onLongPress={() => {
        holding.current = true;
        haptics.reveal();
        onHoldChange?.(true);
      }}
      onPressOut={() => {
        if (holding.current) {
          holding.current = false;
          onHoldChange?.(false);
        }
      }}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      style={{ width, height }}
    >
      <Animated.View style={[StyleSheet.absoluteFill, lift]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.face, frontStyle]}>{front}</Animated.View>
        <Animated.View
          style={[StyleSheet.absoluteFill, styles.face, backStyle]}
          pointerEvents={flipped ? 'auto' : 'none'}
        >
          {back}
        </Animated.View>
      </Animated.View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  face: { backfaceVisibility: 'hidden' },
});
