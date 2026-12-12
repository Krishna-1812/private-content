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
  /**
   * Apple-like fluid motion: quick, critically damped, no visible bounce, and
   * it picks up from wherever it is when interrupted. The default for
   * movement that follows a finger or a page.
   */
  fluid: { duration: 420, dampingRatio: 0.9 } satisfies WithSpringConfig,
  /** Fluid, but quicker: small things such as chips, rows and headers. */
  snappy: { duration: 300, dampingRatio: 0.94 } satisfies WithSpringConfig,
  /** A card flying into its page: a touch slower, with the faintest settle. */
  hero: { duration: 520, dampingRatio: 0.84 } satisfies WithSpringConfig,
} as const;

export const timings = {
  fast: { duration: 160, easing: Easing.out(Easing.cubic) } satisfies WithTimingConfig,
  base: { duration: 280, easing: Easing.out(Easing.cubic) } satisfies WithTimingConfig,
  slow: { duration: 520, easing: Easing.bezier(0.22, 1, 0.36, 1) } satisfies WithTimingConfig,
} as const;

/** Stagger delay between list items appearing, in ms. */
export const STAGGER = 55;
