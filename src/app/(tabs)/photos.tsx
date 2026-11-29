import { router } from 'expo-router';
import {
  Camera,
  ChevronRight,
  HardDrive,
  ImagePlus,
  Lock,
  ShieldCheck,
  Trash2,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AlbumCard, NewAlbumCard } from '@/components/photos/AlbumCard';
import { GRID_GAP, openViewer, useTileSize } from '@/components/photos/PhotoGrid';
import { PhotoTile } from '@/components/photos/PhotoTile';
import { ProgressRing } from '@/components/photos/ProgressRing';
import { VaultFrames } from '@/components/photos/VaultFrames';
import {
  Button,
  FadeIn,
  GlassCard,
  GradientIcon,
  IconButton,
  PressableScale,
  Screen,
  SectionHeader,
  Text,
} from '@/components/ui';
import { useImport } from '@/features/photos/importer';
import {
  albumCover,
  formatBytes,
  libraryStats,
  photosIn,
  selectAlbums,
  selectPhotos,
  selectTrash,
  totalPhotoBytes,
} from '@/features/photos/model';
import { startPhotoImport } from '@/features/photos/startImport';
import { useItems } from '@/features/vault/items';
import { colors, spacing, type GradientName } from '@/theme';
import { useCloud } from '@/features/cloud/sync';

const RECENT_LIMIT = 24;

const HOW: { icon: LucideIcon; gradient: GradientName; title: string; body: string }[] = [
  { icon: ImagePlus, gradient: 'photos', title: 'photos.how1', body: 'photos.how1Body' },
  { icon: Lock, gradient: 'sky', title: 'photos.how2', body: 'photos.how2Body' },
  { icon: Trash2, gradient: 'mint', title: 'photos.how3', body: 'photos.how3Body' },
];

function EmptyPhotos() {
  const { t } = useTranslation();
  const cloudOn = useCloud((st) => !!st.config);
  return (
    <>
      <FadeIn index={1}>
        <VaultFrames />
      </FadeIn>
      <FadeIn index={2} style={styles.copy}>
        <Text variant="title" align="center">
          {t('categoryEmpty.photos.title')}
        </Text>
        <Text variant="body" tone="secondary" align="center" style={styles.body}>
          {t('categoryEmpty.photos.body')}
        </Text>
        <Button
          label={t('photos.import')}
          icon={ImagePlus}
          onPress={() => void startPhotoImport()}
          style={styles.cta}
        />
        <Button
          label={t('photos.camera.title')}
          icon={Camera}
          variant="secondary"
          onPress={() => router.push('/photos/camera')}
          style={[styles.cta, styles.ctaSecond]}
        />
      </FadeIn>
      <FadeIn index={3}>
        <GlassCard variant="strong" style={styles.how}>
          <Text variant="overline" tone="muted">
            {t('photos.howTitle')}
          </Text>
          <View style={styles.howRow}>
            {HOW.map((h, i) => (
              <View key={h.title} style={styles.howStep}>
                <GradientIcon icon={h.icon} gradient={h.gradient} size={42} radius={14} />
                <Text variant="label" align="center" style={styles.howTitle}>
                  {i + 1}. {t(h.title as 'photos.how1')}
                </Text>
                <Text variant="caption" tone="muted" align="center">
                  {t(h.body as 'photos.how1Body')}
                </Text>
              </View>
            ))}
          </View>
        </GlassCard>
      </FadeIn>
      <FadeIn index={4} style={styles.note}>
        <ShieldCheck size={14} color={colors.positive} strokeWidth={2.4} />
        <Text variant="caption" tone="muted" align="center">
          {t(cloudOn ? 'photos.privacyNoteCloud' : 'photos.privacyNote')}
        </Text>
      </FadeIn>
    </>
  );
}

/** Shown while an import runs in the background. */
function ImportBanner() {
  const { t } = useTranslation();
  const { phase, total, done, current } = useImport();
  if (phase !== 'running') return null;
  return (
    <FadeIn index={0} style={styles.block}>
      <PressableScale
        onPress={() => router.push('/photos/import')}
        scaleTo={0.98}
        accessibilityLabel={t('photos.securingTap')}
      >
        <GlassCard variant="strong" style={styles.banner}>
          <ProgressRing size={44} stroke={5} progress={(done + current) / Math.max(1, total)}>
            <Lock size={15} color={colors.accentDeep} strokeWidth={2.4} />
          </ProgressRing>
          <View style={styles.flex}>
            <Text variant="bodyStrong">{t('photos.securing', { count: total })}</Text>
            <Text variant="caption" tone="muted">
              {t('photos.import_flow.progress', { done, total })} · {t('photos.securingTap')}
            </Text>
          </View>
        </GlassCard>
      </PressableScale>
    </FadeIn>
  );
}

export default function PhotosScreen() {
  const { t } = useTranslation();
  const cloudOn = useCloud((st) => !!st.config);
  const { width } = useWindowDimensions();
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const importing = useImport((s) => s.phase === 'running');
  const photos = useMemo(() => selectPhotos(items), [items]);
  const albums = useMemo(() => selectAlbums(items), [items]);
  const tile = useTileSize();
  const albumWidth = Math.min(
    150,
    Math.round((Math.min(width, 560) - spacing.gutter * 2 - spacing.md * 2) / 2.4),
  );

  const favorites = useMemo(() => photosIn('favorites', photos), [photos]);
  const videos = useMemo(() => photosIn('videos', photos), [photos]);
  const trash = useMemo(() => selectTrash(items), [items]);
  const stats = useMemo(() => libraryStats(items), [items]);
  const recent = photos.slice(0, RECENT_LIMIT);

  const headerRight = (
    <View style={styles.headerActions}>
      <IconButton
        icon={Camera}
        accessibilityLabel={t('photos.camera.title')}
        onPress={() => router.push('/photos/camera')}
      />
      <IconButton
        icon={ImagePlus}
        accessibilityLabel={t('photos.import')}
        onPress={() => void startPhotoImport()}
      />
    </View>
  );

  const subtitle = photos.length
    ? t('photos.summary', { count: photos.length, size: formatBytes(totalPhotoBytes(photos)) })
    : t('photos.subtitle');

  return (
    <Screen world="photos" withTabBar title={t('photos.title')} subtitle={subtitle} headerRight={headerRight}>
      <ImportBanner />
      {status !== 'ready' ? null : photos.length === 0 &&
        albums.length === 0 &&
        trash.length === 0 &&
        !importing ? (
        <EmptyPhotos />
      ) : (
        <>
          <FadeIn index={1}>
            <SectionHeader
              title={t('photos.albums')}
              actionLabel={t('photos.newAlbum')}
              onAction={() => router.push('/photos/album-edit')}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.albums}
              style={styles.albumScroll}
            >
              <AlbumCard
                kind="all"
                title={t('photos.all')}
                subtitle={t('photos.count', { count: photos.length })}
                theme="sky"
                cover={photos[0] ?? null}
                width={albumWidth}
                onPress={() => router.push({ pathname: '/photos/album/[id]', params: { id: 'all' } })}
              />
              <AlbumCard
                kind="favorites"
                title={t('photos.favorites')}
                subtitle={t('photos.count', { count: favorites.length })}
                theme="rose"
                cover={favorites[0] ?? null}
                width={albumWidth}
                onPress={() => router.push({ pathname: '/photos/album/[id]', params: { id: 'favorites' } })}
              />
              {videos.length > 0 && (
                <AlbumCard
                  kind="videos"
                  title={t('photos.videos')}
                  subtitle={t('photos.storage.items', { count: videos.length })}
                  theme="ocean"
                  cover={videos[0] ?? null}
                  width={albumWidth}
                  onPress={() => router.push({ pathname: '/photos/album/[id]', params: { id: 'videos' } })}
                />
              )}
              {albums.map((a) => {
                const inAlbum = photosIn(a.id, photos);
                return (
                  <AlbumCard
                    key={a.id}
                    title={a.data.name}
                    subtitle={t('photos.count', { count: inAlbum.length })}
                    theme={a.data.theme}
                    cover={albumCover(a, inAlbum)}
                    width={albumWidth}
                    onPress={() => router.push({ pathname: '/photos/album/[id]', params: { id: a.id } })}
                  />
                );
              })}
              <NewAlbumCard
                width={albumWidth}
                label={t('photos.newAlbum')}
                onPress={() => router.push('/photos/album-edit')}
              />
            </ScrollView>
          </FadeIn>

          {recent.length > 0 && (
            <FadeIn index={2}>
              <SectionHeader
                title={t('photos.recent')}
                actionLabel={photos.length > RECENT_LIMIT ? t('common.seeAll') : undefined}
                onAction={() => router.push({ pathname: '/photos/album/[id]', params: { id: 'all' } })}
              />
              <View style={styles.grid}>
                {recent.map((p) => (
                  <PhotoTile
                    key={p.id}
                    photo={p}
                    size={tile}
                    radius={10}
                    onPress={() => openViewer('all', p)}
                    onLongPress={() => router.push({ pathname: '/photos/album/[id]', params: { id: 'all' } })}
                    accessibilityLabel={new Date(p.data.takenAt).toLocaleDateString()}
                  />
                ))}
              </View>
            </FadeIn>
          )}

          <FadeIn index={3}>
            <SectionHeader title={t('photos.library')} />
            <GlassCard variant="strong" padding={0}>
              <PressableScale
                onPress={() => router.push({ pathname: '/photos/album/[id]', params: { id: 'trash' } })}
                scaleTo={0.98}
                accessibilityLabel={t('photos.trash.title')}
                style={styles.libRow}
              >
                <GradientIcon icon={Trash2} gradient="notes" size={38} radius={13} />
                <Text variant="bodyStrong" style={styles.flex}>
                  {t('photos.trash.title')}
                </Text>
                <Text variant="callout" tone="muted">
                  {trash.length}
                </Text>
                <ChevronRight size={18} color={colors.textFaint} strokeWidth={2.2} />
              </PressableScale>
              <PressableScale
                onPress={() => router.push('/photos/storage')}
                scaleTo={0.98}
                accessibilityLabel={t('photos.storage.title')}
                style={[styles.libRow, styles.libDivider]}
              >
                <GradientIcon icon={HardDrive} gradient="mint" size={38} radius={13} />
                <Text variant="bodyStrong" style={styles.flex}>
                  {t('photos.storage.title')}
                </Text>
                <Text variant="callout" tone="muted">
                  {formatBytes(stats.total)}
                </Text>
                <ChevronRight size={18} color={colors.textFaint} strokeWidth={2.2} />
              </PressableScale>
            </GlassCard>
          </FadeIn>

          <FadeIn index={4} style={styles.note}>
            <ShieldCheck size={14} color={colors.positive} strokeWidth={2.4} />
            <Text variant="caption" tone="muted" align="center">
              {t(cloudOn ? 'photos.privacyNoteCloud' : 'photos.privacyNote')}
            </Text>
          </FadeIn>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  block: { marginBottom: spacing.xl },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  copy: { alignItems: 'center', marginTop: spacing.lg },
  body: { marginTop: spacing.sm, marginBottom: spacing.xxl, maxWidth: 330 },
  cta: { minWidth: 240 },
  ctaSecond: { marginTop: spacing.md },
  libRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  libDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairlineStrong },
  how: { marginTop: spacing.xxxl, gap: spacing.lg },
  howRow: { flexDirection: 'row', gap: spacing.sm },
  howStep: { flex: 1, alignItems: 'center', gap: spacing.xs },
  howTitle: { marginTop: spacing.xs },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.xxl,
  },
  albumScroll: { marginHorizontal: -spacing.gutter, marginBottom: spacing.xl },
  albums: { paddingHorizontal: spacing.gutter, gap: spacing.md, paddingVertical: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP },
});
