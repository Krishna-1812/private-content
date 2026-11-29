import { router } from 'expo-router';
import { CloudDownload, LogIn } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/cloud/Avatar';
import { FlowShell } from '@/components/security/FlowShell';
import { PhraseInput, usePhrase } from '@/components/security/PhraseInput';
import { PinEntry } from '@/components/security/PinEntry';
import { Button, GlassCard, GradientIcon, Screen, Text } from '@/components/ui';
import {
  restoreFromCloud,
  signInWithGoogle,
  WrongRecoveryKitError,
  type GoogleAccount,
} from '@/features/cloud/account';
import { CloudError } from '@/features/cloud/api';
import { afterUnlock } from '@/features/security/activity';
import { isValidPhrase } from '@/features/security/crypto/recovery';
import { pinProblem } from '@/features/security/pinRules';
import { getVault, useSession } from '@/features/security/session';
import type { VaultSession } from '@/features/security/vaultService';
import { colors, radii, spacing } from '@/theme';

/** A new phone or browser: Google, then the Recovery Kit, then a PIN for this device. */
export default function RestoreFromCloud() {
  const { t } = useTranslation();
  const unlock = useSession((s) => s.unlock);
  const [account, setAccount] = useState<GoogleAccount | null>(null);
  const { text, setText, words, complete } = usePhrase();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState<VaultSession | null>(null);
  const [first, setFirst] = useState<string | null>(null);
  const finished = useRef(false);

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
            const session = await service.changePin(restored, pin);
            unlock(session);
            void afterUnlock(session, 'recovery');
            return { ok: true };
          }}
        />
      </FlowShell>
    );
  }

  const google = async () => {
    setBusy(true);
    setError(null);
    try {
      setAccount(await signInWithGoogle());
    } catch (e) {
      setError(e instanceof Error ? e.message : t('cloud.errorGeneric'));
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (!account) return;
    if (!isValidPhrase(words)) return setError(t('recover.invalid'));
    setBusy(true);
    setError(null);
    setProgress({ done: 0, total: 1 });
    try {
      setRestored(await restoreFromCloud(account, words, (done, total) => setProgress({ done, total })));
    } catch (e) {
      setError(
        e instanceof WrongRecoveryKitError
          ? t('cloud.wrongWords')
          : e instanceof CloudError || e instanceof Error
            ? e.message
            : t('cloud.errorGeneric'),
      );
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const pct = progress ? Math.round((progress.done / Math.max(1, progress.total)) * 100) : 0;

  return (
    <Screen world="settings" back title={t('cloud.restoreTitle')} subtitle={t('cloud.restoreBody')}>
      <GlassCard variant="strong" padding={spacing.xl} style={styles.card}>
        {!account ? (
          <>
            <View style={styles.head}>
              <GradientIcon icon={CloudDownload} gradient="ids" size={44} />
              <Text variant="callout" tone="secondary" style={styles.flex}>
                {t('cloud.consentAdmin')}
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
            <Text variant="overline" tone="muted">
              {t('cloud.words')}
            </Text>
            <Text variant="callout" tone="secondary">
              {t('cloud.wordsBody')}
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
            <Button
              label={t('cloud.restoreGo')}
              icon={CloudDownload}
              size="lg"
              fullWidth
              loading={busy}
              disabled={busy || !complete}
              onPress={() => void restore()}
            />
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
