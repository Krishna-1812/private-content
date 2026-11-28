import { LinearGradient } from 'expo-linear-gradient';
import type { LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { gradients } from '@/theme';

const SIZE = 150;

/** A gradient tile with the biometric glyph and a softly sweeping scan line. */
export function BiometricHero({ icon: Icon }: { icon: LucideIcon }) {
  const reduceMotion = useReducedMotion();
  const scan = useSharedValue(0);
  const halo = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    scan.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) }), -1, true));
    halo.set(withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }), -1, false));
  }, [scan, halo, reduceMotion]);

  const lineStyle = useAnimatedStyle(() => ({ transform: [{ translateY: 22 + scan.get() * (SIZE - 44) }] }));
  const haloStyle = useAnimatedStyle(() => ({
    opacity: 0.5 * (1 - halo.get()),
    transform: [{ scale: 1 + halo.get() * 0.45 }],
  }));

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.halo, haloStyle]} />
      <View style={styles.tile}>
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: 46 }]}
        />
        <LinearGradient
          colors={['rgba(255,255,255,0.4)', 'rgba(255,255,255,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 0.6 }}
          style={[StyleSheet.absoluteFill, { borderRadius: 46 }]}
        />
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <Icon size={78} color="#FFFFFF" strokeWidth={1.6} />
        </View>
        <Animated.View style={[styles.line, lineStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: SIZE + 60, height: SIZE + 60, alignItems: 'center', justifyContent: 'center' },
  halo: {
    position: 'absolute',
    width: SIZE + 20,
    height: SIZE + 20,
    borderRadius: 56,
    borderWidth: 2,
    borderColor: 'rgba(45,147,232,0.45)',
  },
  tile: {
    width: SIZE,
    height: SIZE,
    borderRadius: 46,
    overflow: 'hidden',
    boxShadow: '0px 22px 44px rgba(45,147,232,0.35)',
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  line: {
    position: 'absolute',
    left: 18,
    right: 18,
    height: 3,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.85)',
    boxShadow: '0px 0px 12px rgba(255,255,255,0.9)',
  },
});
