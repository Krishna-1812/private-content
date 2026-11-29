import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import type { DecryptedVault, Person } from '@/features/cloud/admin';
import type { VaultItem } from '@/features/vault/repository';
import { colors, fonts, radii, spacing } from '@/theme';

import { BarList, ChartCard } from './charts';
import { TYPE_LABELS, fmtInt } from './format';
import { SearchField } from './People';
import { ItemCard, searchText } from './VaultItems';

interface Row {
  item: VaultItem;
  owner: Person;
  vault: DecryptedVault;
}

/** Every friend's vault, decrypted in this browser: totals by type, search, and every record. */
export function DataExplorer({
  people,
  openVault,
}: {
  people: Person[];
  openVault: (id: string) => Promise<DecryptedVault | null>;
}) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [done, setDone] = useState(0);
  const [q, setQ] = useState('');
  const [type, setType] = useState<string | null>(null);
  const withVault = useMemo(() => people.filter((p) => p.hasVault), [people]);

  useEffect(() => {
    let live = true;
    void (async () => {
      const out: Row[] = [];
      for (const p of withVault) {
        const vault = await openVault(p.id).catch(() => null);
        if (vault) for (const item of vault.items) out.push({ item, owner: p, vault });
        if (!live) return;
        setDone((n) => n + 1);
      }
      if (live) setRows(out);
    })();
    return () => {
      live = false;
    };
  }, [withVault, openVault]);

  const byType = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) m.set(r.item.type, (m.get(r.item.type) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [rows]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (rows ?? [])
      .filter(
        (r) =>
          (!type || r.item.type === type) &&
          (!s ||
            searchText(r.item).includes(s) ||
            `${r.owner.name} ${r.owner.email}`.toLowerCase().includes(s)),
      )
      .sort((a, b) => b.item.updatedAt - a.item.updatedAt)
      .slice(0, 200);
  }, [rows, q, type]);

  if (!rows)
    return (
      <Text variant="callout" tone="muted">
        Decrypting vaults in this browser… {done} / {withVault.length}
      </Text>
    );

  return (
    <View style={styles.wrap}>
      <View style={styles.grid}>
        <ChartCard
          title="Everything stored"
          subtitle={`${fmtInt(rows.length)} records across ${withVault.length} people`}
        >
          <BarList
            rows={byType.map(([t, n]) => ({ label: TYPE_LABELS[t] ?? t, value: n }))}
            format={fmtInt}
          />
        </ChartCard>
        <ChartCard title="Records per person" subtitle="Largest first">
          <BarList
            rows={withVault
              .map((p) => ({
                label: p.name ?? p.email ?? '—',
                value: rows.filter((r) => r.owner.id === p.id).length,
              }))
              .sort((a, b) => b.value - a.value)}
            format={fmtInt}
          />
        </ChartCard>
      </View>

      <SearchField value={q} onChange={setQ} placeholder="Search every record (names, numbers, notes…)" />
      <View style={styles.filters} accessibilityRole="radiogroup">
        {[null, ...byType.map(([t]) => t)].map((t) => (
          <Pressable
            key={t ?? 'all'}
            accessibilityRole="radio"
            accessibilityState={{ selected: type === t }}
            onPress={() => setType(t)}
            style={[styles.filter, type === t && styles.filterOn]}
          >
            <Text variant="caption" style={[styles.filterText, type === t && styles.filterTextOn]}>
              {t ? (TYPE_LABELS[t] ?? t) : 'All'}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text variant="caption" tone="muted">
        {shown.length === 200 ? 'Showing the latest 200 matches' : `${shown.length} records`}
      </Text>
      <View style={styles.grid}>
        {shown.map((r) => (
          <ItemCard
            key={`${r.owner.id}|${r.item.id}`}
            item={r.item}
            vault={r.vault}
            owner={r.owner.name ?? r.owner.email ?? undefined}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filter: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  filterOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  filterText: { fontFamily: fonts.semibold },
  filterTextOn: { color: colors.onInk },
});
