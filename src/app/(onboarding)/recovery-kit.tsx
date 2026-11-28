import { router } from 'expo-router';
import { Check, FileDown, ShieldAlert } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { FlowShell } from '@/components/security/FlowShell';
import { RecoveryWords } from '@/components/security/RecoveryWords';
import { Button, FadeIn, PressableScale, Text } from '@/components/ui';
import { ONBOARDING_STEPS, useOnboarding } from '@/features/security/onboarding';
import { shareRecoveryKitPdf } from '@/features/security/recoveryKitPdf';
import { colors, gradients, radii, spacing } from '@/theme';
import { LinearGradient } from 'expo-linear-gradient';

export default function RecoveryKitStep() {
  const { t } = useTranslation();
  const ensureWords = useOnboarding((s) => s.ensureWords);
  const words = useMemo(() => ensureWords(), [ensureWords]);
  const [saved, setSaved] = useState(false);
  const [exporting, setExporting] = useState(false);

  return (
    <FlowShell step={4} total={ONBOARDING_STEPS} scroll>
      <FadeIn index={0}>
        <Text variant="display">{t('onboarding.kitTitle')}</Text>
        <Text variant="body" tone="secondary" style={styles.lead}>
          {t('onboarding.kitBody')}
        </Text>
      </FadeIn>

      <FadeIn index={1} style={styles.block}>
        <RecoveryWords words={words} />
      </FadeIn>

      <FadeIn index={2} style={styles.block}>
        <Button
          label={t('onboarding.kitSavePdf')}
          icon={FileDown}
          variant="secondary"
          loading={exporting}
          onPress={async () => {
            setExporting(true);
            try {
              await shareRecoveryKitPdf(words);
            } finally {
              setExporting(false);
            }
          }}
        />
        <Text variant="caption" tone="muted" align="center" style={styles.hint}>
          {t('onboarding.kitWriteDown')}
        </Text>
      </FadeIn>

      <FadeIn index={3} style={styles.warn}>
        <ShieldAlert size={18} color={colors.danger} strokeWidth={2.2} />
        <Text variant="caption" style={styles.warnText}>
          {t('onboarding.kitNever')}
        </Text>
      </FadeIn>

      <FadeIn index={4} style={styles.block}>
        <PressableScale
          onPress={() => setSaved((v) => !v)}
          haptic="select"
          scaleTo={0.98}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: saved }}
          accessibilityLabel={t('onboarding.kitConfirm')}
          style={styles.check}
        >
          <View style={[styles.box, saved && styles.boxOn]}>
            {saved && (
              <LinearGradient
                colors={gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[StyleSheet.absoluteFill, { borderRadius: 8 }]}
              />
            )}
            {saved && (
              <View>
                <Check size={16} color="#FFFFFF" strokeWidth={3} />
              </View>
            )}
          </View>
          <Text variant="bodyStrong" style={styles.flex}>
            {t('onboarding.kitConfirm')}
          </Text>
        </PressableScale>
        <Button
          label={t('common.continue')}
          disabled={!saved}
          onPress={() => router.push('/verify-kit')}
          style={styles.cta}
        />
      </FadeIn>
    </FlowShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  lead: { marginTop: spacing.sm },
  block: { marginTop: spacing.xl },
  hint: { marginTop: spacing.md, paddingHorizontal: spacing.md },
  warn: {
    marginTop: spacing.xl,
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.md,
    backgroundColor: 'rgba(239,95,108,0.08)',
  },
  warnText: { flex: 1, color: '#A3333E' },
  check: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  box: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.glassStrong,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  boxOn: { borderColor: 'transparent' },
  cta: { marginTop: spacing.lg },
});
