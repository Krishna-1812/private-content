import { BlurTargetView } from 'expo-blur';
import { useEffect, useId, useRef, type ComponentRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { useRegisterScreenBackdrop } from '@/components/glass/backdrop';
import { isDark, palette, worlds, type World } from '@/theme';

interface BlobSpec {
  id: string;
  /** Which of the world's three pools (3 = the faint sand light). */
  pool: 0 | 1 | 2 | 3;
  opacity: number;
  size: number;
  /** Position as a fraction of screen width / height. */
  x: number;
  y: number;
  /** Drift distance in px and loop duration in ms. */
  dx: number;
  dy: number;
  duration: number;
}

const BLOBS: BlobSpec[] = [
  {
    id: 'sage',
    pool: 0,
    opacity: 0.75,
    size: 1.15,
    x: -0.45,
    y: 0.22,
    dx: 34,
    dy: 26,
    duration: 21000,
  },
  {
    id: 'clay',
    pool: 1,
    opacity: 0.7,
    size: 1.05,
    x: 0.42,
    y: 0.5,
    dx: -30,
    dy: 36,
    duration: 24000,
  },
  {
    id: 'slate',
    pool: 2,
    opacity: 0.7,
    size: 1.0,
    x: 0.0,
    y: 0.82,
    dx: 36,
    dy: -28,
    duration: 27000,
  },
  {
    id: 'sand',
    pool: 3,
    opacity: 0.6,
    size: 0.9,
    x: 0.35,
    y: -0.22,
    dx: -24,
    dy: 30,
    duration: 30000,
  },
];

const SAND = isDark ? '#2A2620' : '#EADFCB';

function Blob({
  spec,
  color,
  width,
  height,
  animate,
}: {
  spec: BlobSpec;
  color: string;
  width: number;
  height: number;
  animate: boolean;
}) {
  const t = useSharedValue(0);
  // Unique per instance: two screens with the same world are both mounted
  // during a push, and a shared SVG id can resolve to the hidden one on web.
  const gid = `blob-${spec.id}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;

  useEffect(() => {
    if (!animate) return;
    t.set(withRepeat(withTiming(1, { duration: spec.duration, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [animate, spec.duration, t]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: t.value * spec.dx },
      { translateY: t.value * spec.dy },
      { scale: 1 + t.value * 0.08 },
    ],
  }));

  const size = width * spec.size;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.blob, { width: size, height: size, left: width * spec.x, top: height * spec.y }, style]}
    >
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={gid} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={color} stopOpacity={spec.opacity} />
            <Stop offset="55%" stopColor={color} stopOpacity={spec.opacity * 0.45} />
            <Stop offset="100%" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${gid})`} />
      </Svg>
    </Animated.View>
  );
}

/**
 * "Pearl Glass" backdrop: warm pearl paper with a few soft pools of muted
 * sage, clay and slate light drifting very slowly behind every screen, for
 * the frosted glass to catch. Respects the system Reduce Motion setting.
 *
 * It is also the screen's blur target on Android: glass on the screen blurs
 * this light for real (see `components/glass/backdrop.tsx`).
 *
 * `world` tints the light for a section: Passwords glows teal, Notes ochre.
 */
export function AuroraBackground({ world = 'home' }: { world?: World }) {
  const pools = worlds[world];
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const target = useRef<ComponentRef<typeof View>>(null);
  useRegisterScreenBackdrop(target);

  return (
    <BlurTargetView
      ref={target}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}
    >
      <View style={[StyleSheet.absoluteFill, { backgroundColor: palette.canvas }]} />
      {BLOBS.map((b) => (
        <Blob
          key={b.id}
          spec={b}
          color={b.pool === 3 ? SAND : pools[b.pool]}
          width={width}
          height={height}
          animate={!reduceMotion}
        />
      ))}
      {/* Soft white veil keeps text crisp over the colour. */}
      <View style={[StyleSheet.absoluteFill, styles.veil]} />
    </BlurTargetView>
  );
}

const styles = StyleSheet.create({
  blob: { position: 'absolute' },
  veil: { backgroundColor: isDark ? 'rgba(19,18,16,0.08)' : 'rgba(251,250,247,0.06)' },
});
