import {
  CameraView,
  useCameraPermissions,
  useMicrophonePermissions,
  type CameraMode,
  type FlashMode,
} from 'expo-camera';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Camera, Lock, MicOff, RefreshCcw, X, Zap, ZapOff, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Platform, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraBackground, EmptyState, IconButton, PressableScale, Text, toast } from '@/components/ui';
import { useImport } from '@/features/photos/importer';
import { formatDuration } from '@/features/photos/model';
import type { PickedPhoto } from '@/features/photos/picker';
import { withAutoLockSuspended } from '@/features/security/session';
import { fonts, spacing } from '@/theme';

const MAX_VIDEO_SECONDS = 10 * 60;
const canRecord = Platform.OS !== 'web';

function TopButton({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.86} accessibilityLabel={label} style={styles.topBtn}>
      <Icon size={20} color="#FFFFFF" strokeWidth={2.2} />
    </PressableScale>
  );
}

function PermissionAsk({ canAsk, onAsk }: { canAsk: boolean; onAsk: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.fallback,
        { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.xl },
      ]}
    >
      <AuroraBackground world="photos" />
      <IconButton icon={X} accessibilityLabel={t('common.close')} onPress={() => router.back()} />
      <View style={styles.fallbackBody}>
        <EmptyState
          icon={Camera}
          gradient="photos"
          title={t('photos.camera.permissionTitle')}
          body={t('photos.camera.permissionBody')}
          ctaLabel={canAsk ? t('photos.camera.permissionCta') : t('photos.camera.openSettings')}
          onCta={canAsk ? onAsk : () => void Linking.openSettings()}
        />
      </View>
    </View>
  );
}

const FLASH_ORDER: FlashMode[] = ['off', 'auto', 'on'];

export default function PrivateCamera() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { album } = useLocalSearchParams<{ album?: string }>();
  const albumId = album && album !== 'all' && album !== 'favorites' && album !== 'videos' ? album : null;
  const [permission, requestPermission] = useCameraPermissions();
  const [mic, requestMic] = useMicrophonePermissions();
  const camera = useRef<CameraView>(null);

  const [mode, setMode] = useState<CameraMode>('picture');
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [flash, setFlash] = useState<FlashMode>('off');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const recordStart = useRef(0);

  const importing = useImport((s) => s.phase === 'running');
  const preview = useImport((s) => s.preview);
  const lastId = useImport((s) => s.imported[s.imported.length - 1]);

  const flashOverlay = useSharedValue(0);
  const flashStyle = useAnimatedStyle(() => ({ opacity: flashOverlay.value }));
  const shutterInner = useSharedValue(1);
  const innerStyle = useAnimatedStyle(() => ({ transform: [{ scale: shutterInner.value }] }));

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setElapsed(Date.now() - recordStart.current), 250);
    return () => clearInterval(id);
  }, [recording]);

  if (!permission) return <View style={styles.root} />;
  if (!permission.granted) {
    return (
      <PermissionAsk
        canAsk={permission.canAskAgain}
        onAsk={() => void withAutoLockSuspended(() => requestPermission())}
      />
    );
  }

  const save = (picked: PickedPhoto) => {
    void useImport.getState().start([picked], albumId);
  };

  const takePhoto = async () => {
    const cam = camera.current;
    if (!cam || !ready || busy) return;
    setBusy(true);
    shutterInner.set(withSequence(withTiming(0.82, { duration: 90 }), withSpring(1)));
    flashOverlay.set(withSequence(withTiming(0.85, { duration: 60 }), withTiming(0, { duration: 260 })));
    try {
      const shot = await cam.takePictureAsync({ quality: 1, exif: true, shutterSound: true });
      if (shot?.uri) {
        save({
          kind: 'image',
          uri: shot.uri,
          width: shot.width,
          height: shot.height,
          mime: shot.format === 'png' ? 'image/png' : 'image/jpeg',
          size: null,
          name: null,
          assetId: null,
          exif: (shot.exif as Record<string, unknown> | undefined) ?? null,
          source: 'camera',
        });
      }
    } catch {
      toast(t('photos.camera.failed'));
    } finally {
      setBusy(false);
    }
  };

  const toggleRecording = async () => {
    const cam = camera.current;
    if (!cam || !ready) return;
    if (recording) {
      cam.stopRecording();
      return;
    }
    setRecording(true);
    setElapsed(0);
    recordStart.current = Date.now();
    try {
      const result = await cam.recordAsync({ maxDuration: MAX_VIDEO_SECONDS });
      const durationMs = Date.now() - recordStart.current;
      if (result?.uri) {
        const ext = result.uri.split('.').pop()?.toLowerCase();
        save({
          kind: 'video',
          uri: result.uri,
          width: 0,
          height: 0,
          mime: ext === 'mov' ? 'video/quicktime' : 'video/mp4',
          size: null,
          name: null,
          assetId: null,
          exif: null,
          durationMs,
          source: 'camera',
        });
      }
    } catch {
      toast(t('photos.camera.failed'));
    } finally {
      setRecording(false);
    }
  };

  const switchMode = async (next: CameraMode) => {
    if (recording || next === mode) return;
    if (next === 'video' && mic && !mic.granted && mic.canAskAgain) {
      await withAutoLockSuspended(() => requestMic());
    }
    setReady(false);
    setMode(next);
  };

  const cycleFlash = () => setFlash((f) => FLASH_ORDER[(FLASH_ORDER.indexOf(f) + 1) % FLASH_ORDER.length]!);
  const flashLabel =
    mode === 'video'
      ? flash === 'off'
        ? t('photos.camera.torchOff')
        : t('photos.camera.torchOn')
      : t(`photos.camera.flash${flash === 'off' ? 'Off' : flash === 'on' ? 'On' : 'Auto'}`);

  const muted = mode === 'video' && !mic?.granted;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <CameraView
        ref={camera}
        style={StyleSheet.absoluteFill}
        facing={facing}
        mode={mode}
        flash={mode === 'picture' ? flash : 'off'}
        enableTorch={mode === 'video' && flash !== 'off'}
        mute={muted}
        animateShutter={false}
        onCameraReady={() => setReady(true)}
        onMountError={() => toast(t('photos.camera.unavailable'))}
      />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.flash, flashStyle]} />

      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        <TopButton icon={X} label={t('common.close')} onPress={() => router.back()} />
        {recording ? (
          <Animated.View entering={FadeIn} style={styles.timer}>
            <View style={styles.recDot} />
            <Text variant="label" style={styles.timerText}>
              {formatDuration(elapsed)}
            </Text>
          </Animated.View>
        ) : (
          <View style={styles.privatePill}>
            <Lock size={12} color="#FFFFFF" strokeWidth={2.6} />
            <Text variant="caption" style={styles.privateText}>
              {t('photos.camera.private')}
            </Text>
          </View>
        )}
        <TopButton icon={flash === 'off' ? ZapOff : Zap} label={flashLabel} onPress={cycleFlash} />
      </View>

      {muted && (
        <View style={[styles.muted, { top: insets.top + 64 }]}>
          <MicOff size={13} color="#FFFFFF" strokeWidth={2.4} />
          <Text variant="caption" style={styles.privateText}>
            {t('photos.camera.micMuted')}
          </Text>
        </View>
      )}

      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.xl }]}>
        {canRecord && (
          <View style={styles.modes}>
            {(['picture', 'video'] as const).map((m) => (
              <PressableScale
                key={m}
                onPress={() => void switchMode(m)}
                scaleTo={0.92}
                accessibilityRole="tab"
                accessibilityState={{ selected: mode === m }}
              >
                <Text variant="label" style={[styles.modeText, mode === m && styles.modeOn]}>
                  {m === 'picture' ? t('photos.camera.photo') : t('photos.camera.video')}
                </Text>
              </PressableScale>
            ))}
          </View>
        )}
        <View style={styles.controls}>
          <PressableScale
            onPress={() =>
              lastId &&
              router.push({ pathname: '/photos/viewer', params: { album: albumId ?? 'all', id: lastId } })
            }
            disabled={!lastId}
            scaleTo={0.9}
            accessibilityLabel={t('photos.camera.last')}
            style={styles.thumb}
          >
            {preview ? (
              <Animated.View
                key={preview.length}
                entering={ZoomIn.springify().damping(14)}
                style={StyleSheet.absoluteFill}
              >
                <Image
                  source={{ uri: preview }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  cachePolicy="none"
                />
              </Animated.View>
            ) : null}
            {importing && (
              <View style={styles.thumbBusy}>
                <ActivityIndicator color="#FFFFFF" size="small" />
              </View>
            )}
          </PressableScale>

          <PressableScale
            onPress={mode === 'picture' ? takePhoto : toggleRecording}
            scaleTo={0.92}
            haptic="press"
            accessibilityLabel={
              mode === 'picture'
                ? t('photos.camera.shutter')
                : recording
                  ? t('photos.camera.stop')
                  : t('photos.camera.record')
            }
            style={styles.shutter}
          >
            <Animated.View
              style={[
                mode === 'picture' ? styles.shutterPhoto : recording ? styles.shutterStop : styles.shutterRec,
                innerStyle,
              ]}
            />
          </PressableScale>

          <PressableScale
            onPress={() => {
              if (recording) return;
              setReady(false);
              setFacing((f) => (f === 'back' ? 'front' : 'back'));
            }}
            scaleTo={0.86}
            accessibilityLabel={t('photos.camera.flip')}
            style={styles.flip}
          >
            <RefreshCcw size={22} color="#FFFFFF" strokeWidth={2.2} />
          </PressableScale>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  flash: { backgroundColor: '#FFFFFF' },
  fallback: { flex: 1, paddingHorizontal: spacing.gutter },
  fallbackBody: { flex: 1, justifyContent: 'center' },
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
  topBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  privatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(78,127,98,0.85)',
  },
  privateText: { color: '#FFFFFF', fontFamily: fonts.semibold },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(181,82,74,0.92)',
  },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF' },
  timerText: { color: '#FFFFFF', fontFamily: fonts.monoMedium },
  muted: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: spacing.lg,
    backgroundColor: 'rgba(0,0,0,0.38)',
    gap: spacing.lg,
  },
  modes: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
  modeText: { color: 'rgba(255,255,255,0.6)', letterSpacing: 1.2, textTransform: 'uppercase', fontSize: 13 },
  modeOn: { color: '#C9A66B' },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 36,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  thumbBusy: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  shutter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterPhoto: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#FFFFFF' },
  shutterRec: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#B5524A' },
  shutterStop: { width: 30, height: 30, borderRadius: 8, backgroundColor: '#B5524A' },
  flip: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
});
