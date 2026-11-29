import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { Text, type TextProps } from './Text';

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * A number that counts up to its value (and rolls to new values), like an
 * odometer settling. Plain text under Reduce Motion.
 */
export function AnimatedNumber({
  value,
  duration = 700,
  delay = 0,
  format = (n: number) => String(n),
  ...text
}: Omit<TextProps, 'children'> & {
  value: number;
  duration?: number;
  delay?: number;
  format?: (n: number) => string;
}) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (reduceMotion) return;
    const start = from.current;
    if (start === value) return;
    let raf = 0;
    let t0 = 0;
    const timer = setTimeout(() => {
      const step = (now: number) => {
        if (!t0) t0 = now;
        const p = Math.min(1, (now - t0) / duration);
        const n = Math.round(start + (value - start) * ease(p));
        from.current = n;
        setShown(n);
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, delay);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [value, duration, delay, reduceMotion]);

  return <Text {...text}>{format(reduceMotion ? value : shown)}</Text>;
}
