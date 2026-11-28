import { Redirect, router, useLocalSearchParams } from 'expo-router';
import {
  Camera,
  ChevronLeft,
  Download,
  FolderInput,
  Heart,
  ImagePlus,
  Pencil,
  RotateCcw,
  Share2,
  Trash2,
  Video,
} from 'lucide-react-native';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoGrid, useSelection } from '@/components/photos/PhotoGrid';
import { SelectionBar, type BarAction } from '@/components/photos/SelectionBar';
import { useMediaActions } from '@/components/photos/useMediaActions';
import {
  AuroraBackground,
  Button,
  EmptyState,
  FadeIn,
  IconButton,
  PressableScale,
  Text,
} from '@/components/ui';
import { canShare } from '@/features/photos/export';
import {
  formatBytes,
  isSmartAlbum,
  photosIn,
  selectAlbums,
  selectPhotos,
  selectTrash,
  totalPhotoBytes,
  trashDaysLeft,
} from '@/features/photos/model';
import { startPhotoImport } from '@/features/photos/startImport';
import { useItems } from '@/features/vault/items';
import { colors, fonts, spacing } from '@/theme';

function TextButton({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.92} accessibilityLabel={label} style={styles.textBtn}>
      <Text variant="label" style={[styles.textBtnLabel, danger && { color: colors.danger }]}>
        {label}
      </Text>
    </PressableScale>
  );
}

export default function AlbumScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id = 'all' } = useLocalSearchParams<{ id: string }>();
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const isTrash = id === 'trash';
  const photos = useMemo(() => (isTrash ? selectTrash(items) : selectPhotos(items)), [items, isTrash]);
  const album = useMemo(() => selectAlbums(items).find((a) => a.id === id), [items, id]);
  const shown = useMemo(() => (isTrash ? photos : photosIn(id, photos)), [id, photos, isTrash]);
  const selection = useSelection();
  const actions = useMediaActions(id, () => selection.clear());

  const selected = useMemo(
    () => shown.filter((p) => selection.selected.has(p.id)),
    [shown, selection.selected],
  );

  // Leave selection mode when everything selected has gone (e.g. deleted elsewhere).
  useEffect(() => {
    if (selection.selecting && shown.length === 0) selection.clear();
  }, [selection, shown.length]);

  if (status === 'ready' && !isSmartAlbum(id) && !album) return <Redirect href="/photos" />;

  const title =
    id === 'all'
      ? t('photos.all')
      : id === 'favorites'
        ? t('photos.favorites')
        : id === 'videos'
          ? t('photos.videos')
          : isTrash
            ? t('photos.trash.title')
            : (album?.data.name ?? '');
  const canImport = !isTrash && id !== 'favorites';
  const importHere = () => void startPhotoImport(album ? album.id : null);
  const openCamera = () =>
    router.push({ pathname: '/photos/camera', params: album ? { album: album.id } : {} });

  const header = (
    <FadeIn index={0} style={styles.header}>
      <View style={styles.titleRow}>
        <Text variant="display" numberOfLines={2} accessibilityRole="header" style={styles.flex}>
          {title}
        </Text>
        {shown.length > 0 && !selection.selecting && (
          <TextButton label={t('photos.select.select')} onPress={() => selection.start()} />
        )}
      </View>
      <Text variant="callout" tone="secondary" style={styles.sub}>
        {isTrash
          ? t('photos.trash.subtitle')
          : shown.length
            ? t('photos.summary', { count: shown.length, size: formatBytes(totalPhotoBytes(shown)) })
            : t('photos.count', { count: 0 })}
      </Text>
      {isTrash && shown.length > 0 && !selection.selecting && (
        <Button
          label={t('photos.trash.emptyAll')}
          icon={Trash2}
          variant="secondary"
          onPress={() => actions.erase(shown)}
          style={styles.emptyBtn}
        />
      )}
    </FadeIn>
  );

  const empty =
    status !== 'ready' ? undefined : id === 'favorites' ? (
      <EmptyState
        icon={Heart}
        gradient="medical"
        title={t('photos.emptyFavorites')}
        body={t('photos.emptyFavoritesBody')}
      />
    ) : isTrash ? (
      <EmptyState
        icon={Trash2}
        gradient="mint"
        title={t('photos.trash.empty')}
        body={t('photos.trash.emptyBody')}
      />
    ) : id === 'videos' ? (
      <EmptyState
        icon={Video}
        gradient="photos"
        title={t('photos.emptyAlbum')}
        body={t('photos.emptyAlbumBody')}
        ctaLabel={t('photos.import')}
        onCta={importHere}
      />
    ) : (
      <EmptyState
        icon={ImagePlus}
        gradient="photos"
        title={t('photos.emptyAlbum')}
        body={t('photos.emptyAlbumBody')}
        ctaLabel={t('photos.import')}
        onCta={importHere}
      />
    );

  const n = selected.length;
  const allFav = n > 0 && selected.every((p) => p.favorite);
  const barActions: BarAction[] = isTrash
    ? [
        {
          key: 'restore',
          icon: RotateCcw,
          label: t('photos.select.restore'),
          onPress: () => actions.restore(selected),
        },
        {
          key: 'erase',
          icon: Trash2,
          label: t('photos.select.deleteForever'),
          onPress: () => actions.erase(selected),
          danger: true,
        },
      ]
    : [
        {
          key: 'fav',
          icon: Heart,
          label: allFav ? t('photos.select.unfavorite') : t('photos.select.favorite'),
          onPress: () => actions.favorite(selected),
          active: allFav,
        },
        {
          key: 'album',
          icon: FolderInput,
          label: album ? t('photos.select.moveTo') : t('photos.select.addTo'),
          onPress: () => actions.album(selected),
        },
        n === 1 && canShare()
          ? {
              key: 'share',
              icon: Share2,
              label: t('photos.select.share'),
              onPress: () => actions.share(selected[0]!),
            }
          : {
              key: 'save',
              icon: Download,
              label: Platform.OS === 'web' ? t('photos.select.download') : t('photos.select.save'),
              onPress: () => actions.save(selected),
            },
        {
          key: 'delete',
          icon: Trash2,
          label: t('photos.select.delete'),
          onPress: () => actions.trash(selected),
          danger: true,
        },
      ];

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
        {selection.selecting ? (
          <>
            <TextButton label={t('photos.select.cancel')} onPress={selection.clear} />
            <Text variant="headline" style={styles.count}>
              {n ? t('photos.select.count', { count: n }) : t('photos.select.hint')}
            </Text>
            <TextButton
              label={n === shown.length ? t('photos.select.none') : t('photos.select.all')}
              onPress={() => selection.setAll(n === shown.length ? [] : shown.map((p) => p.id))}
            />
          </>
        ) : (
          <>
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
            {canImport && (
              <IconButton icon={Camera} accessibilityLabel={t('photos.camera.title')} onPress={openCamera} />
            )}
            {canImport && (
              <IconButton icon={ImagePlus} accessibilityLabel={t('photos.import')} onPress={importHere} />
            )}
          </>
        )}
      </View>
      <PhotoGrid
        photos={shown}
        albumId={id}
        header={header}
        empty={empty}
        selection={selection}
        grouped={!isTrash}
        badgeFor={
          isTrash
            ? (p) => {
                const d = trashDaysLeft(p.data.trashedAt ?? Date.now());
                return d === 0 ? t('photos.trash.today') : t('photos.trash.daysLeft', { count: d });
              }
            : undefined
        }
        bottomInset={
          insets.bottom + (selection.selecting || (canImport && shown.length) ? 120 : spacing.xxxl)
        }
      />
      {selection.selecting ? (
        <SelectionBar
          actions={barActions}
          disabled={n === 0 || actions.working}
          bottom={insets.bottom + spacing.md}
        />
      ) : (
        canImport &&
        shown.length > 0 && (
          <View style={[styles.fab, { bottom: insets.bottom + spacing.lg }]} pointerEvents="box-none">
            <Button label={t('photos.importShort')} icon={ImagePlus} onPress={importHere} />
          </View>
        )
      )}
      {actions.element}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.gutter,
    minHeight: 44,
  },
  header: { marginTop: spacing.lg, marginBottom: spacing.xs },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  sub: { marginTop: spacing.xs },
  emptyBtn: { marginTop: spacing.lg, alignSelf: 'flex-start' },
  count: { flex: 1, textAlign: 'center' },
  textBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  textBtnLabel: { color: colors.accentDeep, fontFamily: fonts.bold },
  fab: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
