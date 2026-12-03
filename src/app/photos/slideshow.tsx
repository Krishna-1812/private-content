import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pause, Play, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptics } from '@/lib/haptics';
import { PressableScale, Text } from '@/components/ui';
import { isVideo, photosIn, selectPhotos, type PhotoItem } from '@/features/photos/model';
import { loadPhotoUri, usePhotoUri } from '@/features/photos/photoCache';
import { useItems } from '@/features/vault/items';
import { spacing } from '@/theme';

const SLIDE_MS = 4200;
const FADE_MS = 900;

function Slide({ photo, width, height }: { photo: PhotoItem; width: number; height: number }) {
  const { uri } = usePhotoUri(photo, 'display');
  const thumb = usePhotoUri(photo, 'thumb');
  const zoom = useSharedValue(1);
  // A slow "Ken Burns" drift on each slide.
  useEffect(() => {
    zoom.set(withTiming(1.08, { duration: SLIDE_MS + FADE_MS, easing: Easing.linear }));
  }, [zoom]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  const src = uri ?? thumb.uri;
  return (
    <Animated.View
      entering={FadeIn.duration(FADE_MS)}
      exiting={FadeOut.duration(FADE_MS)}
      style={[StyleSheet.absoluteFill, { width, height }]}
      pointerEvents="none"
    >
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        {src ? (
          <Image
            source={{ uri: src }}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            cachePolicy="none"
          />
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

export default function Slideshow() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { album = 'all', id } = useLocalSearchParams<{ album: string; id: string }>();
  const items = useItems((s) => s.items);
  const slides = useMemo(
    () => photosIn(album, selectPhotos(items)).filter((p) => !isVideo(p)),
    [items, album],
  );
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      slides.findIndex((p) => p.id === id),
    ),
  );
  const [playing, setPlaying] = useState(true);
  const [controls, setControls] = useState(true);

  const current = slides[index % Math.max(1, slides.length)];

  // Advance, and decrypt the next slide ahead of time.
  useEffect(() => {
    if (slides.length === 0) return;
    const next = slides[(index + 1) % slides.length];
    if (next) void loadPhotoUri(next, 'display').catch(() => {});
    if (!playing || slides.length < 2) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % slides.length), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [index, playing, slides]);

  useEffect(() => {
    if (!controls || !playing) return;
    const timer = setTimeout(() => setControls(false), 2500);
    return () => clearTimeout(timer);
  }, [controls, playing]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/photos'));

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      {current && <Slide key={`${current.id}-${index}`} photo={current} width={width} height={height} />}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => {
          haptics.tap();
          setControls((c) => !c);
        }}
        accessibilityLabel={t('photos.slideshow.pause')}
      />
      {controls && (
        <Animated.View
          entering={FadeIn.duration(160)}
          exiting={FadeOut.duration(200)}
          style={[styles.top, { paddingTop: insets.top + spacing.sm }]}
        >
          <PressableScale
            onPress={close}
            scaleTo={0.86}
            accessibilityLabel={t('photos.slideshow.close')}
            style={styles.btn}
          >
            <X size={22} color="#FFFFFF" strokeWidth={2.2} />
          </PressableScale>
          <Text variant="label" style={styles.counter}>
            {slides.length ? `${index + 1} / ${slides.length}` : ''}
          </Text>
          <PressableScale
            onPress={() => setPlaying((p) => !p)}
            scaleTo={0.86}
            accessibilityLabel={playing ? t('photos.slideshow.pause') : t('photos.slideshow.resume')}
            style={styles.btn}
          >
            {playing ? (
              <Pause size={20} color="#FFFFFF" strokeWidth={2.2} />
            ) : (
              <Play size={20} color="#FFFFFF" strokeWidth={2.2} />
            )}
          </PressableScale>
        </Animated.View>
      )}
      {controls && slides.length > 1 && (
        <View style={[styles.dots, { bottom: insets.bottom + spacing.xl }]} pointerEvents="none">
          {slides.slice(0, 24).map((p, i) => (
            <View key={p.id} style={[styles.dot, i === index % 24 && styles.dotOn]} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  btn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  counter: { color: 'rgba(255,255,255,0.85)' },
  dots: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotOn: { backgroundColor: '#FFFFFF', width: 18 },
});
