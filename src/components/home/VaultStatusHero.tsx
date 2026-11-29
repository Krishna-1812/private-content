import { LockKeyhole, ShieldCheck } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, View } from 'react-native';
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

const GRAIN = require('../../../assets/textures/grain.png') as number;

/** The home hero: a deep forest card, like fine card stock, showing the vault is sealed. */
export function VaultStatusHero() {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    pulse.set(withRepeat(withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }), -1, false));
  }, [pulse, reduceMotion]);

  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.6 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 0.6 }],
  }));

  return (
    <View style={styles.card}>
      <Image source={GRAIN} resizeMode="repeat" style={[StyleSheet.absoluteFill, styles.grain]} />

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
            <ShieldCheck size={34} color="#E9E1CF" strokeWidth={2} />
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
    backgroundColor: '#1E3A2F',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    boxShadow: '0px 18px 36px rgba(30,40,32,0.28)',
  },
  grain: { width: '100%', height: '100%' },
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
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    marginBottom: spacing.md,
  },
  chipText: { color: '#FFFFFF', fontFamily: 'Geist_600SemiBold', fontSize: 11.5 },
  title: { marginBottom: spacing.xs },
  body: { color: 'rgba(255,255,255,0.94)' },
  shieldWrap: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center' },
  shieldRing: {
    position: 'absolute',
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: 'rgba(233,225,207,0.6)',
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
