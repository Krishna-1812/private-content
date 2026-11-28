import { LinearGradient } from 'expo-linear-gradient';
import { LockKeyhole, ShieldCheck } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/ui';
import { radii, spacing } from '@/theme';

/** The home hero: a luminous sky→mint card showing the vault is sealed. */
export function VaultStatusHero() {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);
  const shimmer = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    pulse.set(withRepeat(withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }), -1, false));
    shimmer.set(withRepeat(withTiming(1, { duration: 5200, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [pulse, shimmer, reduceMotion]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.6 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 0.6 }],
  }));
  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -40 + shimmer.value * 80 }, { rotate: '18deg' }],
    opacity: 0.25 + shimmer.value * 0.2,
  }));

  return (
    <View style={styles.card}>
      <LinearGradient
        colors={['#2F95EA', '#1FA9CB', '#14B08C']}
        locations={[0, 0.55, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: radii.xxl }]}
      />
      {/* Decorative light orbs */}
      <View style={[styles.orb, { width: 190, height: 190, top: -70, right: -50 }]} />
      <View style={[styles.orb, { width: 120, height: 120, bottom: -50, left: -30, opacity: 0.35 }]} />
      <Animated.View style={[styles.shimmer, shimmerStyle]} />

      <View style={styles.row}>
        <View style={styles.text}>
          <View style={styles.chip}>
            <LockKeyhole size={12} color="#FFFFFF" strokeWidth={2.6} />
            <Text variant="caption" style={styles.chipText}>
              {t('home.statusChip')}
            </Text>
          </View>
          <Text variant="title" tone="inverse" style={styles.title}>
            {t('home.statusTitle')}
          </Text>
          <Text variant="callout" style={styles.body}>
            {t('home.statusBody')}
          </Text>
        </View>
        <View style={styles.shieldWrap}>
          <Animated.View style={[styles.shieldRing, ringStyle]} />
          <View style={styles.shield}>
            <ShieldCheck size={34} color="#FFFFFF" strokeWidth={2} />
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.xxl,
    padding: spacing.xxl,
    overflow: 'hidden',
    boxShadow: '0px 22px 44px rgba(59, 168, 245, 0.32)',
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  shimmer: {
    position: 'absolute',
    top: -60,
    bottom: -60,
    left: '45%',
    width: 60,
    backgroundColor: 'rgba(255,255,255,0.35)',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  text: { flex: 1 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.24)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    marginBottom: spacing.md,
  },
  chipText: { color: '#FFFFFF', fontFamily: 'PlusJakartaSans_700Bold', fontSize: 11.5 },
  title: { marginBottom: spacing.xs },
  body: { color: 'rgba(255,255,255,0.94)' },
  shieldWrap: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center' },
  shieldRing: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  shield: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.55)',
  },
});
