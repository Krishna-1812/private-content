import { FileDown, RefreshCw } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Platform, StyleSheet, View } from 'react-native';

import { FlowShell } from '@/components/security/FlowShell';
import { PinEntry } from '@/components/security/PinEntry';
import { QrCode } from '@/components/security/QrCode';
import { RecoveryWords } from '@/components/security/RecoveryWords';
import { Button, Chip, FadeIn, GlassCard, Text } from '@/components/ui';
import { phraseToQrPayload } from '@/features/security/crypto/recovery';
import { shareRecoveryKitPdf } from '@/features/security/recoveryKitPdf';
import { logActivity } from '@/features/security/activity';
import { getVault, useSession } from '@/features/security/session';
import { spacing } from '@/theme';

function confirm(title: string, body: string, cta: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${body}`));
  return new Promise((resolve) =>
    Alert.alert(title, body, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: cta, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

/** View (after re-entering the PIN), export or rotate the Recovery Kit. */
export default function RecoveryKitSettings() {
  const { t } = useTranslation();
  const session = useSession((s) => s.session);
  const replaceSession = useSession((s) => s.replaceSession);
  const [words, setWords] = useState<string[] | null>(null);
  const [rotated, setRotated] = useState(false);
  const [exporting, setExporting] = useState(false);

  if (!session) return null;

  if (!words) {
    return (
      <FlowShell>
        <PinEntry
          title={t('security.kitUnlockTitle')}
          subtitle={t('security.kitUnlockBody')}
          onComplete={async (pin) => {
            const { service } = await getVault();
            if (!(await service.verifyPin(pin))) return { ok: false, message: t('lock.wrongPinLocked') };
            const phrase = await service.getRecoveryPhrase(session);
            setTimeout(() => setWords(phrase ?? []), 200);
            return { ok: true };
          }}
        />
      </FlowShell>
    );
  }

  const rotate = async () => {
    if (
      !(await confirm(t('security.kitRotate'), t('security.kitRotateBody'), t('security.kitRotateConfirm')))
    )
      return;
    const { service } = await getVault();
    const result = await service.rotateRecoveryKit(session);
    void logActivity('kitRotated');
    replaceSession(result.session);
    setWords(result.words);
    setRotated(true);
  };

  return (
    <FlowShell scroll>
      <FadeIn index={0}>
        <Text variant="display">{t('security.kitTitle')}</Text>
        <Text variant="body" tone="secondary" style={styles.lead}>
          {t('onboarding.kitBody')}
        </Text>
        {rotated && <Chip label={t('security.kitRotated')} tone="positive" style={styles.chip} />}
      </FadeIn>
      <FadeIn index={1} style={styles.block}>
        <RecoveryWords key={words.join()} words={words} />
      </FadeIn>
      <FadeIn index={2} style={styles.block}>
        <GlassCard style={styles.qr}>
          <QrCode value={phraseToQrPayload(words)} size={150} />
          <View style={styles.flex}>
            <Text variant="bodyStrong">{t('security.kitQr')}</Text>
            <Text variant="caption" tone="muted">
              {t('pdf.howTo')}
            </Text>
          </View>
        </GlassCard>
      </FadeIn>
      <FadeIn index={3} style={[styles.block, { gap: spacing.sm }]}>
        <Button
          label={t('onboarding.kitSavePdf')}
          icon={FileDown}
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
        <Button label={t('security.kitRotate')} icon={RefreshCw} variant="ghost" onPress={rotate} />
      </FadeIn>
    </FlowShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  lead: { marginTop: spacing.sm },
  chip: { marginTop: spacing.md, alignSelf: 'flex-start' },
  block: { marginTop: spacing.xl },
  qr: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
});
