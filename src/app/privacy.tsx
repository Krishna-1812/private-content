import { ShieldCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { FadeIn, GlassCard, GradientIcon, Screen, Text } from '@/components/ui';
import { PRIVACY_POLICY } from '@/features/legal/privacyPolicy.generated';
import { spacing } from '@/theme';

/** The privacy policy, readable offline (same text as the published web page). */
export default function PrivacyScreen() {
  const { t } = useTranslation();
  const [summary, ...rest] = PRIVACY_POLICY.sections;
  return (
    <Screen world="settings" back title={t('legal.privacyTitle')} subtitle={PRIVACY_POLICY.intro.join(' · ')}>
      {summary && (
        <FadeIn index={1}>
          <GlassCard variant="strong" style={styles.summary}>
            <GradientIcon icon={ShieldCheck} gradient="mint" size={48} />
            <View style={styles.flex}>
              <Text variant="headline">{summary.title}</Text>
              {summary.paragraphs.map((p) => (
                <Text key={p} variant="callout" tone="secondary">
                  {p}
                </Text>
              ))}
            </View>
          </GlassCard>
        </FadeIn>
      )}
      {rest.map((s, i) => (
        <FadeIn key={s.title} index={Math.min(i + 2, 8)} style={styles.section}>
          <Text variant="headline" accessibilityRole="header">
            {s.title}
          </Text>
          {s.paragraphs.map((p) => (
            <Text key={p} variant="callout" tone="secondary">
              {p}
            </Text>
          ))}
        </FadeIn>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xs },
  summary: { flexDirection: 'row', gap: spacing.lg, alignItems: 'flex-start', marginBottom: spacing.xxl },
  section: { gap: spacing.sm, marginBottom: spacing.xl, paddingHorizontal: spacing.xs },
});
