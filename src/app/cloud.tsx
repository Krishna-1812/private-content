import {
  Check,
  Cloud,
  CloudOff,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  Button,
  ConfirmDialog,
  FadeIn,
  GlassCard,
  GradientIcon,
  Screen,
  SegmentedControl,
  Text,
  TextField,
  toast,
} from '@/components/ui';
import { CloudError, cloudAvailable, type CloudMe } from '@/features/cloud/api';
import { disableCloud, enableCloud, fetchMe, reconnectCloud } from '@/features/cloud/account';
import { MIN_PASSWORD } from '@/features/cloud/keys';
import { flush, useCloud } from '@/features/cloud/sync';
import { formatBytes } from '@/features/photos/model';
import { useSession } from '@/features/security/session';
import { colors, radii, spacing } from '@/theme';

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

/** Turn the cloud copy on: consent first, then a new account or sign in. */
function TurnOn() {
  const { t } = useTranslation();
  const [agreed, setAgreed] = useState(false);
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [invite, setInvite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const short = password.length > 0 && password.length < MIN_PASSWORD;
  const mismatch = mode === 'signup' && confirm.length > 0 && confirm !== password;
  const ready =
    agreed &&
    username.trim().length >= 3 &&
    password.length >= MIN_PASSWORD &&
    (mode === 'login' || (confirm === password && invite.trim().length > 0));

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await enableCloud({ mode, username, password, inviteCode: invite.trim() });
      toast(t('cloud.on'));
    } catch (e) {
      setError(message(e, t('cloud.errorGeneric')));
    } finally {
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

      {agreed ? (
        <FadeIn index={2} style={styles.form}>
          <SegmentedControl
            segments={[
              { value: 'signup', label: t('cloud.modeSignup') },
              { value: 'login', label: t('cloud.modeLogin') },
            ]}
            value={mode}
            onChange={setMode}
          />
          <TextField
            label={t('cloud.username')}
            hint={t('cloud.usernameHint')}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
          />
          <TextField
            label={t('cloud.password')}
            hint={t('cloud.passwordHint', { n: MIN_PASSWORD })}
            error={short ? t('cloud.passwordShort', { n: MIN_PASSWORD }) : undefined}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          />
          {mode === 'signup' ? (
            <>
              <TextField
                label={t('cloud.passwordConfirm')}
                error={mismatch ? t('cloud.passwordMismatch') : undefined}
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry
                autoCapitalize="none"
              />
              <TextField
                label={t('cloud.invite')}
                hint={t('cloud.inviteHint')}
                value={invite}
                onChangeText={setInvite}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </>
          ) : null}
          {error ? (
            <Text variant="callout" tone="danger">
              {error}
            </Text>
          ) : null}
          <Button
            label={busy ? t('cloud.working') : mode === 'signup' ? t('cloud.turnOn') : t('cloud.signIn')}
            icon={Cloud}
            size="lg"
            fullWidth
            loading={busy}
            disabled={!ready || busy}
            onPress={() => void go()}
          />
        </FadeIn>
      ) : null}
    </>
  );
}

/** Cloud copy is on: status, account, sync, sign out and delete. */
function Status() {
  const { t } = useTranslation();
  const { config, status, pending, lastSyncAt, error, progress } = useCloud();
  const [me, setMe] = useState<CloudMe | null>(null);
  const [password, setPassword] = useState('');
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
            <View style={styles.form}>
              <TextField
                label={t('cloud.password')}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
              />
              <Button
                label={t('cloud.reconnect')}
                icon={KeyRound}
                loading={busy}
                disabled={password.length < MIN_PASSWORD || busy}
                onPress={() => {
                  setBusy(true);
                  void reconnectCloud(password)
                    .then(() => setPassword(''))
                    .catch((e) => toast(message(e, t('cloud.errorGeneric'))))
                    .finally(() => setBusy(false));
                }}
              />
            </View>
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
            {t('cloud.account')}
          </Text>
          <Text variant="bodyStrong">{config.username}</Text>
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
  radius: { borderRadius: radii.lg },
});
