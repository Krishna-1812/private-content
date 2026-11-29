import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, GlassCard, Text, toast } from '@/components/ui';
import type { DecryptedVault } from '@/features/cloud/admin';
import type { VaultItem } from '@/features/vault/repository';
import { colors, radii, spacing } from '@/theme';

import { TYPE_LABELS, fmtDate } from './format';

const HIDDEN_FIELDS = new Set(['key', 'theme', 'albumIds', 'original', 'display', 'thumb', 'attachments']);
const humanize = (k: string) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());

function formatValue(key: string, v: unknown): string {
  if (v === null || v === undefined || v === '') return '';
  if (/At$/.test(key) && typeof v === 'number' && v > 1e11) return fmtDate(v);
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (Array.isArray(v) && v.every((x) => typeof x !== 'object')) return v.join(', ');
  const json = JSON.stringify(v, null, 1).replace(/\n\s*/g, ' ');
  return json.length > 600 ? `${json.slice(0, 600)}…` : json;
}

export function titleOf(item: VaultItem): string {
  const d = (item.data ?? {}) as Record<string, unknown>;
  for (const k of ['title', 'nickname', 'name', 'person', 'issuer', 'bankName', 'label', 'site']) {
    if (typeof d[k] === 'string' && d[k]) return d[k] as string;
  }
  return TYPE_LABELS[item.type] ?? item.type;
}

/** All of an item's text, for searching. */
export const searchText = (item: VaultItem) =>
  `${item.type} ${JSON.stringify(item.data ?? {})}`.toLowerCase();

interface FileRef {
  file: string;
  mime: string;
}

/** Decrypts one file on demand: images inline, PDFs in a new tab. */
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

  if (uri)
    return <Image source={{ uri }} style={styles.thumb} contentFit="cover" accessibilityLabel={label} />;
  return <Button label={busy ? 'Decrypting…' : label} variant="secondary" onPress={() => void load()} />;
}

export function ItemCard({ item, vault, owner }: { item: VaultItem; vault: DecryptedVault; owner?: string }) {
  const d = (item.data ?? {}) as Record<string, unknown>;
  const rows = Object.entries(d)
    .filter(([k]) => !HIDDEN_FIELDS.has(k))
    .map(([k, v]) => [humanize(k), formatValue(k, v)] as const)
    .filter(([, v]) => v);
  const files: { key: string; ref: FileRef; label: string }[] = [];
  if (item.type === 'photo' && typeof d.key === 'string') {
    const pick = (d.kind === 'video' ? (d.thumb ?? d.original) : (d.display ?? d.thumb)) as
      FileRef | undefined;
    if (pick) files.push({ key: d.key, ref: pick, label: d.kind === 'video' ? 'View poster' : 'View photo' });
  }
  if (Array.isArray(d.attachments)) {
    for (const a of d.attachments as {
      key: string;
      kind: string;
      side: string;
      original: FileRef;
      display: FileRef | null;
    }[])
      files.push({ key: a.key, ref: a.display ?? a.original, label: `${humanize(a.side)} (${a.kind})` });
  }
  return (
    <GlassCard padding={spacing.lg} radius={20} style={styles.item}>
      <View style={styles.head}>
        <Text variant="bodyStrong" style={styles.flex} numberOfLines={1}>
          {titleOf(item)}
        </Text>
        <View style={styles.pill}>
          <Text variant="caption" tone="secondary">
            {TYPE_LABELS[item.type] ?? item.type}
          </Text>
        </View>
      </View>
      <Text variant="caption" tone="muted">
        {owner ? `${owner} · ` : ''}Updated {fmtDate(item.updatedAt)}
      </Text>
      {rows.map(([k, v]) => (
        <View key={k} style={styles.row}>
          <Text variant="caption" tone="muted" style={styles.rowKey}>
            {k}
          </Text>
          <Text variant="callout" style={styles.flex} selectable>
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  item: { gap: 6, flexGrow: 1, flexBasis: 360, minWidth: 280 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.hairline,
  },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  rowKey: { width: 120, paddingTop: 2 },
  files: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  thumb: { width: 180, height: 180, borderRadius: radii.lg, backgroundColor: colors.hairline },
});
