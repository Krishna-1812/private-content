import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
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

import { palette } from '@/theme';

interface BlobSpec {
  id: string;
  color: string;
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
    id: 'sky',
    color: '#8FCBFF',
    opacity: 0.55,
    size: 1.25,
    x: -0.35,
    y: -0.18,
    dx: 40,
    dy: 30,
    duration: 16000,
  },
  {
    id: 'mint',
    color: '#8CEBCF',
    opacity: 0.55,
    size: 1.1,
    x: 0.45,
    y: 0.02,
    dx: -36,
    dy: 44,
    duration: 19000,
  },
  {
    id: 'aqua',
    color: '#A6E6F4',
    opacity: 0.5,
    size: 1.2,
    x: -0.25,
    y: 0.55,
    dx: 46,
    dy: -30,
    duration: 22000,
  },
  {
    id: 'lilac',
    color: '#CFC8FF',
    opacity: 0.32,
    size: 1.0,
    x: 0.5,
    y: 0.72,
    dx: -30,
    dy: -40,
    duration: 25000,
  },
];

function Blob({
  spec,
  width,
  height,
  animate,
}: {
  spec: BlobSpec;
  width: number;
  height: number;
  animate: boolean;
}) {
  const t = useSharedValue(0);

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
          <RadialGradient id={`blob-${spec.id}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor={spec.color} stopOpacity={spec.opacity} />
            <Stop offset="55%" stopColor={spec.color} stopOpacity={spec.opacity * 0.45} />
            <Stop offset="100%" stopColor={spec.color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#blob-${spec.id})`} />
      </Svg>
    </Animated.View>
  );
}

/**
 * "Aurora mist": slowly drifting pools of sky, mint and aqua light behind
 * every screen. Respects the system Reduce Motion setting.
 */
export function AuroraBackground() {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <LinearGradient
        colors={['#F8FCFF', palette.canvas, palette.canvasDeep]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      {BLOBS.map((b) => (
        <Blob key={b.id} spec={b} width={width} height={height} animate={!reduceMotion} />
      ))}
      {/* Soft white veil keeps text crisp over the colour. */}
      <View style={[StyleSheet.absoluteFill, styles.veil]} />
    </View>
  );
}

const styles = StyleSheet.create({
  blob: { position: 'absolute' },
  veil: { backgroundColor: 'rgba(255,255,255,0.18)' },
});
