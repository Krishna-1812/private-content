import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { BiometricHero } from '@/components/security/BiometricHero';
import { FlowShell } from '@/components/security/FlowShell';
import { Button, FadeIn, GlassCard, Text } from '@/components/ui';
import { confirmWithBiometrics } from '@/features/security/adapters/biometrics';
import { onboardingStep, onboardingTotal, useOnboarding } from '@/features/security/onboarding';
import { useSession, withAutoLockSuspended } from '@/features/security/session';
import { useBiometricLabel } from '@/features/security/useBiometricLabel';
import { spacing } from '@/theme';

export default function BiometricsStep() {
  const { t } = useTranslation();
  const biometric = useSession((s) => s.biometric);
  const setEnable = useOnboarding((s) => s.setEnableBiometrics);
  const { label, icon } = useBiometricLabel();
  const [busy, setBusy] = useState(false);

  const next = () => router.push('/ready');

  const enable = async () => {
    setBusy(true);
    try {
      const ok = await withAutoLockSuspended(() =>
        confirmWithBiometrics(t('onboarding.bioPrompt', { biometric: label })),
      );
      if (ok) {
        setEnable(true);
        next();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <FlowShell step={onboardingStep(3)} total={onboardingTotal()}>
      <View style={styles.body}>
        <FadeIn index={0} style={styles.center}>
          <BiometricHero icon={icon} />
          <Text variant="display" align="center" style={styles.title}>
            {t('onboarding.bioTitle', { biometric: label })}
          </Text>
          <Text variant="body" tone="secondary" align="center" style={styles.text}>
            {t('onboarding.bioBody', { biometric: label })}
          </Text>
          {!biometric.available && biometric.reason && (
            <GlassCard variant="subtle" elevated={false} style={styles.note}>
              <Text variant="caption" tone="secondary" align="center">
                {t(`onboarding.bioUnavailable_${biometric.reason}`, { biometric: label })}
              </Text>
            </GlassCard>
          )}
        </FadeIn>
        <FadeIn index={2} style={styles.actions}>
          {biometric.available ? (
            <>
              <Button
                label={t('onboarding.bioEnable', { biometric: label })}
                icon={icon}
                loading={busy}
                onPress={enable}
                fullWidth
              />
              <Button
                label={t('onboarding.bioSkip')}
                variant="ghost"
                onPress={() => {
                  setEnable(false);
                  next();
                }}
                fullWidth
              />
            </>
          ) : (
            <Button
              label={t('common.continue')}
              onPress={() => {
                setEnable(false);
                next();
              }}
              fullWidth
            />
          )}
        </FadeIn>
      </View>
    </FlowShell>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, justifyContent: 'space-between' },
  center: { alignItems: 'center', paddingTop: spacing.xxl },
  title: { marginTop: spacing.lg },
  text: { marginTop: spacing.md, maxWidth: 340 },
  note: { marginTop: spacing.xl, padding: spacing.lg },
  actions: { gap: spacing.sm },
});
