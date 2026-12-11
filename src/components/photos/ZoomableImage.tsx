import { Image } from 'expo-image';
import { ImageOff } from 'lucide-react-native';
import { memo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptics } from '@/lib/haptics';
import type { PhotoItem } from '@/features/photos/model';
import { usePhotoUri } from '@/features/photos/photoCache';

const MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2.6;
const SPRING = { damping: 22, stiffness: 220, mass: 0.8 };

/** Largest size that fits inside the box, keeping the photo's shape. */
export function containSize(w: number, h: number, boxW: number, boxH: number) {
  if (!w || !h) return { width: boxW, height: boxH };
  const s = Math.min(boxW / w, boxH / h);
  return { width: w * s, height: h * s };
}

export interface ZoomableImageProps {
  photo: PhotoItem;
  width: number;
  height: number;
  /** Only the visible page (and neighbours) decrypt the full image. */
  active: boolean;
  /** 0 → 1 while swiping down to close; the screen fades with it. */
  dismiss: SharedValue<number>;
  onTap: () => void;
  onZoomChange: (zoomed: boolean) => void;
  onDismiss: () => void;
}

/** One viewer page: pinch / double-tap to zoom, drag when zoomed, swipe down to close. */
export const ZoomableImage = memo(function ZoomableImage({
  photo,
  width,
  height,
  active,
  dismiss,
  onTap,
  onZoomChange,
  onDismiss,
}: ZoomableImageProps) {
  const thumb = usePhotoUri(photo, 'thumb');
  const full = usePhotoUri(active ? photo : undefined, 'display');
  const fit = containSize(photo.data.display.width, photo.data.display.height, width, height);

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const savedTx = useSharedValue(0);
  const savedTy = useSharedValue(0);
  const dragY = useSharedValue(0);
  const zoomed = useSharedValue(false);
  const notZoomed = useSharedValue(true);

  const tick = () => haptics.detent();
  const thud = () => haptics.tap();
  /** Past the point where letting go closes the viewer: a tick going over, a softer one coming back. */
  const armed = useSharedValue(false);
  const arm = (on: boolean) => (on ? haptics.detent() : haptics.dragEnd());

  const setZoomed = (z: boolean) => {
    'worklet';
    if (zoomed.value === z) return;
    zoomed.value = z;
    notZoomed.value = !z;
    scheduleOnRN(onZoomChange, z);
  };

  const clampX = (x: number, s: number) => {
    'worklet';
    const max = Math.max(0, (fit.width * s - width) / 2);
    return Math.min(max, Math.max(-max, x));
  };
  const clampY = (y: number, s: number) => {
    'worklet';
    const max = Math.max(0, (fit.height * s - height) / 2);
    return Math.min(max, Math.max(-max, y));
  };

  const settle = (s: number, x: number, y: number) => {
    'worklet';
    const target = Math.min(MAX_SCALE, Math.max(1, s));
    const nx = target === 1 ? 0 : clampX(x, target);
    const ny = target === 1 ? 0 : clampY(y, target);
    scale.value = withSpring(target, SPRING);
    tx.value = withSpring(nx, SPRING);
    ty.value = withSpring(ny, SPRING);
    savedScale.value = target;
    savedTx.value = nx;
    savedTy.value = ny;
    setZoomed(target > 1.01);
  };

  const pinch = usePinchGesture({
    onUpdate: (e) => {
      'worklet';
      const next = Math.min(MAX_SCALE * 1.2, Math.max(0.7, savedScale.value * e.scale));
      // Zoom towards the fingers.
      const fx = e.focalX - width / 2;
      const fy = e.focalY - height / 2;
      const k = next / savedScale.value;
      tx.value = fx - (fx - savedTx.value) * k;
      ty.value = fy - (fy - savedTy.value) * k;
      scale.value = next;
    },
    onDeactivate: () => {
      'worklet';
      settle(scale.value, tx.value, ty.value);
    },
  });

  const panZoomed = usePanGesture({
    enabled: zoomed,
    maxPointers: 1,
    onUpdate: (e) => {
      'worklet';
      tx.value = savedTx.value + e.translationX;
      ty.value = savedTy.value + e.translationY;
    },
    onDeactivate: (e) => {
      'worklet';
      const nx = clampX(tx.value + e.velocityX * 0.08, scale.value);
      const ny = clampY(ty.value + e.velocityY * 0.08, scale.value);
      tx.value = withSpring(nx, SPRING);
      ty.value = withSpring(ny, SPRING);
      savedTx.value = nx;
      savedTy.value = ny;
    },
  });

  const panDismiss = usePanGesture({
    enabled: notZoomed,
    maxPointers: 1,
    activeOffsetY: 12,
    failOffsetX: [-14, 14],
    onUpdate: (e) => {
      'worklet';
      dragY.value = Math.max(0, e.translationY);
      dismiss.value = Math.min(1, dragY.value / (height * 0.45));
      const over = e.translationY > 120;
      if (over !== armed.value) {
        armed.value = over;
        scheduleOnRN(arm, over);
      }
    },
    onDeactivate: (e) => {
      'worklet';
      armed.value = false;
      if (e.translationY > 120 || e.velocityY > 900) {
        dragY.value = withTiming(height, { duration: 180 });
        dismiss.value = withTiming(1, { duration: 180 });
        scheduleOnRN(thud);
        scheduleOnRN(onDismiss);
      } else {
        dragY.value = withSpring(0, SPRING);
        dismiss.value = withSpring(0, SPRING);
      }
    },
  });

  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    maxDistance: 24,
    onActivate: (e) => {
      'worklet';
      scheduleOnRN(tick);
      if (savedScale.value > 1.01) {
        settle(1, 0, 0);
      } else {
        const fx = e.x - width / 2;
        const fy = e.y - height / 2;
        settle(DOUBLE_TAP_SCALE, -fx * (DOUBLE_TAP_SCALE - 1), -fy * (DOUBLE_TAP_SCALE - 1));
      }
    },
  });

  const singleTap = useTapGesture({
    maxDistance: 10,
    onActivate: () => {
      'worklet';
      scheduleOnRN(onTap);
    },
  });

  const taps = useExclusiveGestures(doubleTap, singleTap);
  const gesture = useSimultaneousGestures(pinch, panZoomed, panDismiss, taps);

  const imageStyle = useAnimatedStyle(() => {
    const shrink = 1 - Math.min(0.25, dragY.value / (height * 2));
    return {
      transform: [
        { translateX: tx.value },
        { translateY: ty.value + dragY.value },
        { scale: scale.value * shrink },
      ],
    };
  });

  const uri = full.uri ?? thumb.uri;
  const failed = full.failed && !thumb.uri;

  return (
    <GestureDetector gesture={gesture}>
      <View style={[styles.page, { width, height }]} collapsable={false}>
        {/* pointerEvents none: on web an <img> would start a native drag and cancel the gesture. */}
        <Animated.View style={[{ width: fit.width, height: fit.height }, imageStyle]} pointerEvents="none">
          {uri ? (
            <Image
              source={{ uri }}
              style={StyleSheet.absoluteFill}
              contentFit="contain"
              transition={full.uri ? 160 : 0}
              cachePolicy="none"
              accessibilityIgnoresInvertColors
            />
          ) : null}
        </Animated.View>
        {failed ? (
          <View style={styles.overlay} pointerEvents="none">
            <ImageOff size={28} color="rgba(255,255,255,0.6)" strokeWidth={1.8} />
          </View>
        ) : active && !full.uri ? (
          <View style={styles.overlay} pointerEvents="none">
            <ActivityIndicator color="rgba(255,255,255,0.75)" />
          </View>
        ) : null}
      </View>
    </GestureDetector>
  );
});

const styles = StyleSheet.create({
  page: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
