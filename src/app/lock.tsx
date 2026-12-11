import { Redirect, router } from 'expo-router';
import { KeyRound, Timer } from 'lucide-react-native';
import { useCameraPermissions } from 'expo-camera';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptics } from '@/lib/haptics';
import { BrandMark } from '@/components/brand/BrandLogo';
import { IntruderCamera, type IntruderCameraHandle } from '@/components/security/IntruderCamera';
import { PinEntry, type PinResult } from '@/components/security/PinEntry';
import { AuroraBackground, Button, Chip, FadeIn, PressableScale, Text } from '@/components/ui';
import {
  FREE_ATTEMPTS,
  formatDuration,
  initialLockout,
  remainingLockMs,
  type LockoutState,
} from '@/features/security/lockout';
import { wipeAllMedia } from '@/features/media/wipe';
import { afterUnlock, logActivity } from '@/features/security/activity';
import { getVault, useSession, withAutoLockSuspended } from '@/features/security/session';
import { useBiometricLabel } from '@/features/security/useBiometricLabel';
import { colors, layout, spacing } from '@/theme';

export default function LockScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const unlock = useSession((s) => s.unlock);
  const pendingRecovery = useSession((s) => s.pendingRecovery);
  const prefs = useSession((s) => s.prefs);
  const biometric = useSession((s) => s.biometric);
  const { label, icon } = useBiometricLabel();
  const [lockout, setLockout] = useState<LockoutState>(initialLockout);
  const [now, setNow] = useState(() => Date.now());
  const [deviceChanged, setDeviceChanged] = useState(false);
  const prompted = useRef(false);
  const intruder = useRef<IntruderCameraHandle>(null);
  const lastShot = useRef(0);
  const [cameraPermission] = useCameraPermissions();
  const intruderOn = prefs.intruderSelfie && !!cameraPermission?.granted;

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
    if (session) {
      haptics.unlock();
      unlock(session);
      void afterUnlock(session, 'biometric');
    } else void useSession.getState().refreshBiometric();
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
      void afterUnlock(r.session, 'pin', r.failedBefore);
      return { ok: true };
    }
    if (r.reason === 'wiped') {
      wipeAllMedia();
      await useSession.getState().init();
      return { ok: false, message: t('lock.wiped') };
    }
    if (r.reason === 'deviceChanged') {
      setDeviceChanged(true);
      return { ok: false, message: t('lock.deviceChanged') };
    }
    setLockout(r.lockout);
    setNow(Date.now());
    // Record the attempt (and, from the 2nd miss, a photo) without slowing the reply.
    const failures = r.lockout.failures;
    void (async () => {
      let photo: string | null = null;
      if (intruderOn && failures >= 2 && Date.now() - lastShot.current > 20_000) {
        lastShot.current = Date.now();
        photo = (await intruder.current?.capture()) ?? null;
      }
      await logActivity(
        r.reason === 'lockedOut' ? 'lockedOut' : 'failedPin',
        String(failures),
        photo ?? undefined,
      );
    })();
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

  // A vault just restored from a backup needs a PIN for this phone first.
  if (pendingRecovery) return <Redirect href="/recover-pin" />;

  return (
    <View style={styles.root}>
      <AuroraBackground />
      {intruderOn && <IntruderCamera ref={intruder} />}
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
                <BrandMark size={64} />
              </View>
            }
            title={t('lock.title')}
            subtitle={t('lock.subtitle')}
            onComplete={onComplete}
            successHaptic="unlock"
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
  mark: { marginBottom: spacing.xl, borderRadius: 22, boxShadow: '0px 14px 32px rgba(26,25,22,0.3)' },
  lockout: { alignItems: 'center', gap: spacing.sm },
});
