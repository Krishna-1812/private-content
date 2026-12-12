import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';

import { springs, STAGGER } from '@/theme/motion';

/**
 * Living lists: rows rise in, fade away when removed, and the rows around
 * them glide into their new places, so adding, deleting, filtering and
 * searching all read as one movement. Layout animations follow the phone's
 * Reduce Motion setting on their own.
 */

/** How the rows that stay glide to their new places. */
export const glide = LinearTransition.springify(springs.snappy.duration).dampingRatio(
  springs.snappy.dampingRatio,
);

/** A row arriving. Only the first few are staggered, so long lists stay quick. */
export const rise = (index = 0) =>
  FadeInDown.springify(springs.fluid.duration)
    .dampingRatio(springs.fluid.dampingRatio)
    .delay(Math.min(index, 8) * Math.round(STAGGER * 0.6));

/** A row leaving: a quick fade, so the gap closes right behind it. */
export const leave = FadeOut.duration(160);

/** One row of a living list. Give it the row's key. */
export function LivingItem({
  index = 0,
  children,
  style,
}: {
  index?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Animated.View style={style} entering={rise(index)} exiting={leave} layout={glide}>
      {children}
    </Animated.View>
  );
}

/**
 * Something that swaps in place, such as an empty message or a filter's
 * results. Change its `key` to cross-fade to the new content.
 */
export function Swap({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View style={style} entering={FadeIn.duration(220)} exiting={leave} layout={glide}>
      {children}
    </Animated.View>
  );
}
