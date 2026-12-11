import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { ImageOff, Play } from 'lucide-react-native';
import { memo, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  usePanGesture,
  useTapGesture,
  useExclusiveGestures,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { PressableScale, Text } from '@/components/ui';
import { getMediaStore } from '@/features/media/mediaStore';
import { decryptToTempFile, releaseTempFile } from '@/features/media/tempFiles';
import { b64 } from '@/features/security/crypto/bytes';
import { currentVaultId } from '@/features/photos/library';
import { exportName, formatDuration, type PhotoItem } from '@/features/photos/model';
import { usePhotoUri } from '@/features/photos/photoCache';
import { haptics } from '@/lib/haptics';
import { fonts } from '@/theme';

import { ProgressRing } from './ProgressRing';
import { containSize } from './ZoomableImage';

function Player({ uri, width, height }: { uri: string; width: number; height: number }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.play();
  });
  return (
    <VideoView
      player={player}
      style={{ width, height }}
      contentFit="contain"
      nativeControls
      allowsPictureInPicture={false}
      fullscreenOptions={{ enable: false }}
    />
  );
}

/**
 * A video in the viewer: poster first; on Play it's decrypted to a temporary
 * file, which is deleted as soon as you swipe away, close, or My Wallet locks.
 */
interface VideoPageProps {
  photo: PhotoItem;
  width: number;
  height: number;
  active: boolean;
  dismiss: SharedValue<number>;
  onTap: () => void;
  onDismiss: () => void;
}

/** Remounted when the page stops being the current one, which stops playback and frees the decrypted copy. */
export const VideoPage = memo(function VideoPage(props: VideoPageProps) {
  return <VideoInner key={props.active ? 'active' : 'idle'} {...props} />;
});

function VideoInner({ photo, width, height, active, dismiss, onTap, onDismiss }: VideoPageProps) {
  const { t } = useTranslation();
  const poster = usePhotoUri(photo, 'display');
  const thumb = usePhotoUri(photo, 'thumb');
  const [state, setState] = useState<{
    phase: 'poster' | 'loading' | 'ready' | 'error';
    uri: string | null;
    progress: number;
  }>({
    phase: 'poster',
    uri: null,
    progress: 0,
  });
  const fit = containSize(photo.data.display.width, photo.data.display.height, width, height);
  const dragY = useSharedValue(0);
  /** Past the point where letting go closes the video: a tick going over, a softer one coming back. */
  const armed = useSharedValue(false);
  const arm = (on: boolean) => (on ? haptics.detent() : haptics.dragEnd());

  useEffect(() => {
    const uri = state.uri;
    return () => releaseTempFile(uri);
  }, [state.uri]);

  const play = async () => {
    if (!active) return;
    setState({ phase: 'loading', uri: null, progress: 0 });
    try {
      const store = await getMediaStore(currentVaultId());
      const ref = photo.data.original;
      const uri = await decryptToTempFile({
        store,
        name: ref.file,
        fileId: ref.file,
        key: b64.decode(photo.data.key),
        fileName: exportName(photo.data),
        mime: ref.mime,
        onProgress: (progress) => setState((s) => (s.phase === 'loading' ? { ...s, progress } : s)),
      });
      setState((s) => {
        if (s.phase !== 'loading') {
          releaseTempFile(uri);
          return s;
        }
        return { phase: 'ready', uri, progress: 1 };
      });
    } catch {
      setState({ phase: 'error', uri: null, progress: 0 });
    }
  };

  const pan = usePanGesture({
    maxPointers: 1,
    activeOffsetY: 12,
    failOffsetX: [-14, 14],
    onUpdate: (e) => {
      'worklet';
      dragY.set(Math.max(0, e.translationY));
      dismiss.set(Math.min(1, dragY.value / (height * 0.45)));
      const over = e.translationY > 120;
      if (over !== armed.value) {
        armed.set(over);
        scheduleOnRN(arm, over);
      }
    },
    onDeactivate: (e) => {
      'worklet';
      armed.set(false);
      if (e.translationY > 120 || e.velocityY > 900) {
        scheduleOnRN(haptics.tap);
        dismiss.set(withTiming(1, { duration: 180 }));
        scheduleOnRN(onDismiss);
      } else {
        dragY.set(withSpring(0));
        dismiss.set(withSpring(0));
      }
    },
  });
  const tap = useTapGesture({
    maxDistance: 10,
    onActivate: () => {
      'worklet';
      scheduleOnRN(onTap);
    },
  });
  const gesture = useExclusiveGestures(pan, tap);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: dragY.value }, { scale: 1 - Math.min(0.25, dragY.value / (height * 2)) }],
  }));

  if (state.phase === 'ready' && state.uri) {
    return (
      <View style={[styles.page, { width, height }]}>
        <Player uri={state.uri} width={width} height={height * 0.7} />
      </View>
    );
  }

  const posterUri = poster.uri ?? thumb.uri;
  return (
    <GestureDetector gesture={gesture}>
      <View style={[styles.page, { width, height }]} collapsable={false}>
        <Animated.View style={[{ width: fit.width, height: fit.height }, style]} pointerEvents="none">
          {posterUri ? (
            <Image
              source={{ uri: posterUri }}
              style={StyleSheet.absoluteFill}
              contentFit="contain"
              cachePolicy="none"
            />
          ) : null}
        </Animated.View>
        <View style={styles.center} pointerEvents="box-none">
          {state.phase === 'loading' ? (
            <View style={styles.loading}>
              <ProgressRing size={76} stroke={6} progress={state.progress}>
                <Play size={22} color="#FFFFFF" fill="#FFFFFF" />
              </ProgressRing>
              <Text variant="caption" style={styles.caption}>
                {t('photos.video.preparing')}
              </Text>
            </View>
          ) : state.phase === 'error' ? (
            <View style={styles.loading}>
              <ImageOff size={28} color="rgba(255,255,255,0.7)" strokeWidth={1.8} />
              <Text variant="caption" style={styles.caption}>
                {t('photos.video.failed')}
              </Text>
            </View>
          ) : (
            <PressableScale
              onPress={() => void play()}
              scaleTo={0.9}
              haptic="press"
              accessibilityLabel={t('photos.video.play')}
              style={styles.play}
            >
              <View>
                <Play size={30} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2} />
              </View>
            </PressableScale>
          )}
          {state.phase === 'poster' && (
            <Text style={styles.duration}>{formatDuration(photo.data.durationMs)}</Text>
          )}
        </View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  page: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 12 },
  play: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 4,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.6)',
  },
  loading: { alignItems: 'center', gap: 10 },
  caption: { color: 'rgba(255,255,255,0.8)' },
  duration: { color: '#FFFFFF', fontFamily: fonts.semibold, fontSize: 13 },
});
