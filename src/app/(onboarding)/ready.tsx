import { LinearGradient } from 'expo-linear-gradient';
import { Check } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraBackground, Button, FadeIn, Text } from '@/components/ui';
import { useOnboarding } from '@/features/security/onboarding';
import { getVault, useSession } from '@/features/security/session';
import type { VaultSession } from '@/features/security/vaultService';
import { haptics } from '@/lib/haptics';
import { gradients, spacing } from '@/theme';

function Ripple({ delay }: { delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(
      withDelay(
        delay,
        withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }), -1, false),
      ),
    );
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - t.get()),
    transform: [{ scale: 1 + t.get() * 1.1 }],
  }));
  return <Animated.View style={[styles.ripple, style]} />;
}

export default function Ready() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { pin, words, enableBiometrics, reset } = useOnboarding();
  const unlock = useSession((s) => s.unlock);
  const refreshBiometric = useSession((s) => s.refreshBiometric);
  const [session, setSession] = useState<VaultSession | null>(null);
  const [error, setError] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !pin || !words) return;
    started.current = true;
    (async () => {
      try {
        const { service } = await getVault();
        const s = await service.createVault({ pin, recoveryWords: words, enableBiometrics });
        await refreshBiometric();
        haptics.success();
        setSession(s);
      } catch {
        setError(true);
      }
    })();
  }, [pin, words, enableBiometrics, refreshBiometric]);

  const open = () => {
    if (!session) return;
    reset();
    unlock(session);
  };

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <View
        style={[
          styles.content,
          { paddingTop: insets.top + spacing.huge, paddingBottom: insets.bottom + spacing.lg },
        ]}
      >
        <View style={styles.center}>
          <View style={styles.badgeWrap}>
            {session && (
              <>
                <Ripple delay={0} />
                <Ripple delay={800} />
              </>
            )}
            {session ? (
              <Animated.View entering={ZoomIn.springify().damping(10)} style={styles.badge}>
                <LinearGradient
                  colors={gradients.mint}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={[StyleSheet.absoluteFill, { borderRadius: 60 }]}
                />
                <View style={styles.checkIcon}>
                  <Check size={58} color="#FFFFFF" strokeWidth={3} />
                </View>
              </Animated.View>
            ) : (
              <View style={[styles.badge, styles.badgePending]}>
                <ActivityIndicator size="large" color="#1D84D4" />
              </View>
            )}
          </View>
          <FadeIn key={session ? 'done' : 'busy'} index={0}>
            <Text variant="display" align="center">
              {error ? ':(' : session ? t('onboarding.readyTitle') : t('onboarding.sealingTitle')}
            </Text>
            <Text variant="body" tone="secondary" align="center" style={styles.body}>
              {error
                ? t('onboarding.setupFailed')
                : session
                  ? t('onboarding.readyBody')
                  : t('onboarding.sealingBody')}
            </Text>
          </FadeIn>
        </View>
        {session && (
          <FadeIn index={2}>
            <Button label={t('onboarding.readyCta')} onPress={open} fullWidth />
          </FadeIn>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1, paddingHorizontal: spacing.gutter, justifyContent: 'space-between' },
  center: { alignItems: 'center', marginTop: spacing.huge },
  badgeWrap: {
    width: 200,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxl,
  },
  ripple: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 2,
    borderColor: '#3DDBB1',
  },
  badge: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 20px 44px rgba(19,174,140,0.4)',
  },
  badgePending: { backgroundColor: 'rgba(255,255,255,0.8)', boxShadow: '0px 16px 36px rgba(29,92,140,0.12)' },
  body: { marginTop: spacing.sm, maxWidth: 320 },
  checkIcon: { alignItems: 'center', justifyContent: 'center' },
});
