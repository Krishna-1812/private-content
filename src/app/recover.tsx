import { router } from 'expo-router';
import { KeyRound } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { FlowShell } from '@/components/security/FlowShell';
import { PhraseInput, usePhrase } from '@/components/security/PhraseInput';
import { Button, FadeIn, Text } from '@/components/ui';
import { isValidPhrase } from '@/features/security/crypto/recovery';
import { getVault, useSession } from '@/features/security/session';
import { spacing } from '@/theme';

export default function Recover() {
  const { t } = useTranslation();
  const setPendingRecovery = useSession((s) => s.setPendingRecovery);
  const { text, setText, words, complete } = usePhrase();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (!isValidPhrase(words)) {
      setError(t('recover.invalid'));
      return;
    }
    setBusy(true);
    const { service } = await getVault();
    const session = await service.unlockWithRecovery(words);
    setBusy(false);
    if (!session) {
      setError(t('recover.wrong'));
      return;
    }
    setPendingRecovery(session);
    router.replace('/recover-pin');
  };

  return (
    <FlowShell scroll>
      <FadeIn index={0}>
        <Text variant="display">{t('recover.title')}</Text>
        <Text variant="body" tone="secondary" style={styles.lead}>
          {t('recover.body')}
        </Text>
      </FadeIn>

      <PhraseInput
        text={text}
        words={words}
        onChangeText={(v) => {
          setText(v);
          setError(null);
        }}
        accessibilityLabel={t('recover.body')}
      />

      <FadeIn index={3} style={styles.block}>
        <Text variant="caption" tone="danger" align="center" style={styles.error}>
          {error ?? ' '}
        </Text>
        <Button
          label={t('recover.submit')}
          icon={KeyRound}
          onPress={submit}
          loading={busy}
          disabled={!complete}
        />
      </FadeIn>
    </FlowShell>
  );
}

const styles = StyleSheet.create({
  lead: { marginTop: spacing.sm },
  block: { marginTop: spacing.xl },
  error: { marginBottom: spacing.md, minHeight: 18 },
});
