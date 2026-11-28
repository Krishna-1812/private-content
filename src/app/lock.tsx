import { router } from 'expo-router';
import { KeyRound, Timer } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HushMark } from '@/components/brand/HushLogo';
import { PinEntry, type PinResult } from '@/components/security/PinEntry';
import { AuroraBackground, Button, Chip, FadeIn, PressableScale, Text } from '@/components/ui';
import {
  FREE_ATTEMPTS,
  formatDuration,
  initialLockout,
  remainingLockMs,
  type LockoutState,
} from '@/features/security/lockout';
import { getVault, useSession, withAutoLockSuspended } from '@/features/security/session';
import { useBiometricLabel } from '@/features/security/useBiometricLabel';
import { colors, layout, spacing } from '@/theme';

export default function LockScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const unlock = useSession((s) => s.unlock);
  const prefs = useSession((s) => s.prefs);
  const biometric = useSession((s) => s.biometric);
  const { label, icon } = useBiometricLabel();
  const [lockout, setLockout] = useState<LockoutState>(initialLockout);
  const [now, setNow] = useState(() => Date.now());
  const [deviceChanged, setDeviceChanged] = useState(false);
  const prompted = useRef(false);

  const bioReady = prefs.biometricsEnabled && biometric.available;
  const remaining = remainingLockMs(lockout, now);

  useEffect(() => {
    void getVault().then(({ service }) => service.getLockout().then(setLockout));
  }, []);

  useEffect(() => {
    if (remaining <= 0) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [remaining]);

  const tryBiometric = useCallback(async () => {
    const { service } = await getVault();
    const session = await withAutoLockSuspended(() => service.unlockWithBiometrics(t('lock.unlockPrompt')));
    if (session) unlock(session);
    else void useSession.getState().refreshBiometric();
  }, [t, unlock]);

  useEffect(() => {
    if (bioReady && !prompted.current) {
      prompted.current = true;
      const id = setTimeout(() => void tryBiometric(), 350);
      return () => clearTimeout(id);
    }
  }, [bioReady, tryBiometric]);

  const onComplete = async (pin: string): Promise<PinResult> => {
    const { service } = await getVault();
    const r = await service.unlockWithPin(pin);
    if (r.ok) {
      unlock(r.session);
      return { ok: true };
    }
    if (r.reason === 'deviceChanged') {
      setDeviceChanged(true);
      return { ok: false, message: t('lock.deviceChanged') };
    }
    setLockout(r.lockout);
    setNow(Date.now());
    if (r.reason === 'lockedOut' || remainingLockMs(r.lockout, Date.now()) > 0) {
      return { ok: false, message: t('lock.wrongPinLocked') };
    }
    const left = FREE_ATTEMPTS + 1 - r.lockout.failures;
    return { ok: false, message: t('lock.wrongPin', { count: left }) };
  };

  const countdown =
    remaining > 0 ? (
      <View style={styles.lockout}>
        <Chip label={t('lock.lockedOut')} tone="warning" icon={Timer} />
        <Text variant="bodyStrong" tone="secondary">
          {t('lock.tryAgainIn', { time: formatDuration(remaining) })}
        </Text>
      </View>
    ) : undefined;

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <View
        style={[
          styles.content,
          { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.md },
        ]}
      >
        <FadeIn index={0} style={styles.flex}>
          <PinEntry
            header={
              <View style={styles.mark}>
                <HushMark size={64} />
              </View>
            }
            title={t('lock.title')}
            subtitle={t('lock.subtitle')}
            onComplete={onComplete}
            disabled={remaining > 0}
            statusOverride={countdown}
            accessory={
              bioReady
                ? { icon, label: t('lock.useBiometric', { biometric: label }), onPress: tryBiometric }
                : undefined
            }
            footer={
              deviceChanged ? (
                <Button
                  label={t('recover.title')}
                  icon={KeyRound}
                  variant="secondary"
                  size="md"
                  onPress={() => router.push('/recover')}
                />
              ) : (
                <PressableScale
                  onPress={() => router.push('/recover')}
                  hitSlop={12}
                  accessibilityLabel={t('lock.forgot')}
                >
                  <Text variant="label" style={{ color: colors.accentDeep }}>
                    {t('lock.forgot')}
                  </Text>
                </PressableScale>
              )
            }
          />
        </FadeIn>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.gutter,
  },
  mark: { marginBottom: spacing.xl, borderRadius: 22, boxShadow: '0px 14px 32px rgba(45,147,232,0.3)' },
  lockout: { alignItems: 'center', gap: spacing.sm },
});
