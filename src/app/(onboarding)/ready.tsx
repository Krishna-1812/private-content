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

import { AuroraBackground, Button, FadeIn, Text, Tint } from '@/components/ui';
import { linkVault } from '@/features/cloud/account';
import { useOnboarding } from '@/features/security/onboarding';
import { getVault, useSession } from '@/features/security/session';
import type { VaultSession } from '@/features/security/vaultService';
import { colors, gradients, spacing } from '@/theme';
import { celebrate } from '@/components/ui/Celebration';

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
  const { pin, account, enableBiometrics, reset } = useOnboarding();
  const unlock = useSession((s) => s.unlock);
  const refreshBiometric = useSession((s) => s.refreshBiometric);
  const [session, setSession] = useState<VaultSession | null>(null);
  const [error, setError] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !pin) return;
    started.current = true;
    (async () => {
      try {
        // The Google account's recovery key (or, with no server, a random one).
        const words = useOnboarding.getState().ensureWords();
        const { service } = await getVault();
        const s = await service.createVault({
          pin,
          recoveryWords: words,
          enableBiometrics,
          fromAccount: !!account,
        });
        await refreshBiometric();
        celebrate({ x: 0.5, y: 0.32 });
        setSession(s);
      } catch {
        setError(true);
      }
    })();
  }, [pin, account, enableBiometrics, refreshBiometric]);

  const open = () => {
    if (!session) return;
    reset();
    unlock(session);
    // Every vault lives in its Google account from the start. If the upload
    // can't start now (offline), Home offers to finish it.
    if (account) void linkVault(account).catch(() => {});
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
                <Tint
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
                <ActivityIndicator size="large" color={colors.accentDeep} />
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
    borderColor: '#5F8270',
  },
  badge: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 20px 44px rgba(19,174,140,0.4)',
  },
  badgePending: { backgroundColor: colors.glassStrong, boxShadow: '0px 16px 36px rgba(40,36,30,0.12)' },
  body: { marginTop: spacing.sm, maxWidth: 320 },
  checkIcon: { alignItems: 'center', justifyContent: 'center' },
});
