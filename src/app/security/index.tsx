import { router } from 'expo-router';
import {
  Check,
  EyeOff,
  KeyRound,
  Lock,
  LockKeyhole,
  ShieldBan,
  ShieldCheck,
  Smartphone,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { BiometricHero } from '@/components/security/BiometricHero';
import { Button, FadeIn, GlassCard, ListRow, Screen, Switch, Text } from '@/components/ui';
import { confirmWithBiometrics } from '@/features/security/adapters/biometrics';
import { AUTO_LOCK_OPTIONS } from '@/features/security/autoLock';
import { getVault, useSession, withAutoLockSuspended } from '@/features/security/session';
import { useBiometricLabel } from '@/features/security/useBiometricLabel';
import { colors, spacing } from '@/theme';

function Group({ title, children, index }: { title: string; children: React.ReactNode; index: number }) {
  return (
    <FadeIn index={index} style={styles.group}>
      <Text variant="overline" tone="muted" style={styles.groupTitle}>
        {title}
      </Text>
      <GlassCard padding={0} radius={24}>
        {children}
      </GlassCard>
    </FadeIn>
  );
}

export default function SecuritySettings() {
  const { t } = useTranslation();
  const { label, icon } = useBiometricLabel();
  const session = useSession((s) => s.session);
  const prefs = useSession((s) => s.prefs);
  const biometric = useSession((s) => s.biometric);
  const setPrefs = useSession((s) => s.setPrefs);
  const refreshBiometric = useSession((s) => s.refreshBiometric);
  const lock = useSession((s) => s.lock);
  const [busy, setBusy] = useState(false);

  const toggleBiometrics = async (next: boolean) => {
    if (!session) return;
    setBusy(true);
    try {
      if (next) {
        const ok = await withAutoLockSuspended(() =>
          confirmWithBiometrics(t('onboarding.bioPrompt', { biometric: label })),
        );
        if (!ok) return;
      }
      const { service } = await getVault();
      await service.setBiometrics(session, next);
      await refreshBiometric();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      world="settings"
      back
      title={t('security.title', { biometric: label })}
      subtitle={t('security.subtitle')}
    >
      <FadeIn index={1} style={styles.hero}>
        <BiometricHero icon={icon} />
      </FadeIn>

      <Group title={t('settings.sectionSecurity')} index={2}>
        <ListRow
          icon={icon}
          gradient="sky"
          title={t('security.bioToggle', { biometric: label })}
          subtitle={
            biometric.available || !biometric.reason
              ? undefined
              : t(`onboarding.bioUnavailable_${biometric.reason}`, { biometric: label })
          }
          right={
            <Switch
              value={prefs.biometricsEnabled}
              onValueChange={toggleBiometrics}
              disabled={busy || (!biometric.available && !prefs.biometricsEnabled)}
              accessibilityLabel={t('security.bioToggle', { biometric: label })}
            />
          }
        />
        <ListRow
          icon={LockKeyhole}
          gradient="passwords"
          title={t('security.changePin')}
          onPress={() => router.push('/security/change-pin')}
        />
        <ListRow
          icon={KeyRound}
          gradient="ids"
          title={t('security.kitTitle')}
          subtitle={t('security.kitSubtitle')}
          onPress={() => router.push('/security/recovery-kit')}
        />
        <ListRow
          icon={ShieldCheck}
          gradient="mint"
          title={t('stealth.title')}
          subtitle={t('stealth.subtitle')}
          onPress={() => router.push('/security/center')}
          last
        />
      </Group>

      <Group title={t('security.autoLock')} index={3}>
        {AUTO_LOCK_OPTIONS.map((ms, i) => {
          const selected = prefs.autoLockMs === ms;
          return (
            <ListRow
              key={ms}
              title={t(`security.autoLock_${ms}`)}
              onPress={() => void setPrefs({ autoLockMs: ms })}
              right={
                <View style={[styles.radio, selected && styles.radioOn]}>
                  {selected && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
                </View>
              }
              last={i === AUTO_LOCK_OPTIONS.length - 1}
            />
          );
        })}
      </Group>

      <Group title={t('security.protections')} index={4}>
        <ListRow
          icon={ShieldBan}
          gradient="mint"
          title={t('security.protectScreenshots')}
          right={<Check size={18} color={colors.positive} strokeWidth={2.6} />}
        />
        <ListRow
          icon={EyeOff}
          gradient="photos"
          title={t('security.protectSwitcher')}
          right={<Check size={18} color={colors.positive} strokeWidth={2.6} />}
        />
        <ListRow
          icon={Smartphone}
          gradient="bank"
          title={t('security.protectLockout')}
          right={<Check size={18} color={colors.positive} strokeWidth={2.6} />}
          last
        />
      </Group>

      <FadeIn index={5}>
        <Button label={t('security.lockNow')} icon={Lock} variant="secondary" onPress={lock} />
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: -spacing.md, marginBottom: spacing.md },
  group: { marginBottom: spacing.xxl },
  groupTitle: { marginBottom: spacing.sm, marginLeft: spacing.sm },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: colors.accent, borderColor: colors.accent },
});
