import { router } from 'expo-router';
import { Lock, LogIn, RefreshCw, ShieldCheck } from 'lucide-react-native';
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
  GlassCard,
  GradientIcon,
  SegmentedControl,
  Text,
  TextField,
} from '@/components/ui';
import {
  adminAnalytics,
  adminGoogle,
  adminIsSetUp,
  adminLogin,
  adminOpenVault,
  adminSetup,
  type AdminSession,
  type Analytics,
  type DecryptedVault,
  type Person,
} from '@/features/cloud/admin';
import { CloudError, cloudJson } from '@/features/cloud/api';
import { MIN_ADMIN_PASSWORD, adminFingerprint } from '@/features/cloud/keys';
import { wipe } from '@/features/security/crypto/bytes';
import { colors, fonts, radii, spacing } from '@/theme';

type Tab = 'overview' | 'people' | 'data';
const RANGES = [7, 30, 90] as const;

function SignIn({
  setUp,
  onSession,
}: {
  setUp: boolean;
  onSession: (s: AdminSession, email: string) => void;
}) {
  const [google, setGoogle] = useState<{ googleToken: string; email: string } | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = setUp
    ? password.length > 0
    : code.length > 0 && password.length >= MIN_ADMIN_PASSWORD && confirm === password;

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

  return (
    <GlassCard variant="strong" padding={spacing.xxl} radius={28} style={styles.signIn}>
      <View style={styles.row}>
        <GradientIcon icon={ShieldCheck} gradient="ids" size={48} />
        <View style={styles.flex}>
          <Text variant="title">{setUp ? 'Admin sign in' : 'Set up the admin key'}</Text>
          <Text variant="caption" tone="muted">
            {google ? `Step 2 of 2 · Signed in as ${google.email}` : 'Step 1 of 2 · Your Google account'}
          </Text>
        </View>
      </View>
      {!google ? (
        <Button
          label={busy ? 'Waiting for Google…' : 'Continue with Google'}
          icon={LogIn}
          size="lg"
          fullWidth
          loading={busy}
          disabled={busy}
          onPress={() => void run(async () => setGoogle(await adminGoogle()))}
        />
      ) : (
        <>
          {!setUp ? (
            <>
              <Text variant="callout" tone="secondary">
                This creates the key your friends’ vaults are sealed to. Only this password opens it, and it
                can’t be recovered. Keep it somewhere safe.
              </Text>
              <TextField
                label="Setup code"
                hint="ADMIN_SETUP_TOKEN on Railway"
                value={code}
                onChangeText={setCode}
                autoCapitalize="none"
              />
            </>
          ) : null}
          <TextField
            label="Admin password"
            hint={setUp ? undefined : `At least ${MIN_ADMIN_PASSWORD} characters`}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={setUp ? 'current-password' : 'new-password'}
            onSubmitEditing={() =>
              ready &&
              void run(async () =>
                onSession(
                  setUp
                    ? await adminLogin(google.googleToken, password)
                    : await adminSetup(google.googleToken, code.trim(), password),
                  google.email,
                ),
              )
            }
          />
          {!setUp ? (
            <TextField
              label="Repeat admin password"
              value={confirm}
              onChangeText={setConfirm}
              secureTextEntry
              autoCapitalize="none"
            />
          ) : null}
          <Button
            label={busy ? 'Unlocking… (a few seconds)' : setUp ? 'Unlock' : 'Create admin key'}
            icon={Lock}
            size="lg"
            fullWidth
            loading={busy}
            disabled={!ready || busy}
            onPress={() =>
              void run(async () =>
                onSession(
                  setUp
                    ? await adminLogin(google.googleToken, password)
                    : await adminSetup(google.googleToken, code.trim(), password),
                  google.email,
                ),
              )
            }
          />
        </>
      )}
      {error ? (
        <Text variant="callout" tone="danger">
          {error}
        </Text>
      ) : null}
    </GlassCard>
  );
}

/** The admin analytics page: everyone, everything, decrypted only in this browser. */
export default function AdminScreen() {
  const insets = useSafeAreaInsets();
  const [setUp, setSetUp] = useState<boolean | null>(null);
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
    void adminIsSetUp()
      .then(setSetUp)
      .catch(() => setSetUp(false));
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

          {setUp === null ? null : !session ? (
            <>
              <SignIn
                setUp={setUp}
                onSession={(s, e) => {
                  setSetUp(true);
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
