import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, FolderPlus, Trash2, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlbumCard } from '@/components/photos/AlbumCard';
import {
  AuroraBackground,
  Button,
  ConfirmDialog,
  IconButton,
  PressableScale,
  Text,
  TextField,
  toast,
} from '@/components/ui';
import { createAlbum, deleteAlbum, updateAlbum } from '@/features/photos/library';
import {
  ALBUM_NAME_MAX,
  ALBUM_THEMES,
  ALBUM_THEME_NAMES,
  albumCover,
  normalizeAlbumName,
  photosIn,
  selectAlbums,
  selectPhotos,
  type AlbumTheme,
} from '@/features/photos/model';
import { useItems } from '@/features/vault/items';
import { spacing } from '@/theme';

export default function AlbumEditScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const items = useItems((s) => s.items);
  const album = useMemo(() => (id ? selectAlbums(items).find((a) => a.id === id) : undefined), [items, id]);
  const photos = useMemo(() => selectPhotos(items), [items]);
  const inAlbum = useMemo(() => (album ? photosIn(album.id, photos) : []), [album, photos]);

  const [name, setName] = useState(album?.data.name ?? '');
  const [theme, setTheme] = useState<AlbumTheme>(album?.data.theme ?? 'lilac');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const clean = normalizeAlbumName(name);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/photos'));

  const save = async () => {
    if (!clean || saving) return;
    setSaving(true);
    try {
      if (album) {
        await updateAlbum(album, { name: clean, theme });
        toast(t('photos.album.saved'));
        close();
      } else {
        const created = await createAlbum(clean, theme);
        toast(t('photos.album.created'));
        router.replace({ pathname: '/photos/album/[id]', params: { id: created.id } });
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!album) return;
    setSaving(true);
    try {
      await deleteAlbum(album, photos);
      setConfirmDelete(false);
      toast(t('photos.album.deleted'));
      router.dismissTo('/photos');
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
          <IconButton icon={X} accessibilityLabel={t('common.close')} onPress={close} />
          <Text variant="headline" style={styles.barTitle}>
            {album ? t('photos.album.editTitle') : t('photos.album.newTitle')}
          </Text>
          <View style={styles.barSpacer} />
        </View>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.preview}>
            <AlbumCard
              title={clean || t('photos.album.newTitle')}
              subtitle={t('photos.count', { count: inAlbum.length })}
              theme={theme}
              cover={album ? albumCover(album, inAlbum) : null}
              width={150}
              onPress={() => {}}
            />
          </View>

          <TextField
            label={t('photos.album.name')}
            placeholder={t('photos.album.namePlaceholder')}
            value={name}
            onChangeText={setName}
            maxLength={ALBUM_NAME_MAX}
            autoFocus={!album}
            returnKeyType="done"
            onSubmitEditing={save}
          />

          <Text variant="label" tone="secondary" style={styles.lookLabel}>
            {t('photos.album.look')}
          </Text>
          <View style={styles.swatches}>
            {ALBUM_THEME_NAMES.map((n) => {
              const selected = n === theme;
              return (
                <PressableScale
                  key={n}
                  onPress={() => setTheme(n)}
                  haptic="select"
                  scaleTo={0.88}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={n}
                  style={[styles.ring, selected && styles.ringOn]}
                >
                  <View style={styles.swatch}>
                    <LinearGradient
                      colors={ALBUM_THEMES[n]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                    {selected && (
                      <View>
                        <Check size={18} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    )}
                  </View>
                </PressableScale>
              );
            })}
          </View>

          {album && (
            <Button
              label={t('photos.album.delete')}
              icon={Trash2}
              variant="ghost"
              onPress={() => setConfirmDelete(true)}
              style={styles.delete}
            />
          )}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
          <Button
            label={album ? t('common.save') : t('photos.album.create')}
            icon={album ? Check : FolderPlus}
            onPress={save}
            loading={saving}
            disabled={!clean}
            fullWidth
          />
        </View>
      </KeyboardAvoidingView>
      <ConfirmDialog
        visible={confirmDelete}
        title={t('photos.album.deleteTitle', { name: album?.data.name ?? '' })}
        body={t('photos.album.deleteBody')}
        confirmLabel={t('photos.album.delete')}
        cancelLabel={t('common.cancel')}
        icon={Trash2}
        destructive
        loading={saving}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.gutter, gap: spacing.md },
  barTitle: { flex: 1, textAlign: 'center' },
  barSpacer: { width: 44 },
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.xl, gap: spacing.lg },
  preview: { alignItems: 'center', marginBottom: spacing.md },
  lookLabel: { marginTop: spacing.sm },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  ring: { padding: 3, borderRadius: 30, borderWidth: 2, borderColor: 'transparent' },
  ringOn: { borderColor: '#3BA8F5' },
  swatch: {
    width: 46,
    height: 46,
    borderRadius: 23,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  delete: { marginTop: spacing.xl, alignSelf: 'center' },
  footer: { paddingHorizontal: spacing.gutter, paddingTop: spacing.md },
});
