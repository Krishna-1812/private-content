import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Heart, ImagePlus, Pencil } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoGrid } from '@/components/photos/PhotoGrid';
import { AuroraBackground, Button, EmptyState, FadeIn, IconButton, Text } from '@/components/ui';
import { formatBytes, isSmartAlbum, photosIn, selectAlbums, selectPhotos, totalPhotoBytes } from '@/features/photos/model';
import { startPhotoImport } from '@/features/photos/startImport';
import { useItems } from '@/features/vault/items';
import { spacing } from '@/theme';

export default function AlbumScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id = 'all' } = useLocalSearchParams<{ id: string }>();
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const photos = useMemo(() => selectPhotos(items), [items]);
  const album = useMemo(() => selectAlbums(items).find((a) => a.id === id), [items, id]);
  const shown = useMemo(() => photosIn(id, photos), [id, photos]);

  if (status === 'ready' && !isSmartAlbum(id) && !album) return <Redirect href="/photos" />;

  const title = id === 'all' ? t('photos.all') : id === 'favorites' ? t('photos.favorites') : (album?.data.name ?? '');
  const canImport = id !== 'favorites';
  const importHere = () => void startPhotoImport(album ? album.id : null);

  const header = (
    <FadeIn index={0} style={styles.header}>
      <Text variant="display" numberOfLines={2} accessibilityRole="header">
        {title}
      </Text>
      <Text variant="callout" tone="secondary" style={styles.sub}>
        {shown.length
          ? t('photos.summary', { count: shown.length, size: formatBytes(totalPhotoBytes(shown)) })
          : t('photos.count', { count: 0 })}
      </Text>
    </FadeIn>
  );

  const empty =
    status !== 'ready' ? undefined : id === 'favorites' ? (
      <EmptyState icon={Heart} gradient="medical" title={t('photos.emptyFavorites')} body={t('photos.emptyFavoritesBody')} />
    ) : (
      <View>
        <EmptyState
          icon={ImagePlus}
          gradient="photos"
          title={t('photos.emptyAlbum')}
          body={t('photos.emptyAlbumBody')}
          ctaLabel={t('photos.import')}
          onCta={importHere}
        />
      </View>
    );

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
        <IconButton
          icon={ChevronLeft}
          accessibilityLabel={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/photos'))}
        />
        <View style={styles.flex} />
        {album && (
          <IconButton
            icon={Pencil}
            accessibilityLabel={t('photos.album.editTitle')}
            onPress={() => router.push({ pathname: '/photos/album-edit', params: { id: album.id } })}
          />
        )}
        {canImport && <IconButton icon={ImagePlus} accessibilityLabel={t('photos.import')} onPress={importHere} />}
      </View>
      <PhotoGrid
        photos={shown}
        albumId={id}
        header={header}
        empty={empty}
        bottomInset={insets.bottom + (canImport && shown.length ? 110 : spacing.xxxl)}
      />
      {canImport && shown.length > 0 && (
        <View style={[styles.fab, { bottom: insets.bottom + spacing.lg }]} pointerEvents="box-none">
          <Button label={t('photos.importShort')} icon={ImagePlus} onPress={importHere} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.gutter },
  header: { marginTop: spacing.lg, marginBottom: spacing.xs },
  sub: { marginTop: spacing.xs },
  fab: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
