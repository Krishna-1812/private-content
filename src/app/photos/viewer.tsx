import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Heart, ImageUp, Info, ShieldCheck, Trash2, X, type LucideIcon } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { FlatList } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ZoomableImage } from '@/components/photos/ZoomableImage';
import { ConfirmDialog, PressableScale, Text, toast } from '@/components/ui';
import { deletePhotos, setFavorite, updateAlbum } from '@/features/photos/library';
import { formatBytes, isSmartAlbum, photosIn, selectAlbums, selectPhotos, type PhotoItem } from '@/features/photos/model';
import { useItems } from '@/features/vault/items';
import { colors, fonts, radii, spacing } from '@/theme';

const BG = '#05090E';

function ChromeButton({
  icon: Icon,
  label,
  onPress,
  active,
  activeColor,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  active?: boolean;
  activeColor?: string;
}) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.86} haptic="tap" accessibilityLabel={label} style={styles.chromeBtn}>
      <Icon
        size={22}
        color={active && activeColor ? activeColor : '#FFFFFF'}
        fill={active && activeColor ? activeColor : 'transparent'}
        strokeWidth={2.1}
      />
    </PressableScale>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text variant="caption" style={styles.infoLabel}>
        {label}
      </Text>
      <Text variant="callout" style={styles.infoValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

function formatTaken(ts: number) {
  const d = new Date(ts);
  return {
    date: d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }),
    time: d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
  };
}

export default function ViewerScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { album: albumId = 'all', id } = useLocalSearchParams<{ album: string; id: string }>();
  const items = useItems((s) => s.items);
  const photos = useMemo(() => photosIn(albumId, selectPhotos(items)), [items, albumId]);
  const album = useMemo(() => selectAlbums(items).find((a) => a.id === albumId), [items, albumId]);
  const initialIndex = Math.max(0, photos.findIndex((p) => p.id === id));

  const [index, setIndex] = useState(initialIndex);
  const [chrome, setChrome] = useState(true);
  const [zoomed, setZoomed] = useState(false);
  const [info, setInfo] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const listRef = useRef<FlatList<PhotoItem>>(null);
  const dismiss = useSharedValue(0);

  const current = photos[Math.min(index, photos.length - 1)];

  const close = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/photos');
  }, []);
  const toggleChrome = useCallback(() => {
    setInfo(false);
    setChrome((c) => !c);
  }, []);

  const bgStyle = useAnimatedStyle(() => ({ opacity: 1 - dismiss.value * 0.85 }));
  const chromeFade = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, dismiss.value * 3) }));

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index) {
      setIndex(Math.max(0, Math.min(photos.length - 1, i)));
      setInfo(false);
    }
  };

  const toggleFavorite = async () => {
    if (!current) return;
    try {
      await setFavorite(current, !current.favorite);
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    }
  };

  const setCover = async () => {
    if (!current || !album) return;
    await updateAlbum(album, { coverPhotoId: current.id });
    toast(t('photos.viewer.coverSet'));
  };

  const remove = async () => {
    if (!current) return;
    setDeleting(true);
    try {
      const remaining = photos.length - 1;
      await deletePhotos([current]);
      setConfirmDelete(false);
      toast(t('photos.viewer.deleted'));
      if (remaining <= 0) close();
      else setIndex((i) => Math.min(i, remaining - 1));
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    } finally {
      setDeleting(false);
    }
  };

  if (!current) {
    return (
      <View style={[styles.root, styles.empty]}>
        <Pressable onPress={close} style={StyleSheet.absoluteFill} accessibilityLabel={t('photos.viewer.close')} />
      </View>
    );
  }

  const taken = formatTaken(current.data.takenAt);
  const albumNames = selectAlbums(items)
    .filter((a) => current.data.albumIds.includes(a.id))
    .map((a) => a.data.name);

  return (
    <View style={styles.root}>
      <StatusBar style="light" hidden={!chrome} animated />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: BG }, bgStyle]} />
      <FlatList
        ref={listRef}
        data={photos}
        keyExtractor={(p) => p.id}
        horizontal
        pagingEnabled
        scrollEnabled={!zoomed}
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={initialIndex}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={onScrollEnd}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        windowSize={3}
        renderItem={({ item, index: i }) => (
          <ZoomableImage
            photo={item}
            width={width}
            height={height}
            active={Math.abs(i - index) <= 1}
            dismiss={dismiss}
            onTap={toggleChrome}
            onZoomChange={setZoomed}
            onDismiss={close}
          />
        )}
      />

      {chrome && (
        <Animated.View
          entering={FadeIn.duration(160)}
          exiting={FadeOut.duration(140)}
          style={[styles.top, { paddingTop: insets.top + spacing.sm }, chromeFade]}
          pointerEvents="box-none"
        >
          <ChromeButton icon={X} label={t('photos.viewer.close')} onPress={close} />
          <View style={styles.titleWrap} pointerEvents="none">
            <Text variant="label" style={styles.titleText} numberOfLines={1}>
              {taken.date}
            </Text>
            <Text variant="caption" style={styles.subText}>
              {taken.time} · {t('photos.viewer.counter', { index: index + 1, total: photos.length })}
            </Text>
          </View>
          <View style={styles.chromeBtnSpacer} />
        </Animated.View>
      )}

      {chrome && (
        <Animated.View
          entering={FadeIn.duration(160)}
          exiting={FadeOut.duration(140)}
          style={[styles.bottom, { paddingBottom: insets.bottom + spacing.md }, chromeFade]}
        >
          <ChromeButton
            icon={Heart}
            label={current.favorite ? t('photos.viewer.unfavorite') : t('photos.viewer.favorite')}
            onPress={toggleFavorite}
            active={!!current.favorite}
            activeColor="#FF6B8B"
          />
          <ChromeButton icon={Info} label={t('photos.viewer.info')} onPress={() => setInfo((v) => !v)} active={info} />
          {album && !isSmartAlbum(albumId) && (
            <ChromeButton icon={ImageUp} label={t('photos.viewer.setCover')} onPress={setCover} />
          )}
          <ChromeButton icon={Trash2} label={t('photos.viewer.delete')} onPress={() => setConfirmDelete(true)} />
        </Animated.View>
      )}

      {info && chrome && (
        <Animated.View
          entering={FadeInDown.springify().damping(20)}
          exiting={FadeOutDown.duration(160)}
          style={[styles.info, { bottom: insets.bottom + 84 }]}
        >
          <Text variant="headline" style={styles.infoTitle}>
            {t('photos.viewer.infoTitle')}
          </Text>
          <InfoRow label={t('photos.viewer.infoName')} value={current.data.name ?? t('photos.viewer.none')} />
          <InfoRow label={t('photos.viewer.infoTaken')} value={`${taken.date}, ${taken.time}`} />
          <InfoRow
            label={t('photos.viewer.infoDimensions')}
            value={`${current.data.original.width} × ${current.data.original.height}`}
          />
          <InfoRow label={t('photos.viewer.infoSize')} value={formatBytes(current.data.original.size)} />
          {albumNames.length > 0 && <InfoRow label={t('photos.viewer.infoAlbums')} value={albumNames.join(', ')} />}
          <View style={styles.encrypted}>
            <ShieldCheck size={15} color={colors.positive} strokeWidth={2.4} />
            <Text variant="caption" style={styles.encryptedText}>
              {t('photos.viewer.infoEncryption')}: {t('photos.viewer.infoEncryptionValue')}
            </Text>
          </View>
        </Animated.View>
      )}

      <ConfirmDialog
        visible={confirmDelete}
        title={t('photos.viewer.deleteTitle')}
        body={t('photos.viewer.deleteBody')}
        confirmLabel={t('photos.viewer.delete')}
        cancelLabel={t('common.cancel')}
        icon={Trash2}
        destructive
        loading={deleting}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: 'transparent' },
  empty: { backgroundColor: BG },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: 'rgba(5,9,14,0.35)',
  },
  titleWrap: { flex: 1, alignItems: 'center' },
  titleText: { color: '#FFFFFF' },
  subText: { color: 'rgba(255,255,255,0.65)' },
  chromeBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  chromeBtnSpacer: { width: 46 },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingTop: spacing.md,
    backgroundColor: 'rgba(5,9,14,0.35)',
  },
  info: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    padding: spacing.xl,
    borderRadius: radii.xl,
    backgroundColor: 'rgba(22,30,40,0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    gap: spacing.sm,
  },
  infoTitle: { color: '#FFFFFF', marginBottom: spacing.xs },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.lg },
  infoLabel: { color: 'rgba(255,255,255,0.55)', fontFamily: fonts.semibold },
  infoValue: { color: '#FFFFFF', flexShrink: 1, textAlign: 'right' },
  encrypted: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.15)',
  },
  encryptedText: { color: 'rgba(255,255,255,0.75)' },
});
