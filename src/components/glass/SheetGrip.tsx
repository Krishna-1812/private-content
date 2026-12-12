import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptics } from '@/lib/haptics';
import { colors, spacing } from '@/theme';
import { springs } from '@/theme/motion';

/** How far down a sheet has to be pulled before letting go closes it. */
const CLOSE_AT = 110;
/** A quick flick closes it from any distance. */
const FLICK = 900;

/**
 * Pull a sheet down to close it. The sheet follows the finger, a detent tick
 * says when letting go will close it, and it springs back if you change your
 * mind. Pulling up only stretches it a little, like iOS.
 */
export function useSheetDrag(open: boolean, onDismiss: () => void) {
  const drag = useSharedValue(0);
  const armed = useSharedValue(false);

  // A fresh sheet always starts in place.
  useEffect(() => {
    if (open) drag.set(0);
  }, [open, drag]);

  const tick = () => haptics.detent();

  const gesture = usePanGesture({
    enabled: open,
    activeOffsetY: [-6, 6],
    onUpdate: (e) => {
      'worklet';
      const y = e.translationY;
      drag.set(y >= 0 ? y : -Math.sqrt(-y) * 3);
      const over = y > CLOSE_AT;
      if (over !== armed.get()) {
        armed.set(over);
        scheduleOnRN(tick);
      }
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > CLOSE_AT || e.velocityY > FLICK) scheduleOnRN(onDismiss);
      else drag.set(withSpring(0, springs.fluid));
    },
    onFinalize: () => {
      'worklet';
      armed.set(false);
    },
  });

  return { drag, gesture };
}

/**
 * The top of a sheet: the grabber, plus whatever sits under it (a title).
 * Dragging anywhere in it moves the sheet.
 */
export function SheetGrip({
  gesture,
  children,
}: {
  gesture: ReturnType<typeof useSheetDrag>['gesture'];
  children?: ReactNode;
}) {
  return (
    <GestureDetector gesture={gesture}>
      <View style={styles.grip}>
        <View style={styles.grabber} />
        {children}
      </View>
    </GestureDetector>
  );
}

/** Lets the backdrop thin out as the sheet is pulled away. */
export function dragFade(drag: SharedValue<number>) {
  'worklet';
  return Math.max(0, 1 - Math.max(0, drag.get()) / 400);
}

const styles = StyleSheet.create({
  grip: { paddingTop: spacing.xs },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.hairlineStrong,
    marginBottom: spacing.md,
  },
});
