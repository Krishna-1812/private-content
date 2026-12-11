import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { create } from 'zustand';

import { haptics } from '@/lib/haptics';
import { palette } from '@/theme';

interface CelebrationState {
  id: number;
  /** Where the burst comes from, as a fraction of the screen. */
  origin: { x: number; y: number };
  fire(origin?: { x: number; y: number }): void;
}

export const useCelebration = create<CelebrationState>((set) => ({
  id: 0,
  origin: { x: 0.5, y: 0.4 },
  fire(origin = { x: 0.5, y: 0.4 }) {
    set((s) => ({ id: s.id + 1, origin }));
  },
}));

/**
 * A small burst of solid sparkles in the section tints, for real moments:
 * the vault sealed, a backup saved, the Recovery Kit checked. Comes with a
 * success haptic. Nothing at all under Reduce Motion (the haptic still plays).
 */
export const celebrate = (origin?: { x: number; y: number }) => {
  haptics.celebrate();
  useCelebration.getState().fire(origin);
};

const COLORS = [
  palette.sage,
  palette.ochre,
  palette.plum,
  palette.slate,
  palette.teal,
  palette.clay,
  '#CDB98F',
];
const COUNT = 26;

/** Seeded so a burst looks the same from render to render. */
const rand = (seed: number) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};

function Particle({ i, burst, x, y }: { i: number; burst: number; x: number; y: number }) {
  const t = useSharedValue(0);
  const p = useMemo(() => {
    const r = (k: number) => rand(burst * 97 + i * 13 + k);
    const angle = r(1) * Math.PI * 2;
    const speed = 110 + r(2) * 170;
    return {
      dx: Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed - 80,
      size: 6 + r(3) * 8,
      spin: (r(4) - 0.5) * 720,
      color: COLORS[Math.floor(r(5) * COLORS.length)],
      shape: r(6) < 0.4 ? 'dot' : r(6) < 0.75 ? 'bar' : 'diamond',
      delay: r(7) * 90,
    };
  }, [burst, i]);

  useEffect(() => {
    t.set(0);
    t.set(withDelay(p.delay, withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) })));
  }, [burst, p.delay, t]);

  const style = useAnimatedStyle(() => {
    const v = t.value;
    return {
      opacity: v < 0.75 ? 1 : 1 - (v - 0.75) / 0.25,
      transform: [
        { translateX: p.dx * v },
        // Out, then gravity pulls it down.
        { translateY: p.dy * v + 260 * v * v },
        { rotate: `${p.spin * v}deg` },
        { scale: v < 0.15 ? v / 0.15 : 1 },
      ],
    };
  });

  const shape =
    p.shape === 'dot'
      ? { width: p.size, height: p.size, borderRadius: p.size / 2 }
      : p.shape === 'bar'
        ? { width: p.size * 0.5, height: p.size * 1.6, borderRadius: 2 }
        : { width: p.size, height: p.size, borderRadius: 2, transform: [{ rotate: '45deg' }] };

  return (
    <Animated.View style={[styles.particle, { left: x, top: y }, style]}>
      <View style={[shape, { backgroundColor: p.color }]} />
    </Animated.View>
  );
}

export function CelebrationHost() {
  const { id, origin } = useCelebration();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  // The burst unmounts once it has fallen, so nothing lingers off-screen.
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (!id) return;
    const timer = setTimeout(() => setDone(id), 1500);
    return () => clearTimeout(timer);
  }, [id]);
  if (!id || done === id || reduceMotion) return null;
  const x = width * origin.x;
  const y = height * origin.y;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      {Array.from({ length: COUNT }, (_, i) => (
        <Particle key={`${id}-${i}`} i={i} burst={id} x={x} y={y} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  particle: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
