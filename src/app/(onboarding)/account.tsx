import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { LogIn, RotateCcw, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';

import { BrandMark } from '@/components/brand/BrandLogo';
import { FlowShell } from '@/components/security/FlowShell';
import { Button, ConfirmDialog, FadeIn, Text } from '@/components/ui';
import { accountWords, signInWithGoogle, type GoogleAccount } from '@/features/cloud/account';
import { CloudError, cloudBaseUrl } from '@/features/cloud/api';
import { onboardingTotal, useOnboarding } from '@/features/security/onboarding';
import { spacing } from '@/theme';

const message = (e: unknown, fallback: string) =>
  e instanceof CloudError && e.message ? e.message : e instanceof Error && e.message ? e.message : fallback;

/** Sign-up, step 1: Google. The account is what gets you back in later. */
export default function AccountStep() {
  const { t } = useTranslation();
  const setAccount = useOnboarding((s) => s.setAccount);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState<GoogleAccount | null>(null);
  const [confirmFresh, setConfirmFresh] = useState(false);

  const proceed = async (account: GoogleAccount) => {
    setBusy(true);
    try {
      setAccount(account, await accountWords(account.token));
      router.push('/create-pin');
    } catch (e) {
      setError(message(e, t('cloud.errorGeneric')));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    setError(null);
    try {
      const account = await signInWithGoogle();
      setBusy(false);
      // This account already has a vault: offer to bring it back instead.
      if (account.profile.vaultId) return setExisting(account);
      await proceed(account);
    } catch (e) {
      setError(message(e, t('cloud.errorGeneric')));
      setBusy(false);
    }
  };

  const privacy = () => {
    const base = cloudBaseUrl();
    if (Platform.OS === 'web') window.open('/privacy-policy.html', '_blank', 'noopener');
    else if (base) void Linking.openURL(`${base}/privacy-policy.html`);
  };

  return (
    <FlowShell step={1} total={onboardingTotal()}>
      <View style={styles.body}>
        <FadeIn index={0} style={styles.head}>
          <BrandMark size={64} />
          <Text variant="display" align="center">
            {t('onboarding.accountTitle')}
          </Text>
          <Text variant="body" tone="secondary" align="center" style={styles.sub}>
            {t('onboarding.accountBody')}
          </Text>
        </FadeIn>
      </View>

      <FadeIn index={2} style={styles.actions}>
        {error ? (
          <Text variant="callout" tone="danger" align="center">
            {error}
          </Text>
        ) : null}
        <Button
          label={busy ? t('cloud.googleWorking') : t('cloud.google')}
          icon={LogIn}
          size="lg"
          fullWidth
          loading={busy}
          disabled={busy}
          onPress={() => void google()}
        />
        <Text variant="caption" tone="muted" align="center" onPress={privacy} accessibilityRole="link">
          {t('onboarding.accountTerms')}
        </Text>
      </FadeIn>

      <ConfirmDialog
        visible={!!existing && !confirmFresh}
        icon={RotateCcw}
        gradient="ids"
        title={t('onboarding.existingTitle')}
        body={t('onboarding.existingBody', { email: existing?.profile.email ?? '' })}
        confirmLabel={t('onboarding.existingRestore')}
        cancelLabel={t('onboarding.existingFresh')}
        onConfirm={() => {
          const account = existing;
          setExisting(null);
          if (!account) return;
          useOnboarding.getState().setAccount(account, null);
          router.replace('/restore-cloud');
        }}
        onCancel={() => setConfirmFresh(true)}
      />
      <ConfirmDialog
        visible={confirmFresh}
        icon={Trash2}
        gradient="medical"
        destructive
        title={t('onboarding.freshTitle')}
        body={t('onboarding.freshBody')}
        confirmLabel={t('onboarding.freshGo')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirmFresh(false)}
        onConfirm={() => {
          const account = existing;
          setConfirmFresh(false);
          setExisting(null);
          if (account) void proceed(account);
        }}
      />
    </FlowShell>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, justifyContent: 'center' },
  head: { alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.sm },
  sub: { maxWidth: 320 },
  actions: { gap: spacing.md },
});
