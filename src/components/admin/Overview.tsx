import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import type { Analytics } from '@/features/cloud/admin';
import { spacing } from '@/theme';

import { BarList, ChartCard, ColumnChart, DataTable, LineChart, StatTile } from './charts';
import { eventLabel, fmtBytes, fmtDate, fmtDay, fmtDuration, fmtInt, screenLabel } from './format';

const PLATFORM: Record<string, string> = { ios: 'iPhone (app)', android: 'Android (app)', web: 'Web app' };

export function Overview({ data }: { data: Analytics }) {
  const { totals, daily } = data;
  const signups = daily.reduce((n, d) => n + d.signups, 0);
  const hours = Array.from({ length: 24 }, (_, h) => ({
    key: String(h),
    value: data.hours.find((x) => x.hour === h)?.events ?? 0,
    label: `${String(h).padStart(2, '0')}:00–${String(h).padStart(2, '0')}:59 (server time)`,
    tick: h % 6 === 0 ? `${String(h).padStart(2, '0')}:00` : undefined,
  }));

  return (
    <View style={styles.wrap}>
      <View style={styles.tiles}>
        <StatTile
          label="People"
          value={fmtInt(totals.users)}
          note={`${signups} joined in ${data.days} days · ${totals.withVault} syncing`}
          trend={daily.map((d) => d.signups)}
        />
        <StatTile
          label="Active today"
          value={fmtInt(totals.active1)}
          note={`7 days ${totals.active7} · 30 days ${totals.active30}`}
          trend={daily.map((d) => d.active)}
        />
        <StatTile
          label="Sessions"
          value={fmtInt(totals.sessions)}
          note={`Typical ${fmtDuration(totals.medianSessionSec)} · avg ${fmtDuration(totals.avgSessionSec)}`}
          trend={daily.map((d) => d.sessions)}
        />
        <StatTile
          label="Stored in the cloud"
          value={fmtBytes(totals.bytes)}
          note={`${fmtInt(totals.items)} items · ${fmtInt(totals.files)} files · ${totals.devices} devices`}
        />
        <StatTile
          label="Errors"
          value={fmtInt(totals.errors)}
          note={`${fmtInt(totals.events)} events in ${data.days} days`}
          trend={daily.map((d) => d.errors)}
        />
      </View>

      <View style={styles.grid}>
        <ChartCard
          wide
          title="Daily active people"
          subtitle={`People who opened My Wallet each day, last ${data.days} days`}
          table={{
            columns: ['Day', 'Active', 'Sessions', 'Events'],
            rows: daily.map((d) => [d.day, d.active, d.sessions, d.events]),
          }}
        >
          <LineChart
            label="Daily active people"
            data={daily.map((d) => ({ x: d.day, y: d.active, xLabel: fmtDay(d.day) }))}
            format={fmtInt}
            height={220}
          />
        </ChartCard>

        <ChartCard
          title="Sessions per day"
          subtitle="A session ends after 30 minutes away"
          table={{ columns: ['Day', 'Sessions'], rows: daily.map((d) => [d.day, d.sessions]) }}
        >
          <ColumnChart
            label="Sessions per day"
            data={daily.map((d) => ({ key: d.day, value: d.sessions, label: fmtDay(d.day) }))}
            format={fmtInt}
          />
        </ChartCard>

        <ChartCard
          title="When people use it"
          subtitle="Events by hour of day"
          table={{
            columns: ['Hour', 'Events'],
            rows: hours.map((h) => [`${h.key.padStart(2, '0')}:00`, h.value]),
          }}
        >
          <ColumnChart label="Events by hour of day" data={hours} format={fmtInt} labelEvery={1} />
        </ChartCard>

        <ChartCard title="Top screens" subtitle="Screen views (people)">
          <BarList
            rows={data.screens.map((s) => ({
              label: screenLabel(s.screen),
              value: s.views,
              note: `${s.users} people`,
            }))}
            format={fmtInt}
          />
        </ChartCard>

        <ChartCard title="Features used" subtitle="Times used (people)">
          <BarList
            rows={data.features.map((f) => ({
              label: eventLabel(f.name),
              value: f.count,
              note: `${f.users} people`,
            }))}
            format={fmtInt}
          />
        </ChartCard>

        <ChartCard title="Platforms" subtitle="People per platform">
          <BarList
            rows={data.platforms.map((p) => ({
              label: PLATFORM[p.label] ?? p.label,
              value: p.users,
              note: `${p.devices} devices`,
            }))}
            format={fmtInt}
          />
        </ChartCard>

        <ChartCard title="Systems" subtitle="People per OS version">
          <BarList rows={data.systems.map((p) => ({ label: p.label, value: p.users }))} format={fmtInt} />
        </ChartCard>

        <ChartCard title="Browsers" subtitle="Web app and home-screen app">
          <BarList rows={data.browsers.map((p) => ({ label: p.label, value: p.users }))} format={fmtInt} />
        </ChartCard>

        <ChartCard title="App versions" subtitle="People on each version">
          <BarList rows={data.versions.map((p) => ({ label: p.label, value: p.users }))} format={fmtInt} />
        </ChartCard>

        <ChartCard title="Sync health" subtitle={`Cloud copy uploads, last ${data.days} days`}>
          <View style={styles.tiles}>
            <StatTile label="Syncs" value={fmtInt(data.sync.runs)} note="finished uploads" />
            <StatTile
              label="Failed"
              value={fmtInt(data.sync.failures)}
              note={
                data.sync.runs + data.sync.failures
                  ? `${Math.round((data.sync.failures / (data.sync.runs + data.sync.failures)) * 100)}% of attempts`
                  : '—'
              }
            />
            <StatTile
              label="Uploaded"
              value={fmtBytes(data.sync.bytes)}
              note={`avg ${Math.round(data.sync.avgMs)} ms per sync`}
            />
          </View>
        </ChartCard>

        {data.ai ? (
          <ChartCard
            wide
            title="AI"
            subtitle={`Smart scan and Ask My Wallet on Claude Sonnet 5.5, last ${data.days} days. An estimate at list prices; the Anthropic Console has the real bill.`}
          >
            <View style={styles.tiles}>
              <StatTile label="Spend" value={fmtUsd(data.ai.costUsd)} note={`${fmtInt(data.ai.requests)} AI calls`} />
              <StatTile
                label="People using it"
                value={fmtInt(data.ai.users)}
                note={`${fmtInt(data.ai.enabled)} turned it on`}
              />
              {(['scan', 'ask'] as const).map((f) => {
                const row = data.ai?.features.find((x) => x.feature === f);
                return (
                  <StatTile
                    key={f}
                    label={f === 'scan' ? 'Smart scan' : 'Ask My Wallet'}
                    value={fmtInt(row?.requests ?? 0)}
                    note={fmtUsd(row?.costUsd ?? 0)}
                  />
                );
              })}
            </View>
            {data.ai.people.length ? (
              <DataTable
                columns={['Who', 'AI calls', 'Spend']}
                rows={data.ai.people.map((p) => [p.name ?? p.email ?? '—', fmtInt(p.requests), fmtUsd(p.costUsd)])}
              />
            ) : null}
          </ChartCard>
        ) : null}

        <ChartCard wide title="Recent errors" subtitle="App errors and failed syncs, newest first">
          {data.errors.length ? (
            <DataTable
              columns={['When', 'Who', 'What', 'Screen']}
              rows={data.errors.map((e) => [
                fmtDate(e.at),
                e.name ?? e.email ?? '—',
                String((e.props as { message?: string } | null)?.message ?? '—'),
                e.screen ? screenLabel(e.screen) : '—',
              ])}
            />
          ) : (
            <Text variant="callout" tone="muted">
              No errors. Nice.
            </Text>
          )}
        </ChartCard>
      </View>
    </View>
  );
}

/** Dollars, with tiny amounts shown as "under a cent". */
const fmtUsd = (n: number) => (n > 0 && n < 0.01 ? '<$0.01' : `$${n.toFixed(2)}`);

const styles = StyleSheet.create({
  wrap: { gap: spacing.xl },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
});
