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

import { GlassRim, LiquidGlass } from '@/components/glass';
import { Text } from '@/components/ui';
import { radii, spacing } from '@/theme';
import { useCloud } from '@/features/cloud/sync';

const GRAIN = require('../../../assets/textures/grain.png') as number;
const FOREST = '#1E3A2F';

/**
 * The home hero: a slab of deep forest liquid glass showing the vault is
 * sealed. The pearl light behind glows through it, and its highlights move
 * as you tilt the phone.
 */
export function VaultStatusHero() {
  const { t } = useTranslation();
  const cloudOn = useCloud((st) => !!st.config);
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
    <LiquidGlass
      variant="tinted"
      tint={FOREST}
      radius={radii.xxl}
      sheen={1}
      shadow="0px 18px 36px rgba(30,40,32,0.26)"
      style={styles.card}
    >
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
        <Image source={GRAIN} resizeMode="repeat" style={[StyleSheet.absoluteFill, styles.grain]} />
      </View>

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
            {t(cloudOn ? 'home.statusBodyCloud' : 'home.statusBody')}
          </Text>
        </View>
        <View style={styles.shieldWrap}>
          <Animated.View style={[styles.shieldRing, ringStyle]} />
          <View style={styles.shield}>
            <GlassRim variant="clear" radius={36} sheen={0.6} />
            <ShieldCheck size={34} color="#E9E1CF" strokeWidth={2} />
          </View>
        </View>
      </View>
    </LiquidGlass>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.xxl },
  clip: { borderRadius: radii.xxl, overflow: 'hidden' },
  grain: { width: '100%', height: '100%', opacity: 0.5 },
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
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
});
