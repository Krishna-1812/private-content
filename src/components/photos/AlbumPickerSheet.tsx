import { Image } from 'expo-image';
import { FolderMinus, FolderPlus, Images } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptics } from '@/lib/haptics';
import {
  dragFade,
  GlassModal,
  MorphPanel,
  SheetGrip,
  useMorphPresence,
  useSheetDrag,
} from '@/components/glass';
import { Button, PressableScale, Text, TextField, Tint } from '@/components/ui';
import {
  ALBUM_NAME_MAX,
  ALBUM_THEMES,
  albumCover,
  normalizeAlbumName,
  photosIn,
  selectAlbums,
  selectPhotos,
  type AlbumItem,
  type PhotoItem,
} from '@/features/photos/model';
import { usePhotoUri } from '@/features/photos/photoCache';
import { useItems } from '@/features/vault/items';
import { colors, radii, spacing } from '@/theme';

function AlbumThumb({ album, cover }: { album: AlbumItem; cover: PhotoItem | null }) {
  const { uri } = usePhotoUri(cover ?? undefined, 'thumb');
  return (
    <View style={styles.thumb}>
      <Tint
        colors={ALBUM_THEMES[album.data.theme]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="none" />
      ) : (
        <View>
          <Images size={18} color="#FFFFFF" strokeWidth={2} />
        </View>
      )}
    </View>
  );
}

/** Bottom sheet for choosing an album (or making a new one) for selected items. */
export function AlbumPickerSheet({
  visible,
  mode,
  currentAlbumId,
  onPick,
  onCreate,
  onRemove,
  onClose,
}: {
  visible: boolean;
  mode: 'add' | 'move';
  currentAlbumId: string | null;
  onPick: (album: AlbumItem) => void;
  onCreate: (name: string) => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const items = useItems((s) => s.items);
  const photos = useMemo(() => selectPhotos(items), [items]);
  const albums = useMemo(
    () => selectAlbums(items).filter((a) => a.id !== currentAlbumId),
    [items, currentAlbumId],
  );
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');

  const progress = useSharedValue(0);
  const { mounted, anchor, onClosed } = useMorphPresence(visible);

  const close = () => {
    setCreating(false);
    setName('');
    onClose();
  };
  const { drag, gesture } = useSheetDrag(visible, close);
  const backdrop = useAnimatedStyle(() => ({ opacity: Math.min(1, progress.value) * dragFade(drag) }));

  return (
    <GlassModal visible={mounted} onRequestClose={close}>
      {mounted && (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Animated.View style={[styles.backdrop, backdrop]}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => {
                haptics.tap();
                close();
              }}
              accessibilityLabel={t('common.cancel')}
            />
          </Animated.View>
          <MorphPanel
            open={visible}
            anchor={anchor}
            progress={progress}
            variant="thick"
            radius={radii.xxl + 4}
            onClosed={onClosed}
            drag={drag}
            style={[styles.sheet, { bottom: Math.max(insets.bottom, spacing.sm) }]}
          >
            <SheetGrip gesture={gesture}>
              <Text variant="headline" style={styles.title}>
                {mode === 'move' ? t('photos.pickAlbum.moveTitle') : t('photos.pickAlbum.addTitle')}
              </Text>
            </SheetGrip>
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
            >
              {onRemove && (
                <PressableScale
                  onPress={onRemove}
                  scaleTo={0.98}
                  accessibilityLabel={t('photos.select.remove')}
                  style={styles.row}
                >
                  <View style={[styles.thumb, styles.iconThumb]}>
                    <FolderMinus size={20} color={colors.danger} strokeWidth={2.2} />
                  </View>
                  <Text variant="bodyStrong" tone="danger">
                    {t('photos.select.remove')}
                  </Text>
                </PressableScale>
              )}
              {albums.map((a) => {
                const inAlbum = photosIn(a.id, photos);
                return (
                  <PressableScale
                    key={a.id}
                    onPress={() => onPick(a)}
                    scaleTo={0.98}
                    accessibilityLabel={a.data.name}
                    style={styles.row}
                  >
                    <AlbumThumb album={a} cover={albumCover(a, inAlbum)} />
                    <View style={styles.flex}>
                      <Text variant="bodyStrong" numberOfLines={1}>
                        {a.data.name}
                      </Text>
                      <Text variant="caption" tone="muted">
                        {t('photos.count', { count: inAlbum.length })}
                      </Text>
                    </View>
                  </PressableScale>
                );
              })}
              {albums.length === 0 && !creating && (
                <Text variant="callout" tone="muted" style={styles.none}>
                  {t('photos.pickAlbum.noAlbums')}
                </Text>
              )}
              {creating ? (
                <View style={styles.create}>
                  <TextField
                    label={t('photos.album.name')}
                    placeholder={t('photos.album.namePlaceholder')}
                    value={name}
                    onChangeText={setName}
                    maxLength={ALBUM_NAME_MAX}
                    autoFocus
                    returnKeyType="done"
                    onSubmitEditing={() => normalizeAlbumName(name) && onCreate(name)}
                  />
                  <Button
                    label={t('photos.album.create')}
                    icon={FolderPlus}
                    disabled={!normalizeAlbumName(name)}
                    onPress={() => onCreate(name)}
                    fullWidth
                  />
                </View>
              ) : (
                <PressableScale
                  onPress={() => setCreating(true)}
                  scaleTo={0.98}
                  accessibilityLabel={t('photos.pickAlbum.newAlbum')}
                  style={styles.row}
                >
                  <View style={[styles.thumb, styles.iconThumb]}>
                    <FolderPlus size={20} color={colors.accentDeep} strokeWidth={2.2} />
                  </View>
                  <Text variant="bodyStrong" tone="accent">
                    {t('photos.pickAlbum.newAlbum')}
                  </Text>
                </PressableScale>
              )}
            </ScrollView>
          </MorphPanel>
        </KeyboardAvoidingView>
      )}
    </GlassModal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  sheet: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    maxHeight: '75%',
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  title: { textAlign: 'center', marginVertical: spacing.md },
  list: { flexGrow: 0 },
  listContent: { paddingHorizontal: spacing.gutter, gap: spacing.xs, paddingBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconThumb: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.hairline },
  none: { paddingVertical: spacing.md },
  create: { gap: spacing.md, paddingTop: spacing.sm },
});
