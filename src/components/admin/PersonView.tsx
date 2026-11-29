import { ArrowLeft, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/cloud/Avatar';
import { Button, ConfirmDialog, GlassCard, Text } from '@/components/ui';
import {
  adminDeleteUser,
  adminPersonActivity,
  type AdminSession,
  type DecryptedVault,
  type Person,
  type PersonActivity,
} from '@/features/cloud/admin';
import type { VaultItem } from '@/features/vault/repository';
import { colors, spacing } from '@/theme';

import { BarList, ChartCard, ColumnChart, DataTable, StatTile } from './charts';
import {
  TYPE_LABELS,
  eventLabel,
  fmtAgo,
  fmtBytes,
  fmtDate,
  fmtDay,
  fmtDuration,
  fmtInt,
  screenLabel,
} from './format';
import { ItemCard } from './VaultItems';

const TYPE_ORDER = Object.keys(TYPE_LABELS);

/** One friend: profile, usage, devices, timeline and their decrypted vault. */
export function PersonView({
  session,
  person,
  days,
  openVault,
  onBack,
}: {
  session: AdminSession;
  person: Person;
  days: number;
  openVault: (id: string) => Promise<DecryptedVault | null>;
  onBack: () => void;
}) {
  const [activity, setActivity] = useState<PersonActivity | null>(null);
  const [vault, setVault] = useState<DecryptedVault | null | 'loading'>('loading');
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    let live = true;
    void adminPersonActivity(session, person.id, days).then((a) => live && setActivity(a));
    void openVault(person.id)
      .then((v) => live && setVault(v))
      .catch(() => live && setVault(null));
    return () => {
      live = false;
    };
  }, [session, person.id, days, openVault]);

  const groups = useMemo(() => {
    if (!vault || vault === 'loading') return [];
    const by = new Map<string, VaultItem[]>();
    for (const it of vault.items) by.set(it.type, [...(by.get(it.type) ?? []), it]);
    return [...by.entries()].sort((a, b) => TYPE_ORDER.indexOf(a[0]) - TYPE_ORDER.indexOf(b[0]));
  }, [vault]);

  return (
    <View style={styles.wrap}>
      <Button label="All people" icon={ArrowLeft} variant="ghost" onPress={onBack} style={styles.back} />

      <GlassCard variant="strong" padding={spacing.xl} radius={26} style={styles.hero}>
        <Avatar uri={person.picture} name={person.name ?? person.email} size={72} />
        <View style={styles.flex}>
          <Text variant="display">{person.name ?? person.email}</Text>
          <Text variant="callout" tone="secondary" selectable>
            {person.email}
          </Text>
          <Text variant="caption" tone="muted" style={styles.meta}>
            Joined {fmtDate(person.createdAt)} · Agreed {fmtDate(person.consentAt)} · Last seen{' '}
            {fmtAgo(person.lastSeenAt)} · Last sync {fmtAgo(person.lastSyncAt)}
          </Text>
        </View>
      </GlassCard>

      <View style={styles.tiles}>
        <StatTile
          label={`Sessions (${days} days)`}
          value={fmtInt(activity?.sessions ?? person.sessions)}
          note={`avg ${fmtDuration(activity?.avgSessionSec ?? 0)}`}
          trend={activity?.daily.map((d) => d.sessions)}
        />
        <StatTile
          label="Events"
          value={fmtInt(person.events)}
          note="screens, features, syncs"
          trend={activity?.daily.map((d) => d.events)}
        />
        <StatTile
          label="Stored"
          value={fmtBytes(person.bytes)}
          note={`${person.items} items · ${person.files} files`}
        />
        <StatTile
          label="Devices"
          value={fmtInt(activity?.devices.length ?? 0)}
          note={
            activity?.devices[0]
              ? `latest: ${activity.devices[0].browser ?? activity.devices[0].model ?? activity.devices[0].platform}`
              : '—'
          }
        />
      </View>

      {activity ? (
        <View style={styles.grid}>
          <ChartCard
            wide
            title="Activity"
            subtitle={`Events per day, last ${days} days`}
            table={{
              columns: ['Day', 'Events', 'Sessions'],
              rows: activity.daily.map((d) => [d.day, d.events, d.sessions]),
            }}
          >
            <ColumnChart
              label="Events per day"
              data={activity.daily.map((d) => ({ key: d.day, value: d.events, label: fmtDay(d.day) }))}
              format={fmtInt}
            />
          </ChartCard>
          <ChartCard title="Features used">
            <BarList
              rows={activity.features.map((f) => ({ label: eventLabel(f.name), value: f.count }))}
              format={fmtInt}
            />
          </ChartCard>
          <ChartCard title="Screens">
            <BarList
              rows={activity.screens.map((s) => ({ label: screenLabel(s.screen), value: s.views }))}
              format={fmtInt}
            />
          </ChartCard>
          <ChartCard wide title="Devices">
            <DataTable
              columns={['Device', 'System', 'App', 'Screen · language', 'Last seen']}
              rows={activity.devices.map((d) => [
                d.browser ?? d.model ?? d.platform ?? '—',
                `${d.os ?? '—'} ${d.os_version ?? ''}`.trim(),
                d.app_version ?? '—',
                `${d.screen ?? '—'} · ${d.locale ?? '—'}`,
                fmtAgo(d.last_seen),
              ])}
            />
          </ChartCard>
          <ChartCard wide title="Timeline" subtitle="Latest 300 events, newest first">
            <View style={styles.timeline}>
              {activity.events.map((e, i) => (
                <View key={i} style={styles.event}>
                  <View style={styles.dot} />
                  <Text variant="caption" tone="muted" style={styles.when}>
                    {fmtDate(e.at)}
                  </Text>
                  <Text variant="callout" style={styles.flex} numberOfLines={2}>
                    {eventLabel(e.name)}
                    {e.name === 'screen_view' && e.screen ? `: ${screenLabel(e.screen)}` : ''}
                    {e.props && e.name !== 'screen_view'
                      ? `  ·  ${Object.entries(e.props)
                          .map(([k, v]) => `${k} ${String(v)}`)
                          .join(', ')}`
                      : ''}
                  </Text>
                </View>
              ))}
              {!activity.events.length ? (
                <Text variant="callout" tone="muted">
                  No activity yet.
                </Text>
              ) : null}
            </View>
          </ChartCard>
        </View>
      ) : (
        <Text variant="callout" tone="muted">
          Loading activity…
        </Text>
      )}

      <View style={styles.section}>
        <Text variant="title">Their vault</Text>
        <Text variant="caption" tone="muted">
          Decrypted in this browser with your admin key.
        </Text>
      </View>
      {vault === 'loading' ? (
        <Text variant="callout" tone="muted">
          Decrypting…
        </Text>
      ) : !vault || !vault.items.length ? (
        <Text variant="callout" tone="muted">
          Nothing synced yet.
        </Text>
      ) : (
        groups.map(([type, items]) => (
          <View key={type} style={styles.group}>
            <Text variant="overline" tone="muted">
              {TYPE_LABELS[type] ?? type} · {items.length}
            </Text>
            <View style={styles.grid}>
              {items.map((it) => (
                <ItemCard key={it.id} item={it} vault={vault} />
              ))}
            </View>
          </View>
        ))
      )}

      <Button
        label="Delete this person’s cloud copy"
        icon={Trash2}
        variant="danger"
        onPress={() => setConfirm(true)}
        style={styles.back}
      />
      <ConfirmDialog
        visible={confirm}
        icon={Trash2}
        gradient="medical"
        destructive
        title={`Delete ${person.name ?? person.email}’s cloud copy?`}
        body="Their account, cloud copy and usage history are erased. Their phone keeps its own vault."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          void adminDeleteUser(session, person.id).then(onBack);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xl },
  flex: { flex: 1 },
  back: { alignSelf: 'flex-start' },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl, flexWrap: 'wrap' },
  meta: { marginTop: spacing.sm },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  section: { gap: 2 },
  group: { gap: spacing.sm },
  timeline: { gap: 10 },
  event: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent, marginTop: 6 },
  when: { width: 150, paddingTop: 2 },
});
