import { ChevronRight, Search } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Avatar } from '@/components/cloud/Avatar';
import { GlassCard, PressableScale, Text } from '@/components/ui';
import type { Person } from '@/features/cloud/admin';
import { colors, fonts, radii, spacing } from '@/theme';

import { fmtAgo, fmtBytes, fmtDate } from './format';

const PLATFORM: Record<string, string> = { ios: 'iPhone', android: 'Android', web: 'Web' };

export function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <View style={styles.search}>
      <Search size={17} color={colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={placeholder}
        style={styles.searchInput}
      />
    </View>
  );
}

/** Everyone who signed in with Google, most recently active first. */
export function People({ people, onOpen }: { people: Person[]; onOpen: (p: Person) => void }) {
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? people.filter((p) => `${p.name ?? ''} ${p.email ?? ''}`.toLowerCase().includes(s)) : people;
  }, [people, q]);

  return (
    <View style={styles.wrap}>
      <SearchField value={q} onChange={setQ} placeholder="Search people by name or email" />
      {!shown.length ? (
        <Text variant="callout" tone="muted">
          {people.length ? 'No one matches that.' : 'No one has signed in yet.'}
        </Text>
      ) : null}
      <View style={styles.grid}>
        {shown.map((p) => (
          <PressableScale
            key={p.id}
            onPress={() => onOpen(p)}
            scaleTo={0.98}
            accessibilityLabel={`${p.name ?? p.email}, last seen ${fmtAgo(p.lastSeenAt)}`}
            style={styles.cell}
          >
            <GlassCard padding={spacing.lg} radius={22} style={styles.card}>
              <View style={styles.head}>
                <Avatar uri={p.picture} name={p.name ?? p.email} size={48} />
                <View style={styles.flex}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {p.name ?? p.email ?? 'Unknown'}
                  </Text>
                  <Text variant="caption" tone="muted" numberOfLines={1}>
                    {p.email}
                  </Text>
                </View>
                <ChevronRight size={18} color={colors.textMuted} />
              </View>
              <View style={styles.stats}>
                <Stat label="Last seen" value={fmtAgo(p.lastSeenAt)} />
                <Stat label="Sessions" value={String(p.sessions)} />
                <Stat label="Stored" value={fmtBytes(p.bytes)} />
              </View>
              <View style={styles.chips}>
                {p.platforms.map((pl) => (
                  <View key={pl} style={styles.chip}>
                    <Text variant="caption" tone="secondary">
                      {PLATFORM[pl] ?? pl}
                    </Text>
                  </View>
                ))}
                <View style={styles.chip}>
                  <Text variant="caption" tone="secondary">
                    {p.items} items · {p.files} files
                  </Text>
                </View>
                {!p.consentAt ? (
                  <View style={[styles.chip, styles.warn]}>
                    <Text variant="caption" tone="secondary">
                      Hasn’t agreed yet
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text variant="caption" tone="muted">
                Joined {fmtDate(p.createdAt)}
              </Text>
            </GlassCard>
          </PressableScale>
        ))}
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.flex}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant="bodyStrong" numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  flex: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  cell: { flexGrow: 1, flexBasis: 320, minWidth: 280, borderRadius: 22 },
  card: { gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stats: { flexDirection: 'row', gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.hairline,
  },
  warn: { backgroundColor: 'rgba(169,122,66,0.16)' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 46,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
    maxWidth: 480,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.text,
    outlineStyle: 'none',
  } as object,
});
