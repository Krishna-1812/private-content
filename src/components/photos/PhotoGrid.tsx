import { router } from 'expo-router';
import { useMemo, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Text } from '@/components/ui';
import { groupByMonth, type PhotoItem } from '@/features/photos/model';
import { layout, spacing } from '@/theme';

import { PhotoTile } from './PhotoTile';

export const GRID_COLUMNS = 3;
export const GRID_GAP = 4;

type Row = { kind: 'header'; key: string; label: string; count: number } | { kind: 'row'; key: string; photos: PhotoItem[] };

export function monthLabel(year: number, month: number) {
  return new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function useTileSize(gutter = spacing.gutter) {
  const { width } = useWindowDimensions();
  const inner = Math.min(width, layout.maxContentWidth) - gutter * 2;
  return Math.floor((inner - GRID_GAP * (GRID_COLUMNS - 1)) / GRID_COLUMNS);
}

export const openViewer = (albumId: string, photo: PhotoItem) =>
  router.push({ pathname: '/photos/viewer', params: { album: albumId, id: photo.id } });

/** Rows of three tiles under month headings, virtualised for big libraries. */
export function PhotoGrid({
  photos,
  albumId,
  header,
  empty,
  bottomInset = 0,
}: {
  photos: PhotoItem[];
  albumId: string;
  header?: ReactElement;
  empty?: ReactElement;
  bottomInset?: number;
}) {
  const { t } = useTranslation();
  const size = useTileSize();
  const rows = useMemo(() => {
    const out: Row[] = [];
    for (const g of groupByMonth(photos)) {
      out.push({ kind: 'header', key: `h${g.key}`, label: monthLabel(g.year, g.month), count: g.photos.length });
      for (let i = 0; i < g.photos.length; i += GRID_COLUMNS) {
        const slice = g.photos.slice(i, i + GRID_COLUMNS);
        out.push({ kind: 'row', key: `r${slice[0]!.id}`, photos: slice });
      }
    }
    return out;
  }, [photos]);

  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => r.key}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      contentContainerStyle={{ paddingBottom: bottomInset, paddingHorizontal: spacing.gutter }}
      showsVerticalScrollIndicator={false}
      initialNumToRender={12}
      maxToRenderPerBatch={10}
      windowSize={9}
      removeClippedSubviews
      renderItem={({ item }) =>
        item.kind === 'header' ? (
          <View style={styles.header}>
            <Text variant="headline">{item.label}</Text>
            <Text variant="caption" tone="muted">
              {t('photos.count', { count: item.count })}
            </Text>
          </View>
        ) : (
          <View style={[styles.row, { height: size }]}>
            {item.photos.map((p) => (
              <PhotoTile
                key={p.id}
                photo={p}
                size={size}
                radius={10}
                onPress={() => openViewer(albumId, p)}
                accessibilityLabel={new Date(p.data.takenAt).toLocaleDateString()}
              />
            ))}
          </View>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  row: { flexDirection: 'row', gap: GRID_GAP, marginBottom: GRID_GAP },
});
