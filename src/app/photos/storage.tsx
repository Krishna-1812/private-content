import { Paths } from 'expo-file-system';
import { router } from 'expo-router';
import {
  HardDrive,
  Image as ImageIcon,
  ShieldCheck,
  Trash2,
  Video,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';

import { useMediaActions } from '@/components/photos/useMediaActions';
import { Button, FadeIn, GlassCard, GradientIcon, PressableScale, Screen, Text, Tint } from '@/components/ui';
import { getMediaStore } from '@/features/media/mediaStore';
import { formatBytes, libraryStats, selectTrash } from '@/features/photos/model';
import { useSession } from '@/features/security/session';
import { useItems } from '@/features/vault/items';
import { colors, spacing, type GradientName } from '@/theme';

const SEGMENTS: {
  key: 'photos' | 'videos' | 'trash';
  icon: LucideIcon;
  gradient: GradientName;
  colors: [string, string];
}[] = [
  { key: 'photos', icon: ImageIcon, gradient: 'photos', colors: ['#86698A', '#5C6F86'] },
  { key: 'videos', icon: Video, gradient: 'sky', colors: ['#5C6F86', '#5C6F86'] },
  { key: 'trash', icon: Trash2, gradient: 'notes', colors: ['#C9A66B', '#B98A6A'] },
];

function freeSpace(): number | null {
  if (Platform.OS === 'web') return null;
  try {
    return Paths.availableDiskSpace;
  } catch {
    return null;
  }
}

export default function StorageScreen() {
  const { t } = useTranslation();
  const items = useItems((s) => s.items);
  const vaultId = useSession((s) => s.session?.vaultId);
  const stats = useMemo(() => libraryStats(items), [items]);
  const trash = useMemo(() => selectTrash(items), [items]);
  const actions = useMediaActions('trash');
  const [onDisk, setOnDisk] = useState<number | null>(null);
  const [free] = useState(freeSpace);

  useEffect(() => {
    if (!vaultId) return;
    let live = true;
    void getMediaStore(vaultId)
      .then((s) => s.usage())
      .then((n) => live && setOnDisk(n))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [vaultId, items]);

  const total = Math.max(1, stats.total);

  return (
    <Screen world="photos" back title={t('photos.storage.title')} subtitle={t('photos.storage.subtitle')}>
      <FadeIn index={1}>
        <GlassCard variant="strong" style={styles.hero}>
          <Text variant="overline" tone="muted">
            {t('photos.storage.total')}
          </Text>
          <Text variant="hero">{formatBytes(stats.total)}</Text>
          <View style={styles.track}>
            {SEGMENTS.map((s) =>
              stats[s.key].bytes > 0 ? (
                <View key={s.key} style={{ flex: stats[s.key].bytes / total, minWidth: 6 }}>
                  <Tint
                    colors={s.colors}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={StyleSheet.absoluteFill}
                  />
                </View>
              ) : null,
            )}
          </View>
          {onDisk !== null && (
            <Text variant="caption" tone="muted">
              {t('photos.storage.onDisk')}: {formatBytes(onDisk)}
            </Text>
          )}
        </GlassCard>
      </FadeIn>

      <FadeIn index={2}>
        <GlassCard variant="strong" padding={0} style={styles.list}>
          {SEGMENTS.map((s, i) => (
            <PressableScale
              key={s.key}
              onPress={() =>
                router.push({
                  pathname: '/photos/album/[id]',
                  params: { id: s.key === 'photos' ? 'all' : s.key },
                })
              }
              scaleTo={0.98}
              accessibilityLabel={t(`photos.storage.${s.key}`)}
              style={[styles.row, i > 0 && styles.divider]}
            >
              <GradientIcon icon={s.icon} gradient={s.gradient} size={40} radius={14} />
              <View style={styles.flex}>
                <Text variant="bodyStrong">{t(`photos.storage.${s.key}`)}</Text>
                <Text variant="caption" tone="muted">
                  {t('photos.storage.items', { count: stats[s.key].count })}
                </Text>
              </View>
              <Text variant="bodyStrong">{formatBytes(stats[s.key].bytes)}</Text>
            </PressableScale>
          ))}
          {free !== null && (
            <View style={[styles.row, styles.divider]}>
              <GradientIcon icon={HardDrive} gradient="mint" size={40} radius={14} />
              <Text variant="bodyStrong" style={styles.flex}>
                {t('photos.storage.free')}
              </Text>
              <Text variant="bodyStrong">{formatBytes(free)}</Text>
            </View>
          )}
        </GlassCard>
      </FadeIn>

      {trash.length > 0 && (
        <FadeIn index={3}>
          <Button
            label={t('photos.storage.emptyTrash')}
            icon={Trash2}
            variant="secondary"
            onPress={() => actions.erase(trash)}
            fullWidth
          />
        </FadeIn>
      )}

      <FadeIn index={4} style={styles.note}>
        <ShieldCheck size={14} color={colors.positive} strokeWidth={2.4} />
        <Text variant="caption" tone="muted" style={styles.flex}>
          {t('photos.storage.note')}
        </Text>
      </FadeIn>
      {actions.element}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { gap: spacing.sm, marginBottom: spacing.lg },
  track: {
    flexDirection: 'row',
    height: 14,
    borderRadius: 7,
    overflow: 'hidden',
    backgroundColor: 'rgba(63,102,86,0.1)',
    gap: 3,
    marginVertical: spacing.sm,
  },
  list: { marginBottom: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairlineStrong },
  note: { flexDirection: 'row', gap: spacing.xs, marginTop: spacing.lg, alignItems: 'flex-start' },
});
