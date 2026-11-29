import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ChevronRight, Lock, ShieldCheck, Trash2, Users } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';

import {
  Button,
  ConfirmDialog,
  FadeIn,
  GlassCard,
  GradientIcon,
  PressableScale,
  Screen,
  Text,
  TextField,
  toast,
} from '@/components/ui';
import {
  adminDeleteUser,
  adminIsSetUp,
  adminLogin,
  adminOpenVault,
  adminSetup,
  adminUsers,
  type AdminSession,
  type AdminUser,
  type DecryptedVault,
} from '@/features/cloud/admin';
import { cloudJson } from '@/features/cloud/api';
import { MIN_ADMIN_PASSWORD, adminFingerprint } from '@/features/cloud/keys';
import { formatBytes } from '@/features/photos/model';
import { wipe } from '@/features/security/crypto/bytes';
import type { VaultItem } from '@/features/vault/repository';
import { colors, radii, spacing } from '@/theme';

const when = (at: string | null) =>
  at ? new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

const TYPE_LABELS: Record<string, string> = {
  card: 'Cards',
  doc: 'IDs & documents',
  secret: 'Passwords & logins',
  bank: 'Bank accounts',
  note: 'Notes',
  medical: 'Medical IDs',
  contact: 'Emergency contacts',
  photo: 'Photos & videos',
  album: 'Albums',
};
const TYPE_ORDER = Object.keys(TYPE_LABELS);
const HIDDEN_FIELDS = new Set(['key', 'theme', 'albumIds', 'original', 'display', 'thumb', 'attachments']);

const humanize = (k: string) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());

function formatValue(v: unknown): string {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v) && v.every((x) => typeof x !== 'object')) return v.join(', ');
  const json = JSON.stringify(v, null, 1).replace(/\n\s*/g, ' ');
  return json.length > 600 ? `${json.slice(0, 600)}…` : json;
}

function titleOf(item: VaultItem): string {
  const d = (item.data ?? {}) as Record<string, unknown>;
  for (const k of ['title', 'nickname', 'name', 'person', 'issuer', 'bankName', 'label', 'site']) {
    if (typeof d[k] === 'string' && d[k]) return d[k] as string;
  }
  return TYPE_LABELS[item.type] ?? item.type;
}

interface FileRef {
  file: string;
  mime: string;
}

/** Decrypts one file on demand and shows it (images inline; PDFs open in a tab). */
function SecureFile({
  vault,
  fileKey,
  ref,
  label,
}: {
  vault: DecryptedVault;
  fileKey: string;
  ref: FileRef;
  label: string;
}) {
  const [uri, setUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => void (uri && URL.revokeObjectURL(uri)), [uri]);

  const load = async () => {
    setBusy(true);
    try {
      const bytes = await vault.readFile(ref.file, fileKey);
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: ref.mime }));
      if (ref.mime.startsWith('image/')) setUri(url);
      else window.open(url, '_blank', 'noopener');
    } catch {
      toast('Couldn’t open that file');
    } finally {
      setBusy(false);
    }
  };

  if (uri) return <Image source={{ uri }} style={styles.thumb} contentFit="cover" />;
  return <Button label={busy ? '…' : label} variant="secondary" onPress={() => void load()} />;
}

function ItemCard({ item, vault }: { item: VaultItem; vault: DecryptedVault }) {
  const d = (item.data ?? {}) as Record<string, unknown>;
  const rows = Object.entries(d)
    .filter(([k]) => !HIDDEN_FIELDS.has(k))
    .map(
      ([k, v]) =>
        [
          humanize(k),
          /At$/.test(k) && typeof v === 'number' && v > 1e11
            ? when(new Date(v).toISOString())
            : formatValue(v),
        ] as const,
    )
    .filter(([, v]) => v);
  const files: { key: string; ref: FileRef; label: string }[] = [];
  if (item.type === 'photo' && typeof d.key === 'string') {
    const thumb = d.thumb as FileRef | undefined;
    const display = d.display as FileRef | undefined;
    const original = d.original as FileRef | undefined;
    const pick = d.kind === 'video' ? (thumb ?? original) : (display ?? thumb);
    if (pick) files.push({ key: d.key, ref: pick, label: d.kind === 'video' ? 'View poster' : 'View photo' });
  }
  if (Array.isArray(d.attachments)) {
    for (const a of d.attachments as {
      key: string;
      kind: string;
      side: string;
      original: FileRef;
      display: FileRef | null;
    }[]) {
      files.push({ key: a.key, ref: a.display ?? a.original, label: `${humanize(a.side)} (${a.kind})` });
    }
  }
  return (
    <GlassCard padding={spacing.lg} radius={20} style={styles.item}>
      <Text variant="bodyStrong">{titleOf(item)}</Text>
      <Text variant="caption" tone="muted">
        Updated {when(new Date(item.updatedAt).toISOString())}
      </Text>
      {rows.map(([k, v]) => (
        <View key={k} style={styles.row}>
          <Text variant="caption" tone="muted" style={styles.rowKey}>
            {k}
          </Text>
          <Text variant="callout" style={styles.rowValue} selectable>
            {v}
          </Text>
        </View>
      ))}
      {files.length ? (
        <View style={styles.files}>
          {files.map((f) => (
            <SecureFile key={f.ref.file} vault={vault} fileKey={f.key} ref={f.ref} label={f.label} />
          ))}
        </View>
      ) : null}
    </GlassCard>
  );
}

function VaultView({
  session,
  user,
  onBack,
}: {
  session: AdminSession;
  user: AdminUser;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const [vault, setVault] = useState<DecryptedVault | null | 'loading'>('loading');
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    let live = true;
    adminOpenVault(session, user.id)
      .then((v) => live && setVault(v))
      .catch(() => live && setVault(null));
    return () => {
      live = false;
    };
  }, [session, user.id]);

  const groups = useMemo(() => {
    if (!vault || vault === 'loading') return [];
    const by = new Map<string, VaultItem[]>();
    for (const it of vault.items) by.set(it.type, [...(by.get(it.type) ?? []), it]);
    return [...by.entries()].sort((a, b) => TYPE_ORDER.indexOf(a[0]) - TYPE_ORDER.indexOf(b[0]));
  }, [vault]);

  return (
    <>
      <Button label={t('admin.back')} variant="ghost" onPress={onBack} style={styles.backBtn} />
      <Text variant="display">{user.username}</Text>
      <Text variant="callout" tone="secondary" style={styles.sub}>
        {t('admin.joined', { when: when(user.createdAt) })} ·{' '}
        {t('admin.lastSync', { when: when(user.lastSyncAt) })} · {formatBytes(user.bytes)}
      </Text>
      {vault === 'loading' ? (
        <Text variant="callout" tone="muted">
          {t('admin.decrypting')}
        </Text>
      ) : !vault || !vault.items.length ? (
        <Text variant="callout" tone="muted">
          {t('admin.empty')}
        </Text>
      ) : (
        groups.map(([type, items]) => (
          <View key={type} style={styles.group}>
            <Text variant="overline" tone="muted">
              {TYPE_LABELS[type] ?? type} · {items.length}
            </Text>
            {items.map((it) => (
              <ItemCard key={it.id} item={it} vault={vault} />
            ))}
          </View>
        ))
      )}
      <Button
        label={t('admin.deleteUser')}
        icon={Trash2}
        variant="danger"
        onPress={() => setConfirm(true)}
        style={styles.backBtn}
      />
      <ConfirmDialog
        visible={confirm}
        icon={Trash2}
        gradient="medical"
        destructive
        title={t('admin.deleteTitle', { name: user.username })}
        body={t('admin.deleteBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          void adminDeleteUser(session, user.id).then(onBack);
        }}
      />
    </>
  );
}

function SignIn({ setup, onSession }: { setup: boolean; onSession: (s: AdminSession) => void }) {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = setup
    ? code.length > 0 && password.length >= MIN_ADMIN_PASSWORD && confirm === password
    : password.length > 0;

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      onSession(setup ? await adminSetup(code.trim(), password) : await adminLogin(password));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <GlassCard variant="strong" padding={spacing.xl} style={styles.card}>
      <View style={styles.head}>
        <GradientIcon icon={ShieldCheck} gradient="ids" size={44} />
        <Text variant="headline" style={styles.flex}>
          {setup ? t('admin.setupTitle') : t('admin.loginTitle')}
        </Text>
      </View>
      {setup ? (
        <Text variant="callout" tone="secondary">
          {t('admin.setupBody')}
        </Text>
      ) : null}
      {setup ? (
        <TextField
          label={t('admin.setupCode')}
          hint={t('admin.setupCodeHint')}
          value={code}
          onChangeText={setCode}
          autoCapitalize="none"
        />
      ) : null}
      <TextField
        label={t('admin.password')}
        hint={setup ? t('admin.passwordHint', { n: MIN_ADMIN_PASSWORD }) : undefined}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete={setup ? 'new-password' : 'current-password'}
        onSubmitEditing={() => ready && void go()}
      />
      {setup ? (
        <TextField
          label={t('admin.passwordConfirm')}
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry
          autoCapitalize="none"
        />
      ) : null}
      {error ? (
        <Text variant="callout" tone="danger">
          {error}
        </Text>
      ) : null}
      <Button
        label={busy ? t('admin.working') : setup ? t('admin.setupGo') : t('admin.loginGo')}
        icon={Lock}
        size="lg"
        fullWidth
        loading={busy}
        disabled={!ready || busy}
        onPress={() => void go()}
      />
    </GlassCard>
  );
}

/** The admin page: every friend's cloud copy, decrypted only in this browser. */
export default function AdminScreen() {
  const { t } = useTranslation();
  const [setUp, setSetUp] = useState<boolean | null>(null);
  const [session, setSession] = useState<AdminSession | null>(null);
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [open, setOpen] = useState<AdminUser | null>(null);
  const [fingerprint, setFingerprint] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    void adminIsSetUp()
      .then(setSetUp)
      .catch(() => setSetUp(false));
  }, []);

  useEffect(() => {
    if (!session || open) return;
    void adminUsers(session)
      .then(setUsers)
      .catch(() => setSession(null));
    void cloudJson<{ adminPublicKey: string | null }>('GET', 'config').then(
      (c) => c.adminPublicKey && setFingerprint(adminFingerprint(c.adminPublicKey)),
    );
  }, [session, open]);

  // The admin private key only lives in this tab's memory.
  useEffect(() => () => void (session && wipe(session.secretKey)), [session]);

  const signOut = () => {
    if (session) void cloudJson('POST', 'admin/logout', { token: session.token }).catch(() => {});
    setSession(null);
    setUsers(null);
    setOpen(null);
  };

  if (Platform.OS !== 'web') {
    return (
      <Screen back title={t('admin.title')}>
        <Text variant="callout" tone="secondary">
          {t('admin.webOnly')}
        </Text>
      </Screen>
    );
  }

  return (
    <Screen
      title={open ? undefined : t('admin.title')}
      subtitle={open ? undefined : t('admin.subtitle')}
      headerRight={
        session ? <Button label={t('admin.signOut')} icon={Lock} variant="ghost" onPress={signOut} /> : null
      }
    >
      {setUp === null ? null : !session ? (
        <FadeIn index={1}>
          <SignIn
            setup={!setUp}
            onSession={(s) => {
              setSetUp(true);
              setSession(s);
            }}
          />
          <Button label="My Wallet" variant="ghost" onPress={() => router.replace('/')} />
        </FadeIn>
      ) : open ? (
        <VaultView session={session} user={open} onBack={() => setOpen(null)} />
      ) : (
        <FadeIn index={1}>
          <View style={styles.head}>
            <Users size={18} color={colors.textSecondary} />
            <Text variant="bodyStrong">{t('admin.users', { count: users?.length ?? 0 })}</Text>
            {fingerprint ? (
              <Text variant="caption" tone="muted" style={styles.fp}>
                {t('admin.fingerprint')}: {fingerprint}
              </Text>
            ) : null}
          </View>
          {users && !users.length ? (
            <Text variant="callout" tone="muted" style={styles.sub}>
              {t('admin.noUsers')}
            </Text>
          ) : null}
          {users?.map((u) => (
            <PressableScale
              key={u.id}
              onPress={() => setOpen(u)}
              accessibilityLabel={u.username}
              style={styles.userRow}
            >
              <GlassCard padding={spacing.lg} radius={20} style={styles.userCard}>
                <View style={styles.flex}>
                  <Text variant="bodyStrong">{u.username}</Text>
                  <Text variant="caption" tone="muted">
                    {t('admin.lastSync', { when: when(u.lastSyncAt) })} · {u.items} items ·{' '}
                    {t('admin.fileCount', { count: u.files })} · {formatBytes(u.bytes)}
                  </Text>
                </View>
                <ChevronRight size={18} color={colors.textMuted} />
              </GlassCard>
            </PressableScale>
          ))}
        </FadeIn>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.md, marginBottom: spacing.lg },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flexWrap: 'wrap',
    marginBottom: spacing.md,
  },
  fp: { marginLeft: 'auto' },
  sub: { marginBottom: spacing.lg },
  userRow: { marginBottom: spacing.sm, borderRadius: 20 },
  userCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  group: { gap: spacing.sm, marginBottom: spacing.xl },
  item: { gap: 6 },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  rowKey: { width: 120, paddingTop: 2 },
  rowValue: { flex: 1 },
  files: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  thumb: { width: 160, height: 160, borderRadius: radii.lg, backgroundColor: colors.hairline },
  backBtn: { alignSelf: 'flex-start', marginBottom: spacing.md },
});
