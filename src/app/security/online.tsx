import { router } from 'expo-router';
import { CloudOff, ShieldCheck, WifiOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { FadeIn, GlassCard, GradientIcon, ListRow, Screen, Switch, Text } from '@/components/ui';
import { useSession } from '@/features/security/session';
import { spacing } from '@/theme';

/** Every feature that can touch the internet, each off until switched on. */
export default function OnlineExtras() {
  const { t } = useTranslation();
  const breachCheck = useSession((s) => s.prefs.breachCheck);
  const setPrefs = useSession((s) => s.setPrefs);
  return (
    <Screen world="settings" back title={t('online.title')} subtitle={t('online.subtitle')}>
      <FadeIn index={1} style={styles.hero}>
        <GradientIcon
          icon={breachCheck ? ShieldCheck : WifiOff}
          gradient={breachCheck ? 'sky' : 'mint'}
          size={80}
        />
        <Text variant="title" align="center">
          {breachCheck ? t('online.someOn') : t('online.allOff')}
        </Text>
        <Text variant="callout" tone="secondary" align="center" style={styles.narrow}>
          {t('online.body')}
        </Text>
      </FadeIn>

      <FadeIn index={2}>
        <GlassCard padding={0} radius={24}>
          <ListRow
            icon={ShieldCheck}
            gradient="passwords"
            title={t('online.breachTitle')}
            subtitle={t('online.breachBody')}
            right={
              <Switch
                value={breachCheck}
                onValueChange={(v) => void setPrefs({ breachCheck: v })}
                accessibilityLabel={t('online.breachTitle')}
              />
            }
            last
          />
        </GlassCard>
      </FadeIn>

      <FadeIn index={3} style={styles.note}>
        <View style={styles.noteRow}>
          <CloudOff size={16} color="#8B867C" strokeWidth={2.2} />
          <Text variant="caption" tone="muted" style={styles.flex}>
            {t('online.never')}
          </Text>
        </View>
        <Text
          variant="label"
          tone="accent"
          accessibilityRole="link"
          onPress={() => router.push('/privacy')}
          style={styles.link}
        >
          {t('legal.privacyTitle')} →
        </Text>
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { alignItems: 'center', gap: spacing.md, marginBottom: spacing.xxl },
  narrow: { maxWidth: 320 },
  note: { marginTop: spacing.xl, gap: spacing.md, paddingHorizontal: spacing.sm },
  noteRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  link: { marginTop: spacing.sm },
});
