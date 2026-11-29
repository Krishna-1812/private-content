import { CameraView, useCameraPermissions } from 'expo-camera';
import { File } from 'expo-file-system';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import {
  Camera,
  Check,
  Flashlight,
  FlashlightOff,
  Keyboard,
  ScanLine,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CARD_ASPECT } from '@/components/cards/PaymentCardArt';
import { AuroraBackground, Button, EmptyState, IconButton, Text } from '@/components/ui';
import { lastFour } from '@/features/cards/cardNumber';
import { mergeScan, parseCardText, scanIsComplete, type ScanResult } from '@/features/cards/scanParser';
import { useScanStore } from '@/features/cards/scanStore';
import { recognizeText, textRecognitionAvailable } from '@/features/cards/textRecognition';
import { withAutoLockSuspended } from '@/features/security/session';
import { haptics } from '@/lib/haptics';
import { radii, spacing } from '@/theme';

const FRAME_GAP_MS = 250;
/** Once a number is found, wait this long for the expiry/name before finishing. */
const SETTLE_MS = 2500;

function deleteQuietly(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // already gone
  }
}

function Corner({ style }: { style: object }) {
  return <View style={[styles.corner, style]} />;
}

function FoundPill({ label, value, done }: { label: string; value?: string; done: boolean }) {
  return (
    <View style={[styles.pill, done && styles.pillDone]}>
      <View style={[styles.pillDot, done && styles.pillDotDone]}>
        {done && <Check size={11} color="#FFFFFF" strokeWidth={3.2} />}
      </View>
      <Text variant="label" color={done ? '#FFFFFF' : 'rgba(255,255,255,0.6)'}>
        {done && value ? value : label}
      </Text>
    </View>
  );
}

function Unavailable() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.fallback,
        { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.xl },
      ]}
    >
      <AuroraBackground world="cards" />
      <IconButton icon={X} accessibilityLabel={t('common.close')} onPress={() => router.back()} />
      <View style={styles.fallbackBody}>
        <EmptyState
          icon={ScanLine}
          gradient="cards"
          title={t('cards.scanUnavailableTitle')}
          body={t('cards.scanUnavailableBody')}
          ctaLabel={t('cards.scanManual')}
          onCta={() => router.back()}
        />
      </View>
    </View>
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
      <AuroraBackground world="cards" />
      <IconButton icon={X} accessibilityLabel={t('common.close')} onPress={() => router.back()} />
      <View style={styles.fallbackBody}>
        <EmptyState
          icon={Camera}
          gradient="cards"
          title={t('cards.scanPermissionTitle')}
          body={t('cards.scanPermissionBody')}
          ctaLabel={canAsk ? t('cards.scanPermissionCta') : t('cards.scanOpenSettings')}
          onCta={canAsk ? onAsk : () => void Linking.openSettings()}
          footnote={t('cards.scanPrivacy')}
        />
        <Button label={t('cards.scanManual')} variant="ghost" icon={Keyboard} onPress={() => router.back()} />
      </View>
    </View>
  );
}

export default function CardScanner() {
  if (!textRecognitionAvailable || Platform.OS === 'web') return <Unavailable />;
  return <LiveScanner />;
}

function LiveScanner() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [torch, setTorch] = useState(false);
  const [found, setFound] = useState<ScanResult>({});
  const [finished, setFinished] = useState(false);
  const foundRef = useRef<ScanResult>({});
  const firstNumberAt = useRef<number | null>(null);
  const done = useRef(false);

  const frameW = Math.min(width - spacing.gutter * 2, 380);
  const frameH = frameW / CARD_ASPECT;
  const frameTop = Math.max(insets.top + 110, height * 0.24);

  const sweep = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    sweep.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [sweep, reduceMotion]);
  const lineStyle = useAnimatedStyle(() => ({ transform: [{ translateY: sweep.get() * (frameH - 4) }] }));

  const finish = (result: ScanResult) => {
    if (done.current) return;
    done.current = true;
    useScanStore.getState().set(result);
    haptics.success();
    setFinished(true);
    setTimeout(() => router.back(), 650);
  };

  // Capture → recognise on-device → delete, in a loop, until we're confident.
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const loop = async () => {
      while (!cancelled && !done.current) {
        const cam = camera.current;
        if (!cam) break;
        try {
          const photo = await cam.takePictureAsync({ quality: 0.7, shutterSound: false });
          try {
            const lines = await recognizeText(photo.uri);
            const merged = mergeScan(foundRef.current, parseCardText(lines));
            if (merged.number && !foundRef.current.number) {
              firstNumberAt.current = Date.now();
              haptics.select();
            }
            foundRef.current = merged;
            if (!cancelled) setFound(merged);
          } finally {
            deleteQuietly(photo.uri);
          }
          const r = foundRef.current;
          const settled = firstNumberAt.current && Date.now() - firstNumberAt.current > SETTLE_MS;
          if ((scanIsComplete(r) && r.holder) || (r.number && settled)) {
            finish(r);
            break;
          }
        } catch {
          // A frame failed (camera busy, blur…): just try the next one.
        }
        await new Promise((res) => setTimeout(res, FRAME_GAP_MS));
      }
    };
    void loop();
    return () => {
      cancelled = true;
    };
  }, [ready]);

  if (!permission) return <View style={styles.black} />;
  if (!permission.granted) {
    return (
      <PermissionAsk
        canAsk={permission.canAskAgain}
        onAsk={() => void withAutoLockSuspended(() => requestPermission())}
      />
    );
  }

  const dim = 'rgba(6,16,26,0.62)';
  const sideW = (width - frameW) / 2;

  return (
    <View style={styles.black}>
      <CameraView
        ref={camera}
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        animateShutter={false}
        onCameraReady={() => setReady(true)}
      />

      {/* Dimmed surround with a card-shaped window. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={{ height: frameTop, backgroundColor: dim }} />
        <View style={{ flexDirection: 'row', height: frameH }}>
          <View style={{ width: sideW, backgroundColor: dim }} />
          <View style={{ width: frameW, height: frameH }}>
            <Corner style={styles.tl} />
            <Corner style={styles.tr} />
            <Corner style={styles.bl} />
            <Corner style={styles.br} />
            {!finished && (
              <Animated.View style={[styles.scanLine, lineStyle]}>
                <LinearGradient
                  colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.95)', 'rgba(95,130,112,0)']}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
            )}
            {finished && (
              <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.successBadge}>
                <Check size={36} color="#FFFFFF" strokeWidth={3} />
              </Animated.View>
            )}
          </View>
          <View style={{ width: sideW, backgroundColor: dim }} />
        </View>
        <View style={{ flex: 1, backgroundColor: dim }} />
      </View>

      <View style={[styles.topBar, { top: insets.top + spacing.md }]}>
        <IconButton icon={X} accessibilityLabel={t('common.close')} onPress={() => router.back()} />
        <Text variant="headline" color="#FFFFFF">
          {t('cards.scanTitle')}
        </Text>
        <IconButton
          icon={torch ? FlashlightOff : Flashlight}
          accessibilityLabel={t('cards.scanTorch')}
          onPress={() => setTorch((v) => !v)}
        />
      </View>

      <Animated.View
        entering={FadeIn.delay(200)}
        style={[styles.hintWrap, { top: frameTop + frameH + spacing.xl }]}
        pointerEvents="none"
      >
        <Text variant="callout" color="rgba(255,255,255,0.9)" align="center">
          {found.number ? t('cards.scanReading') : t('cards.scanHint')}
        </Text>
        <View style={styles.pills}>
          <FoundPill
            label={t('cards.scanFoundNumber')}
            value={found.number ? `•• ${lastFour(found.number)}` : undefined}
            done={!!found.number}
          />
          <FoundPill label={t('cards.scanFoundExpiry')} value={found.expiry} done={!!found.expiry} />
          <FoundPill label={t('cards.scanFoundName')} done={!!found.holder} />
        </View>
      </Animated.View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.lg }]}>
        {found.number && !finished ? (
          <Button
            label={t('cards.scanUse')}
            icon={Check}
            onPress={() => finish(foundRef.current)}
            fullWidth
          />
        ) : (
          <Button
            label={t('cards.scanManual')}
            icon={Keyboard}
            variant="secondary"
            onPress={() => router.back()}
            fullWidth
          />
        )}
        <View style={styles.privacy}>
          <ShieldCheck size={14} color="rgba(255,255,255,0.7)" strokeWidth={2.4} />
          <Text variant="caption" color="rgba(255,255,255,0.7)">
            {t('cards.scanPrivacy')}
          </Text>
        </View>
      </View>
    </View>
  );
}

const C = 30;
const T = 4;
const styles = StyleSheet.create({
  black: { flex: 1, backgroundColor: '#0C0B0A' },
  fallback: { flex: 1, paddingHorizontal: spacing.gutter },
  fallbackBody: { flex: 1, justifyContent: 'center', gap: spacing.md },
  corner: { position: 'absolute', width: C, height: C, borderColor: '#FFFFFF' },
  tl: { top: -2, left: -2, borderTopWidth: T, borderLeftWidth: T, borderTopLeftRadius: 22 },
  tr: { top: -2, right: -2, borderTopWidth: T, borderRightWidth: T, borderTopRightRadius: 22 },
  bl: { bottom: -2, left: -2, borderBottomWidth: T, borderLeftWidth: T, borderBottomLeftRadius: 22 },
  br: { bottom: -2, right: -2, borderBottomWidth: T, borderRightWidth: T, borderBottomRightRadius: 22 },
  scanLine: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 0,
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
  },
  successBadge: {
    position: 'absolute',
    alignSelf: 'center',
    top: '50%',
    marginTop: -36,
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#4E7F62',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 12px 28px rgba(95,130,112,0.5)',
  },
  topBar: {
    position: 'absolute',
    left: spacing.gutter,
    right: spacing.gutter,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hintWrap: { position: 'absolute', left: spacing.gutter, right: spacing.gutter, gap: spacing.lg },
  pills: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  pillDone: { backgroundColor: 'rgba(19,174,140,0.85)', borderColor: 'rgba(255,255,255,0.35)' },
  pillDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillDotDone: { borderColor: 'transparent', backgroundColor: 'rgba(255,255,255,0.25)' },
  bottom: { position: 'absolute', left: spacing.gutter, right: spacing.gutter, bottom: 0, gap: spacing.md },
  privacy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
});
