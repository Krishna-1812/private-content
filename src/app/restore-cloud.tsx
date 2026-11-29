import { router } from 'expo-router';
import { CloudDownload, LogIn } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/cloud/Avatar';
import { FlowShell } from '@/components/security/FlowShell';
import { PhraseInput, usePhrase } from '@/components/security/PhraseInput';
import { PinEntry } from '@/components/security/PinEntry';
import { Button, GlassCard, GradientIcon, Screen, Text } from '@/components/ui';
import {
  accountWords,
  restoreFromCloud,
  signInWithGoogle,
  WrongRecoveryKitError,
  type GoogleAccount,
} from '@/features/cloud/account';
import { useOnboarding } from '@/features/security/onboarding';
import { CloudError } from '@/features/cloud/api';
import { afterUnlock } from '@/features/security/activity';
import { isValidPhrase } from '@/features/security/crypto/recovery';
import { pinProblem } from '@/features/security/pinRules';
import { getVault, useSession } from '@/features/security/session';
import type { VaultSession } from '@/features/security/vaultService';
import { colors, radii, spacing } from '@/theme';

/**
 * A new phone or browser: Google, then a PIN for this device. The vault opens
 * with the account's recovery key; a vault made before sign-in with Google
 * still asks for its 12-word Recovery Kit.
 */
export default function RestoreFromCloud() {
  const { t } = useTranslation();
  const unlock = useSession((s) => s.unlock);
  // Signed in already when sign-up found this account's vault.
  const [account, setAccount] = useState<GoogleAccount | null>(() => useOnboarding.getState().account);
  const [needsWords, setNeedsWords] = useState(false);
  const { text, setText, words, complete } = usePhrase();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState<VaultSession | null>(null);
  const [first, setFirst] = useState<string | null>(null);
  const finished = useRef(false);

  const restore = async (who: GoogleAccount, kit?: string[]) => {
    setBusy(true);
    setError(null);
    setProgress({ done: 0, total: 1 });
    try {
      const key = kit ?? (await accountWords(who.token));
      setRestored(await restoreFromCloud(who, key, (done, total) => setProgress({ done, total })));
      useOnboarding.getState().reset();
    } catch (e) {
      if (e instanceof WrongRecoveryKitError) {
        // Made before sign-in with Google: it still opens with its own words.
        if (kit) setError(t('cloud.wrongWords'));
        setNeedsWords(true);
      } else {
        setError(e instanceof CloudError || e instanceof Error ? e.message : t('cloud.errorGeneric'));
      }
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const google = async () => {
    setBusy(true);
    setError(null);
    try {
      const who = await signInWithGoogle();
      setAccount(who);
      await restore(who);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('cloud.errorGeneric'));
      setBusy(false);
    }
  };

  // Came from sign-up, already signed in: start straight away.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (autoStarted.current || !account || restored) return;
    autoStarted.current = true;
    void restore(account);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (restored) {
    return (
      <FlowShell onBack={() => router.back()}>
        <PinEntry
          key={first ? 'confirm' : 'create'}
          title={first ? t('onboarding.confirmPinTitle') : t('cloud.restoreNewPin')}
          subtitle={first ? t('onboarding.confirmPinBody') : t('cloud.restoreNewPinBody')}
          onComplete={async (pin) => {
            if (!first) {
              const problem = pinProblem(pin);
              if (problem) return { ok: false, message: t(`onboarding.pinWeak_${problem}`) };
              setTimeout(() => setFirst(pin), 200);
              return { ok: true };
            }
            if (pin !== first) {
              setTimeout(() => setFirst(null), 1200);
              return { ok: false, message: t('onboarding.pinMismatch') };
            }
            if (finished.current) return { ok: true };
            finished.current = true;
            const { service } = await getVault();
            let session = await service.changePin(restored, pin);
            // An older vault opened with its words: from now on, Google is enough.
            if (needsWords && account) {
              try {
                session = await service.useAccountRecovery(session, await accountWords(account.token));
              } catch {
                // Home offers to finish this later.
              }
            }
            unlock(session);
            void afterUnlock(session, 'recovery');
            return { ok: true };
          }}
        />
      </FlowShell>
    );
  }

  const pct = progress ? Math.round((progress.done / Math.max(1, progress.total)) * 100) : 0;

  return (
    <Screen world="settings" back title={t('cloud.restoreTitle')} subtitle={t('cloud.restoreBody')}>
      <GlassCard variant="strong" padding={spacing.xl} style={styles.card}>
        {!account ? (
          <>
            <View style={styles.head}>
              <GradientIcon icon={CloudDownload} gradient="ids" size={44} />
              <Text variant="callout" tone="secondary" style={styles.flex}>
                {t('cloud.restoreIntro')}
              </Text>
            </View>
            <Button
              label={busy ? t('cloud.googleWorking') : t('cloud.google')}
              icon={LogIn}
              size="lg"
              fullWidth
              loading={busy}
              disabled={busy}
              onPress={() => void google()}
            />
          </>
        ) : (
          <>
            <View style={styles.head}>
              <Avatar uri={account.profile.picture} name={account.profile.name ?? account.profile.email} />
              <Text variant="bodyStrong" style={styles.flex}>
                {t('cloud.signedInStep', { email: account.profile.email })}
              </Text>
            </View>
            {needsWords ? (
              <>
                <Text variant="callout" tone="secondary">
                  {t('cloud.legacyWords')}
                </Text>
                <PhraseInput
                  text={text}
                  words={words}
                  onChangeText={(v) => {
                    setText(v);
                    setError(null);
                  }}
                  accessibilityLabel={t('cloud.words')}
                />
              </>
            ) : null}
            {progress ? (
              <View
                style={styles.progressWrap}
                accessibilityRole="progressbar"
                accessibilityValue={{ now: pct, min: 0, max: 100 }}
              >
                <View style={styles.track}>
                  <View style={[styles.bar, { width: `${pct}%` }]} />
                </View>
                <Text variant="caption" tone="muted">
                  {t('cloud.restoring', { done: progress.done, total: progress.total })}
                </Text>
              </View>
            ) : null}
            {needsWords || (!busy && error) ? (
              <Button
                label={t('cloud.restoreGo')}
                icon={CloudDownload}
                size="lg"
                fullWidth
                loading={busy}
                disabled={busy || (needsWords && !complete)}
                onPress={() => {
                  if (needsWords && !isValidPhrase(words)) return setError(t('recover.invalid'));
                  void restore(account, needsWords ? words : undefined);
                }}
              />
            ) : null}
          </>
        )}
        {error ? (
          <Text variant="callout" tone="danger">
            {error}
          </Text>
        ) : null}
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  progressWrap: { gap: spacing.xs },
  track: { height: 8, borderRadius: radii.pill, backgroundColor: colors.hairline, overflow: 'hidden' },
  bar: { height: 8, borderRadius: radii.pill, backgroundColor: colors.accent },
});
