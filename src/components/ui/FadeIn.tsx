import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';

import { STAGGER } from '@/theme/motion';

/** Staggered spring entrance: content rises gently into place. */
export function FadeIn({
  index = 0,
  children,
  style,
}: {
  index?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <Animated.View
      style={style}
      entering={
        reduceMotion
          ? undefined
          : FadeInDown.springify()
              .damping(18)
              .stiffness(140)
              .delay(80 + index * STAGGER)
      }
    >
      {children}
    </Animated.View>
  );
}
