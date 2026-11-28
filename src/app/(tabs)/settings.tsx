import Constants from 'expo-constants';
import { router } from 'expo-router';
import {
  Ghost,
  HardDriveDownload,
  Info,
  KeyRound,
  Languages,
  Palette,
  ScanFace,
  Timer,
  WifiOff,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { HushMark } from '@/components/brand/HushLogo';
import { FadeIn, GlassCard, ListRow, Screen, Text } from '@/components/ui';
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

  return (
    <Screen withTabBar title={t('settings.title')} subtitle={t('settings.subtitle')}>
      <Group title={t('settings.sectionSecurity')} index={1}>
        <ListRow
          icon={ScanFace}
          gradient="sky"
          title={t('settings.unlock')}
          value={t('settings.unlockValue')}
        />
        <ListRow
          icon={Timer}
          gradient="passwords"
          title={t('settings.autoLock')}
          value={t('settings.autoLockValue')}
        />
        <ListRow icon={KeyRound} gradient="ids" title={t('settings.recoveryKit')} last />
      </Group>

      <Group title={t('settings.sectionPrivacy')} index={2}>
        <ListRow
          icon={Ghost}
          gradient="photos"
          title={t('settings.stealth')}
          value={t('settings.stealthValue')}
        />
        <ListRow
          icon={WifiOff}
          gradient="bank"
          title={t('settings.network')}
          value={t('settings.networkValue')}
          last
        />
      </Group>

      <Group title={t('settings.sectionData')} index={3}>
        <ListRow
          icon={HardDriveDownload}
          gradient="mint"
          title={t('settings.backup')}
          value={t('settings.backupValue')}
        />
        <ListRow
          icon={Languages}
          gradient="notes"
          title={t('settings.language')}
          value={t('settings.languageValue')}
          last
        />
      </Group>

      <Group title={t('settings.sectionAbout')} index={4}>
        <ListRow
          icon={Palette}
          gradient="cards"
          title={t('settings.designKit')}
          onPress={() => router.push('/design-kit')}
        />
        <ListRow icon={Info} gradient="medical" title={t('settings.version')} value={version} last />
      </Group>

      <FadeIn index={5} style={styles.footer}>
        <HushMark size={44} />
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
