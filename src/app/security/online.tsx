import { router } from 'expo-router';
import { Cloud, Info, ShieldCheck, Sparkles, WifiOff } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { FadeIn, GlassCard, GradientIcon, ListRow, Screen, Switch, Text } from '@/components/ui';
import { useSessionAi } from '@/features/ai/account';
import { cloudAvailable } from '@/features/cloud/api';
import { useSessionCloud } from '@/features/cloud/sync';
import { useSession } from '@/features/security/session';
import { colors, spacing } from '@/theme';

/** Everything that can use the internet, and whether it's on — told straight. */
export default function OnlineExtras() {
  const { t } = useTranslation();
  const breachCheck = useSession((s) => s.prefs.breachCheck);
  const decoy = useSession((s) => !!s.session?.decoy);
  const setPrefs = useSession((s) => s.setPrefs);
  const cloudOn = !!useSessionCloud() && !decoy;
  const aiOn = !!useSessionAi() && !decoy;
  const online = cloudAvailable() && !decoy;
  const anyOn = cloudOn || aiOn || breachCheck;
  return (
    <Screen world="settings" back title={t('online.title')} subtitle={t('online.subtitle')}>
      <FadeIn index={1} style={styles.hero}>
        <GradientIcon icon={anyOn ? Cloud : WifiOff} gradient={anyOn ? 'sky' : 'mint'} size={80} />
        <Text variant="title" align="center">
          {cloudOn ? t('online.cloudTitle') : anyOn ? t('online.someOn') : t('online.allOff')}
        </Text>
        <Text variant="callout" tone="secondary" align="center" style={styles.narrow}>
          {cloudOn ? t('online.cloudBody') : t('online.body')}
        </Text>
      </FadeIn>

      <FadeIn index={2}>
        <GlassCard padding={0} radius={24}>
          {online ? (
            <ListRow
              icon={Cloud}
              gradient="ids"
              title={t('cloud.title')}
              subtitle={t('online.cloudRow')}
              value={cloudOn ? t('cloud.rowOn') : t('cloud.rowOff')}
              onPress={() => router.push('/cloud')}
            />
          ) : null}
          {online ? (
            <ListRow
              icon={Sparkles}
              gradient="brand"
              title={t('ai.title')}
              subtitle={t('online.aiRow')}
              value={aiOn ? t('ai.rowOn') : t('ai.rowOff')}
              onPress={() => router.push('/ai')}
            />
          ) : null}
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
          <Info size={16} color={colors.textMuted} strokeWidth={2.2} />
          <Text variant="caption" tone="muted" style={styles.flex}>
            {cloudOn ? t('online.statsOn') : t('online.never')}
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
