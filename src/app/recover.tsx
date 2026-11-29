import { router } from 'expo-router';
import { KeyRound, LogIn } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { BrandMark } from '@/components/brand/BrandLogo';
import { FlowShell } from '@/components/security/FlowShell';
import { PhraseInput, usePhrase } from '@/components/security/PhraseInput';
import { Button, FadeIn, Text } from '@/components/ui';
import { accountWords, signInWithGoogle } from '@/features/cloud/account';
import { CloudError, cloudAvailable } from '@/features/cloud/api';
import { isValidPhrase } from '@/features/security/crypto/recovery';
import { getVault, useSession } from '@/features/security/session';
import { spacing } from '@/theme';

const message = (e: unknown, fallback: string) =>
  e instanceof CloudError && e.message ? e.message : e instanceof Error && e.message ? e.message : fallback;

/** Forgot PIN: sign in with the vault's Google account, then choose a new PIN. */
export default function Recover() {
  const { t } = useTranslation();
  const setPendingRecovery = useSession((s) => s.setPendingRecovery);
  const { text, setText, words, complete } = usePhrase();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A vault from before sign-in with Google opens with its 12 words instead.
  const [needsWords, setNeedsWords] = useState(!cloudAvailable());

  const open = async (key: string[]) => {
    const { service } = await getVault();
    const session = await service.unlockWithRecovery(key);
    if (!session) return false;
    setPendingRecovery(session);
    router.replace('/recover-pin');
    return true;
  };

  const google = async () => {
    setBusy(true);
    setError(null);
    try {
      const account = await signInWithGoogle();
      if (!(await open(await accountWords(account.token)))) {
        const { service } = await getVault();
        const header = await service.getPrimaryHeader();
        setError(t('recover.wrongAccount', { email: account.profile.email }));
        // Only a vault from before sign-in with Google has words to fall back on.
        if (header && header.recoveryVia !== 'account') setNeedsWords(true);
      }
    } catch (e) {
      setError(message(e, t('cloud.errorGeneric')));
    } finally {
      setBusy(false);
    }
  };

  const submitWords = async () => {
    setError(null);
    if (!isValidPhrase(words)) return setError(t('recover.invalid'));
    setBusy(true);
    const ok = await open(words);
    setBusy(false);
    if (!ok) setError(t('recover.wrong'));
  };

  return (
    <FlowShell scroll>
      <FadeIn index={0} style={styles.head}>
        <BrandMark size={56} />
        <Text variant="display" align="center">
          {t('recover.title')}
        </Text>
        <Text variant="body" tone="secondary" align="center">
          {cloudAvailable() ? t('recover.googleBody') : t('recover.body')}
        </Text>
      </FadeIn>

      <FadeIn index={2} style={styles.block}>
        {cloudAvailable() ? (
          <Button
            label={busy && !needsWords ? t('cloud.googleWorking') : t('cloud.google')}
            icon={LogIn}
            size="lg"
            fullWidth
            loading={busy && !needsWords}
            disabled={busy}
            onPress={() => void google()}
          />
        ) : null}
        {error ? (
          <Text variant="callout" tone="danger" align="center">
            {error}
          </Text>
        ) : null}
      </FadeIn>

      {needsWords ? (
        <View style={styles.words}>
          {cloudAvailable() ? (
            <Text variant="callout" tone="secondary">
              {t('recover.legacy')}
            </Text>
          ) : null}
          <PhraseInput
            text={text}
            words={words}
            onChangeText={(v) => {
              setText(v);
              setError(null);
            }}
            accessibilityLabel={t('recover.body')}
          />
          <Button
            label={t('recover.submit')}
            icon={KeyRound}
            variant="secondary"
            onPress={() => void submitWords()}
            loading={busy}
            disabled={!complete}
          />
        </View>
      ) : null}
    </FlowShell>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: spacing.md, marginTop: spacing.xl },
  block: { marginTop: spacing.xxl, gap: spacing.md },
  words: { marginTop: spacing.xl, gap: spacing.md },
});
