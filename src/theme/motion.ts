import { Easing, type WithSpringConfig, type WithTimingConfig } from 'react-native-reanimated';

/** Spring presets — every interaction in My Wallet is physical, never linear. */
export const springs = {
  /** Snappy press feedback. */
  press: { damping: 18, stiffness: 420, mass: 0.6 } satisfies WithSpringConfig,
  /** Default for layout / entrance motion. */
  gentle: { damping: 20, stiffness: 180, mass: 0.9 } satisfies WithSpringConfig,
  /** Bouncy, playful — for success moments & the add button. */
  bouncy: { damping: 11, stiffness: 220, mass: 0.8 } satisfies WithSpringConfig,
  /** Heavy, luxurious — for cards and sheets. */
  heavy: { damping: 26, stiffness: 160, mass: 1.2 } satisfies WithSpringConfig,
} as const;

export const timings = {
  fast: { duration: 160, easing: Easing.out(Easing.cubic) } satisfies WithTimingConfig,
  base: { duration: 280, easing: Easing.out(Easing.cubic) } satisfies WithTimingConfig,
  slow: { duration: 520, easing: Easing.bezier(0.22, 1, 0.36, 1) } satisfies WithTimingConfig,
} as const;

/** Stagger delay between list items appearing, in ms. */
export const STAGGER = 55;
