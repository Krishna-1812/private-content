import { router } from 'expo-router';
import { CloudOff, LockKeyhole, ScanFace, type LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand/BrandLogo';
import { InstallHint } from '@/components/web/InstallHint';
import { cloudAvailable } from '@/features/cloud/api';
import { AuroraBackground, Button, FadeIn, GradientIcon, Text } from '@/components/ui';
import { CATEGORY_LIST } from '@/features/vault/categories';
import { useOnboarding } from '@/features/security/onboarding';
import { layout, spacing, type GradientName } from '@/theme';

const PROMISES: { icon: LucideIcon; gradient: GradientName; n: 1 | 2 | 3 }[] = [
  { icon: LockKeyhole, gradient: 'sky', n: 1 },
  { icon: ScanFace, gradient: 'ids', n: 2 },
  { icon: CloudOff, gradient: 'bank', n: 3 },
];

/** The My Wallet mark with category icons slowly orbiting around it. */
function Orbit() {
  const reduceMotion = useReducedMotion();
  const spin = useSharedValue(0);
  const float = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    spin.set(withRepeat(withTiming(1, { duration: 40000, easing: Easing.linear }), -1, false));
    float.set(withRepeat(withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [spin, float, reduceMotion]);

  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.get() * 360}deg` }] }));
  const counter = useAnimatedStyle(() => ({ transform: [{ rotate: `${-spin.get() * 360}deg` }] }));
  const bob = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * float.get() }] }));

  const R = 104;
  const items = CATEGORY_LIST.slice(0, 6);
  return (
    <View style={styles.orbit}>
      <View style={[styles.ringLine, { width: R * 2, height: R * 2, borderRadius: R }]} />
      <View style={[styles.ringLine, { width: R * 1.3, height: R * 1.3, borderRadius: R, opacity: 0.6 }]} />
      <Animated.View style={[styles.ring, { width: R * 2, height: R * 2 }, ring]}>
        {items.map((c, i) => {
          const a = (i / items.length) * Math.PI * 2;
          return (
            <Animated.View
              key={c.id}
              style={[
                styles.planet,
                { left: R + Math.cos(a) * R - 20, top: R + Math.sin(a) * R - 20 },
                counter,
              ]}
            >
              <GradientIcon icon={c.icon} gradient={c.gradient} size={40} radius={13} />
            </Animated.View>
          );
        })}
      </Animated.View>
      <Animated.View style={bob}>
        <View style={styles.markGlow}>
          <BrandMark size={92} />
        </View>
      </Animated.View>
    </View>
  );
}

export default function Welcome() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reset = useOnboarding((s) => s.reset);

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <View
        style={[
          styles.content,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.lg },
        ]}
      >
        <FadeIn index={0} style={styles.hero}>
          <Orbit />
          <Text variant="hero" align="center" style={styles.title}>
            {t('onboarding.welcomeTitle')}
          </Text>
          <Text variant="headline" tone="secondary" align="center" style={styles.tagline}>
            {t('onboarding.welcomeTagline')}
          </Text>
        </FadeIn>

        <View style={styles.promises}>
          {PROMISES.map((p, i) => (
            <FadeIn key={p.n} index={i + 2} style={styles.promise}>
              <GradientIcon icon={p.icon} gradient={p.gradient} size={42} glow={false} />
              <View style={styles.flex}>
                <Text variant="bodyStrong">{t(`onboarding.promise${p.n}Title`)}</Text>
                <Text variant="caption" tone="muted">
                  {Platform.OS === 'web' && p.n !== 3
                    ? t(`onboarding.promise${p.n}BodyWeb` as 'onboarding.promise1BodyWeb')
                    : t(`onboarding.promise${p.n}Body`)}
                </Text>
              </View>
            </FadeIn>
          ))}
        </View>

        <FadeIn index={6}>
          <InstallHint />
          <Button
            label={t('onboarding.start')}
            fullWidth
            onPress={() => {
              reset();
              router.push('/create-pin');
            }}
          />
          <Button
            label={t('backup.fromWelcome')}
            variant="ghost"
            fullWidth
            onPress={() => router.push('/restore')}
          />
          {cloudAvailable() ? (
            <Button
              label={t('cloud.restoreButton')}
              variant="ghost"
              fullWidth
              onPress={() => router.push('/restore-cloud')}
            />
          ) : null}
          {Platform.OS === 'web' ? (
            <Text variant="caption" tone="muted" align="center" style={styles.webNotice}>
              {t('onboarding.webNotice')}
            </Text>
          ) : null}
        </FadeIn>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  webNotice: { marginTop: spacing.sm, paddingHorizontal: spacing.md },
  flex: { flex: 1 },
  content: {
    flex: 1,
    paddingHorizontal: spacing.gutter,
    justifyContent: 'space-between',
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  hero: { alignItems: 'center' },
  orbit: { width: 260, height: 250, alignItems: 'center', justifyContent: 'center' },
  ringLine: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(63,102,86,0.18)' },
  ring: { position: 'absolute' },
  planet: { position: 'absolute' },
  markGlow: { borderRadius: 30, boxShadow: '0px 18px 40px rgba(26,25,22,0.35)' },
  title: { marginTop: spacing.sm },
  tagline: { marginTop: spacing.xs, fontFamily: 'Geist_500Medium' },
  promises: { gap: spacing.lg, paddingHorizontal: spacing.xs },
  promise: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
});
