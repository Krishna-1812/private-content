import { Check, Cloud, CloudOff, LogIn, LogOut, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/cloud/Avatar';
import { Button, ConfirmDialog, FadeIn, GlassCard, GradientIcon, Screen, Text, toast } from '@/components/ui';
import {
  disableCloud,
  fetchMe,
  linkVault,
  reconnectCloud,
  signInWithGoogle,
  type CloudProfile,
  type GoogleAccount,
} from '@/features/cloud/account';
import { CloudError, cloudAvailable } from '@/features/cloud/api';
import { flush, useCloud } from '@/features/cloud/sync';
import { formatBytes } from '@/features/photos/model';
import { useSession } from '@/features/security/session';
import { colors, spacing } from '@/theme';

const when = (at: string | number | null) =>
  at ? new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : null;

const message = (e: unknown, fallback: string) =>
  e instanceof CloudError && e.message ? e.message : e instanceof Error && e.message ? e.message : fallback;

function Bullet({ children }: { children: string }) {
  return (
    <View style={styles.bullet}>
      <View style={styles.dot} />
      <Text variant="callout" style={styles.flex}>
        {children}
      </Text>
    </View>
  );
}

/** Turn the cloud copy on: consent first, then Google. */
function TurnOn() {
  const { t } = useTranslation();
  const session = useSession((s) => s.session);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<GoogleAccount | null>(null);

  const link = async (account: GoogleAccount) => {
    setBusy(true);
    try {
      await linkVault(account);
      toast(t('cloud.on'));
    } catch (e) {
      setError(message(e, t('cloud.errorGeneric')));
    } finally {
      setBusy(false);
    }
  };

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      const account = await signInWithGoogle();
      const other = account.profile.vaultId && account.profile.vaultId !== session?.vaultId;
      if (other) {
        setPending(account);
        setBusy(false);
        return;
      }
      await link(account);
    } catch (e) {
      setError(message(e, t('cloud.errorGeneric')));
      setBusy(false);
    }
  };

  return (
    <>
      <FadeIn index={1}>
        <GlassCard variant="strong" padding={spacing.xl} style={styles.card}>
          <View style={styles.cardHead}>
            <GradientIcon icon={ShieldAlert} gradient="medical" size={40} />
            <Text variant="headline" style={styles.flex}>
              {t('cloud.consentTitle')}
            </Text>
          </View>
          <Bullet>{t('cloud.consentAdmin')}</Bullet>
          <Bullet>{t('cloud.consentUsage')}</Bullet>
          <Bullet>{t('cloud.consentEncrypted')}</Bullet>
          <Bullet>{t('cloud.consentSample')}</Bullet>
          <Bullet>{t('cloud.consentDelete')}</Bullet>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: agreed }}
            onPress={() => setAgreed((a) => !a)}
            style={styles.agree}
          >
            <View style={[styles.box, agreed && styles.boxOn]}>
              {agreed ? <Check size={15} color={colors.onInk} strokeWidth={3} /> : null}
            </View>
            <Text variant="bodyStrong" style={styles.flex}>
              {t('cloud.consentAgree')}
            </Text>
          </Pressable>
        </GlassCard>
      </FadeIn>

      <FadeIn index={2} style={styles.form}>
        {error ? (
          <Text variant="callout" tone="danger">
            {error}
          </Text>
        ) : null}
        <Button
          label={busy ? t('cloud.googleWorking') : t('cloud.google')}
          icon={LogIn}
          size="lg"
          fullWidth
          loading={busy}
          disabled={!agreed || busy}
          onPress={() => void go()}
        />
      </FadeIn>

      <ConfirmDialog
        visible={!!pending}
        icon={Cloud}
        gradient="notes"
        title={t('cloud.replaceTitle')}
        body={t('cloud.replaceBody', { email: pending?.profile.email ?? '' })}
        confirmLabel={t('cloud.replaceGo')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          const account = pending;
          setPending(null);
          if (account) void link(account);
        }}
      />
    </>
  );
}

/** Cloud copy is on: status, account, sync, sign out and delete. */
function Status() {
  const { t } = useTranslation();
  const { config, status, pending, lastSyncAt, error, progress } = useCloud();
  const [me, setMe] = useState<CloudProfile | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);

  const refresh = useCallback(() => {
    void fetchMe()
      .then(setMe)
      .catch(() => {});
  }, []);
  useEffect(refresh, [refresh, lastSyncAt]);

  if (!config) return null;

  const statusText =
    status === 'syncing'
      ? `${t('cloud.statusSyncing')}${progress ? ` · ${formatBytes(progress.done)} / ${formatBytes(progress.total)}` : ''}`
      : status === 'offline'
        ? t('cloud.statusOffline')
        : status === 'signedOut'
          ? t('cloud.statusSignedOut')
          : status === 'error'
            ? t('cloud.statusError', { error })
            : pending
              ? t('cloud.statusPending', { count: pending })
              : t('cloud.statusIdle');
  const good = status === 'idle' && !pending;

  return (
    <>
      <FadeIn index={1}>
        <GlassCard variant="strong" padding={spacing.xl} style={styles.card}>
          <View style={styles.cardHead}>
            <GradientIcon icon={good ? Cloud : CloudOff} gradient={good ? 'ids' : 'notes'} size={44} />
            <View style={styles.flex}>
              <Text variant="headline">{statusText}</Text>
              <Text variant="caption" tone="muted">
                {t('cloud.lastSync', {
                  when: when(lastSyncAt ?? me?.lastSyncAt ?? null) ?? t('cloud.never'),
                })}
              </Text>
            </View>
          </View>
          {status === 'signedOut' ? (
            <Button
              label={t('cloud.reconnect')}
              icon={LogIn}
              loading={busy}
              disabled={busy}
              onPress={() => {
                setBusy(true);
                void reconnectCloud()
                  .catch((e) => toast(message(e, t('cloud.errorGeneric'))))
                  .finally(() => setBusy(false));
              }}
            />
          ) : (
            <Button
              label={t('cloud.syncNow')}
              icon={RefreshCw}
              variant="secondary"
              onPress={() => void flush()}
            />
          )}
        </GlassCard>
      </FadeIn>

      <FadeIn index={2}>
        <GlassCard padding={spacing.lg} radius={24} style={styles.card}>
          <Text variant="overline" tone="muted">
            {t('cloud.signedInAs')}
          </Text>
          <View style={styles.cardHead}>
            <Avatar uri={config.picture} name={config.name ?? config.email} />
            <View style={styles.flex}>
              {config.name ? <Text variant="bodyStrong">{config.name}</Text> : null}
              <Text variant="callout" tone="secondary">
                {config.email}
              </Text>
            </View>
          </View>
          {me ? (
            <>
              <Text variant="overline" tone="muted" style={styles.gap}>
                {t('cloud.stored')}
              </Text>
              <Text variant="body">
                {t('cloud.storedValue', { items: me.items, files: me.files, size: formatBytes(me.bytes) })}
              </Text>
            </>
          ) : null}
          {config.adminFingerprint ? (
            <>
              <Text variant="overline" tone="muted" style={styles.gap}>
                {t('cloud.adminKey')}
              </Text>
              <Text variant="body" style={styles.mono}>
                {config.adminFingerprint}
              </Text>
              <Text variant="caption" tone="muted">
                {t('cloud.adminKeyHint')}
              </Text>
            </>
          ) : null}
        </GlassCard>
      </FadeIn>

      <FadeIn index={3} style={styles.actions}>
        <Button
          label={t('cloud.signOut')}
          icon={LogOut}
          variant="ghost"
          fullWidth
          onPress={() => setConfirmOff(true)}
        />
        <Button
          label={t('cloud.delete')}
          icon={Trash2}
          variant="danger"
          fullWidth
          onPress={() => setConfirmDelete(true)}
        />
      </FadeIn>

      <ConfirmDialog
        visible={confirmOff}
        icon={LogOut}
        gradient="notes"
        title={t('cloud.signOut')}
        body={t('cloud.signOutBody')}
        confirmLabel={t('cloud.signOut')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirmOff(false)}
        onConfirm={() => {
          setConfirmOff(false);
          void disableCloud(false);
        }}
      />
      <ConfirmDialog
        visible={confirmDelete}
        icon={Trash2}
        gradient="medical"
        destructive
        loading={busy}
        title={t('cloud.deleteTitle')}
        body={t('cloud.deleteBody')}
        confirmLabel={t('cloud.delete')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setBusy(true);
          void disableCloud(true)
            .then(() => toast(t('cloud.deleted')))
            .catch((e) => toast(message(e, t('cloud.errorGeneric'))))
            .finally(() => {
              setBusy(false);
              setConfirmDelete(false);
            });
        }}
      />
    </>
  );
}

export default function CloudScreen() {
  const { t } = useTranslation();
  const enabled = useCloud((s) => !!s.config);
  const decoy = useSession((s) => !!s.session?.decoy);

  return (
    <Screen back title={t('cloud.title')} subtitle={t('cloud.subtitle')}>
      {!cloudAvailable() || decoy ? (
        <GlassCard padding={spacing.xl}>
          <Text variant="callout" tone="secondary">
            {t('cloud.unavailable')}
          </Text>
        </GlassCard>
      ) : enabled ? (
        <Status />
      ) : (
        <TurnOn />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.md, marginBottom: spacing.lg },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  bullet: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent, marginTop: 9 },
  agree: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairlineStrong,
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  form: { gap: spacing.md },
  gap: { marginTop: spacing.sm },
  mono: { fontFamily: 'DMMono_500Medium', letterSpacing: 1 },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
});
