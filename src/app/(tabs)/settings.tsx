import Constants from 'expo-constants';
import { router } from 'expo-router';
import {
  Cloud,
  ShieldCheck,
  FileText,
  HardDriveDownload,
  Info,
  Languages,
  Palette,
  Sparkles,
  SunMoon,
  Timer,
  Vibrate,
  WifiOff,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { BrandMark } from '@/components/brand/BrandLogo';
import { FadeIn, GlassCard, ListRow, Screen, Text } from '@/components/ui';
import { useSessionAi } from '@/features/ai/account';
import { useAppearance } from '@/features/appearance/store';
import { cloudAvailable } from '@/features/cloud/api';
import { useSessionCloud } from '@/features/cloud/sync';
import { useSession } from '@/features/security/session';
import { useBiometricLabel } from '@/features/security/useBiometricLabel';
import { useSecurityScore } from '@/features/security/useSecurityScore';
import { agoKey } from '@/features/backup/when';
import { useHapticLevel } from '@/lib/useHapticLevel';
import { spacing } from '@/theme';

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

export default function SettingsScreen() {
  const { t } = useTranslation();
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const prefs = useSession((st) => st.prefs);
  const bio = useBiometricLabel();
  const decoyMode = useSession((st) => !!st.session?.decoy);
  const { score } = useSecurityScore();
  const cloudOn = !!useSessionCloud();
  const look = useAppearance((st) => st.pref);
  const aiOn = !!useSessionAi();
  const haptic = useHapticLevel();

  return (
    <Screen withTabBar world="settings" title={t('settings.title')} subtitle={t('settings.subtitle')}>
      <Group title={t('settings.sectionSecurity')} index={1}>
        <ListRow
          icon={bio.icon}
          gradient="sky"
          title={t('security.title', { biometric: bio.label })}
          value={prefs.biometricsEnabled ? t('security.bioOn') : t('security.bioOff')}
          onPress={() => router.push('/security')}
        />
        <ListRow
          icon={Timer}
          gradient="passwords"
          title={t('settings.autoLock')}
          value={t(`security.autoLock_${prefs.autoLockMs}`)}
          onPress={() => router.push('/security')}
          last
        />
      </Group>

      <Group title={t('settings.sectionPrivacy')} index={2}>
        <ListRow
          icon={ShieldCheck}
          gradient="photos"
          title={t('settings.stealth')}
          value={decoyMode ? undefined : t('settings.stealthValue', { score })}
          onPress={() => router.push('/security/center')}
        />
        <ListRow
          icon={WifiOff}
          gradient="bank"
          title={t('settings.network')}
          value={
            (cloudOn && !decoyMode) || aiOn || prefs.breachCheck
              ? t('settings.networkOn')
              : t('settings.networkValue')
          }
          onPress={() => router.push('/security/online')}
          last
        />
      </Group>

      <Group title={t('settings.sectionData')} index={3}>
        {cloudAvailable() && !decoyMode ? (
          <ListRow
            icon={Cloud}
            gradient="ids"
            title={t('cloud.title')}
            value={cloudOn ? t('cloud.rowOn') : t('cloud.rowOff')}
            onPress={() => router.push('/cloud')}
          />
        ) : null}
        <ListRow
          icon={HardDriveDownload}
          gradient="mint"
          title={t('settings.backup')}
          value={
            prefs.lastBackupAt
              ? t(`backup.agoShort_${agoKey(prefs.lastBackupAt).key}`, {
                  count: agoKey(prefs.lastBackupAt).count,
                })
              : t('settings.backupValue')
          }
          onPress={() => router.push('/backup')}
          last
        />
      </Group>

      {cloudAvailable() ? (
        <Group title={t('settings.sectionAi')} index={4}>
          <ListRow
            icon={Sparkles}
            gradient="brand"
            title={t('ai.title')}
            value={aiOn ? t('ai.rowOn') : t('ai.rowOff')}
            onPress={() => router.push('/ai')}
            last
          />
        </Group>
      ) : null}

      <Group title={t('settings.sectionLook')} index={4}>
        <ListRow
          icon={SunMoon}
          gradient="cards"
          title={t('settings.appearance')}
          value={t(`appearance.value_${look}`)}
          onPress={() => router.push('/appearance')}
        />
        <ListRow
          icon={Vibrate}
          gradient="photos"
          title={t('settings.haptics')}
          value={t(`haptics.value_${haptic}`)}
          onPress={() => router.push('/haptics')}
        />
        <ListRow
          icon={Languages}
          gradient="notes"
          title={t('settings.language')}
          value={t('settings.languageValue')}
          last
        />
      </Group>

      <Group title={t('settings.sectionAbout')} index={5}>
        <ListRow
          icon={FileText}
          gradient="ids"
          title={t('settings.privacy')}
          onPress={() => router.push('/privacy')}
        />
        {__DEV__ && (
          <ListRow
            icon={Palette}
            gradient="cards"
            title={t('settings.designKit')}
            onPress={() => router.push('/design-kit')}
          />
        )}
        <ListRow icon={Info} gradient="medical" title={t('settings.version')} value={version} last />
      </Group>

      <FadeIn index={6} style={styles.footer}>
        <BrandMark size={44} />
        <Text variant="bodyStrong">{t('common.appName')}</Text>
        <Text variant="caption" tone="muted" align="center">
          {t('settings.footer')}
        </Text>
      </FadeIn>
      <View style={{ height: spacing.lg }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { marginBottom: spacing.xxl },
  groupTitle: { marginBottom: spacing.sm, marginLeft: spacing.sm },
  footer: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.md },
});
