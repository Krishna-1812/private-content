import { useState } from 'react';

import { recentPressAnchor, type Anchor } from './anchor';

/**
 * Keeps a morphing overlay mounted while it shrinks back closed, and grabs
 * the frame of the element that opened it.
 */
export function useMorphPresence(visible: boolean) {
  const [mounted, setMounted] = useState(visible);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setAnchor(recentPressAnchor());
      setMounted(true);
    }
  }
  return { mounted, anchor, onClosed: () => setMounted(false) };
}
