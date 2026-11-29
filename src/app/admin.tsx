import { router } from 'expo-router';
import { Lock, LogIn, RefreshCw, RotateCcw, ShieldCheck } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DataExplorer } from '@/components/admin/DataExplorer';
import { Overview } from '@/components/admin/Overview';
import { People } from '@/components/admin/People';
import { PersonView } from '@/components/admin/PersonView';
import {
  AuroraBackground,
  Button,
  ConfirmDialog,
  GlassCard,
  GradientIcon,
  SegmentedControl,
  Text,
  TextField,
} from '@/components/ui';
import {
  adminAnalytics,
  adminGoogle,
  adminMoveKey,
  adminOpenVault,
  adminStartOver,
  type AdminSession,
  type Analytics,
  type DecryptedVault,
  type Person,
} from '@/features/cloud/admin';
import { CloudError, cloudJson } from '@/features/cloud/api';
import { adminFingerprint } from '@/features/cloud/keys';
import { wipe } from '@/features/security/crypto/bytes';
import { colors, fonts, radii, spacing } from '@/theme';

type Tab = 'overview' | 'people' | 'data';
const RANGES = [7, 30, 90] as const;

function SignIn({ onSession }: { onSession: (s: AdminSession, email: string) => void }) {
  const [pending, setPending] = useState<{ googleToken: string; email: string } | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const google = () =>
    run(async () => {
      const res = await adminGoogle();
      if ('session' in res) onSession(res.session, res.email);
      else setPending({ googleToken: res.googleToken, email: res.email });
    });

  const move = () =>
    pending &&
    password &&
    run(async () => onSession(await adminMoveKey(pending.googleToken, password), pending.email));

  return (
    <GlassCard variant="strong" padding={spacing.xxl} radius={28} style={styles.signIn}>
      <View style={styles.row}>
        <GradientIcon icon={ShieldCheck} gradient="ids" size={48} />
        <View style={styles.flex}>
          <Text variant="title">Admin sign in</Text>
          <Text variant="caption" tone="muted">
            {pending ? `Signed in as ${pending.email}` : 'With your admin Google account'}
          </Text>
        </View>
      </View>
      {!pending ? (
        <Button
          label={busy ? 'Waiting for Google…' : 'Continue with Google'}
          icon={LogIn}
          size="lg"
          fullWidth
          loading={busy}
          disabled={busy}
          onPress={() => void google()}
        />
      ) : (
        <>
          <Text variant="callout" tone="secondary">
            One last time: enter the admin password you chose earlier. After this, your Google account is
            enough.
          </Text>
          <TextField
            label="Admin password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            onSubmitEditing={() => void move()}
          />
          <Button
            label={busy ? 'Unlocking… (a few seconds)' : 'Unlock'}
            icon={Lock}
            size="lg"
            fullWidth
            loading={busy}
            disabled={!password || busy}
            onPress={() => void move()}
          />
          <Button
            label="I don’t remember it"
            variant="ghost"
            fullWidth
            disabled={busy}
            onPress={() => setConfirmReset(true)}
          />
        </>
      )}
      {error ? (
        <Text variant="callout" tone="danger">
          {error}
        </Text>
      ) : null}
      <ConfirmDialog
        visible={confirmReset}
        icon={RotateCcw}
        gradient="notes"
        title="Start over with a new admin key?"
        body="Your friends’ vaults stay safe. Each one appears here again the next time its owner opens My Wallet."
        confirmLabel="Start over"
        cancelLabel="Cancel"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          const p = pending;
          if (p) void run(async () => onSession(await adminStartOver(p.googleToken), p.email));
        }}
      />
    </GlassCard>
  );
}

/** The admin analytics page: everyone, everything, decrypted only in this browser. */
export default function AdminScreen() {
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [email, setEmail] = useState('');
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  const [data, setData] = useState<Analytics | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [days, setDays] = useState<number>(30);
  const [person, setPerson] = useState<Person | null>(null);
  const [loading, setLoading] = useState(false);
  const vaults = useRef(new Map<string, Promise<DecryptedVault | null>>());

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    void cloudJson<{ adminPublicKey: string | null }>('GET', 'config')
      .then((c) => c.adminPublicKey && setFingerprint(adminFingerprint(c.adminPublicKey)))
      .catch(() => {});
  }, []);

  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!session) return;
    let live = true;
    void adminAnalytics(session, days)
      .then((d) => live && setData(d))
      .catch((e) => {
        if (!live) return;
        if (e instanceof CloudError && e.status === 401) setSession(null);
        else setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [session, days, refreshKey]);
  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    setRefreshKey((k) => k + 1);
  }, []);

  const openVault = useCallback(
    (id: string) => {
      if (!session) return Promise.resolve(null);
      let p = vaults.current.get(id);
      if (!p) {
        p = adminOpenVault(session, id);
        vaults.current.set(id, p);
      }
      return p;
    },
    [session],
  );

  // The admin private key and decrypted vaults only live in this tab's memory.
  useEffect(
    () => () => {
      if (session) wipe(session.secretKey);
      vaults.current.clear();
    },
    [session],
  );

  const lockAdmin = () => {
    if (session) void cloudJson('POST', 'admin/logout', { token: session.token }).catch(() => {});
    setSession(null);
    setData(null);
    setPerson(null);
  };

  if (Platform.OS !== 'web') {
    return (
      <View style={[styles.root, styles.center]}>
        <Text variant="callout" tone="secondary">
          Open the admin page on a computer: your My Wallet website, then /admin.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + spacing.xl }]}>
        <View style={styles.container}>
          <View style={styles.header}>
            <View style={styles.flex}>
              <Text style={styles.brand}>My Wallet · Admin</Text>
              <Text variant="callout" tone="secondary">
                {session ? `Signed in as ${email}` : 'Everyone, everything, decrypted only in this browser'}
                {fingerprint ? `  ·  Admin key ${fingerprint}` : ''}
              </Text>
            </View>
            {session ? (
              <View style={styles.row}>
                <Button
                  label={loading ? 'Refreshing…' : 'Refresh'}
                  icon={RefreshCw}
                  variant="secondary"
                  onPress={load}
                />
                <Button label="Lock" icon={Lock} variant="ghost" onPress={lockAdmin} />
              </View>
            ) : null}
          </View>

          {!session ? (
            <>
              <SignIn
                onSession={(s, e) => {
                  setEmail(e);
                  setSession(s);
                }}
              />
              <Button
                label="Back to My Wallet"
                variant="ghost"
                onPress={() => router.replace('/')}
                style={styles.start}
              />
            </>
          ) : (
            <>
              {/* One filter row above everything it scopes. */}
              <View style={styles.filters}>
                <SegmentedControl
                  segments={[
                    { value: 'overview', label: 'Overview' },
                    { value: 'people', label: `People${data ? ` · ${data.people.length}` : ''}` },
                    { value: 'data', label: 'Data' },
                  ]}
                  value={tab}
                  onChange={(v) => {
                    setTab(v);
                    setPerson(null);
                  }}
                  style={styles.tabs}
                />
                <View style={styles.ranges} accessibilityRole="radiogroup" accessibilityLabel="Date range">
                  {RANGES.map((r) => (
                    <Pressable
                      key={r}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: days === r }}
                      onPress={() => setDays(r)}
                      style={[styles.range, days === r && styles.rangeOn]}
                    >
                      <Text variant="caption" style={[styles.rangeText, days === r && styles.rangeTextOn]}>
                        Last {r} days
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {error ? (
                <Text variant="callout" tone="danger">
                  {error}
                </Text>
              ) : null}
              {!data ? (
                <Text variant="callout" tone="muted">
                  Loading…
                </Text>
              ) : person ? (
                <PersonView
                  session={session}
                  person={person}
                  days={days}
                  openVault={openVault}
                  onBack={() => {
                    setPerson(null);
                    vaults.current.delete(person.id);
                    load();
                  }}
                />
              ) : tab === 'overview' ? (
                <Overview data={data} />
              ) : tab === 'people' ? (
                <People people={data.people} onOpen={setPerson} />
              ) : (
                <DataExplorer people={data.people} openVault={openVault} />
              )}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  center: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  page: { paddingHorizontal: spacing.lg, paddingBottom: 80 },
  container: { width: '100%', maxWidth: 1240, alignSelf: 'center', gap: spacing.xl },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, flexWrap: 'wrap' },
  brand: {
    fontFamily: fonts.displayHeavy,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -1,
    color: colors.text,
  },
  signIn: { gap: spacing.lg, maxWidth: 520, width: '100%', alignSelf: 'center' },
  start: { alignSelf: 'center' },
  filters: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, flexWrap: 'wrap' },
  tabs: { width: 380, maxWidth: '100%' },
  ranges: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  range: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  rangeOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  rangeText: { fontFamily: fonts.semibold },
  rangeTextOn: { color: colors.onInk },
});
