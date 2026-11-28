import { LinearGradient } from 'expo-linear-gradient';
import { Lock, Mountain, Sun } from 'lucide-react-native';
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

import { ALBUM_THEMES } from '@/features/photos/model';
import { shadows } from '@/theme';

const FRAMES = [
  { colors: ALBUM_THEMES.peach, rotate: -12, x: -74, y: 18 },
  { colors: ALBUM_THEMES.mint, rotate: 10, x: 74, y: 22 },
  { colors: ALBUM_THEMES.lilac, rotate: -2, x: 0, y: 0 },
] as const;

/** Empty-state art: softly floating photo frames with a lock badge. */
export function VaultFrames({ size = 150 }: { size?: number }) {
  const reduceMotion = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    t.set(withRepeat(withTiming(1, { duration: 3600, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [t, reduceMotion]);

  const left = useAnimatedStyle(() => ({
    transform: [{ translateY: -t.value * 7 }, { rotate: `${-12 - t.value * 2}deg` }],
  }));
  const right = useAnimatedStyle(() => ({
    transform: [{ translateY: -t.value * 5 }, { rotate: `${10 + t.value * 2}deg` }],
  }));
  const mid = useAnimatedStyle(() => ({ transform: [{ translateY: t.value * 5 }, { rotate: '-2deg' }] }));
  const anim = [left, right, mid];

  const w = size;
  const h = size * 1.18;
  return (
    <View style={[styles.wrap, { height: h + 50 }]}>
      {FRAMES.map((f, i) => (
        <Animated.View
          key={i}
          style={[
            { position: 'absolute', marginLeft: f.x * (size / 150), top: 10 + f.y, width: w, height: h },
            anim[i],
          ]}
        >
          <View style={[styles.polaroid, { width: w, height: h, padding: w * 0.07 }]}>
            <View style={styles.photo}>
              <LinearGradient
                colors={f.colors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <View style={[styles.sun, { top: w * 0.12, right: w * 0.14 }]}>
                <Sun size={w * 0.14} color="rgba(255,255,255,0.9)" strokeWidth={2} />
              </View>
              <View style={styles.mountain}>
                <Mountain size={w * 0.5} color="rgba(255,255,255,0.75)" strokeWidth={1.6} />
              </View>
            </View>
          </View>
        </Animated.View>
      ))}
      <View style={[styles.lock, { top: h - 8 }]}>
        <LinearGradient
          colors={['#2D93E8', '#13AE8C']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View>
          <Lock size={22} color="#FFFFFF" strokeWidth={2.4} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'flex-start', alignSelf: 'stretch' },
  polaroid: {
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    boxShadow: shadows.md,
    paddingBottom: 26,
  },
  photo: { flex: 1, borderRadius: 12, overflow: 'hidden' },
  sun: { position: 'absolute' },
  mountain: { position: 'absolute', bottom: -6, left: 0, right: 0, alignItems: 'center' },
  lock: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    boxShadow: shadows.glow,
  },
});
