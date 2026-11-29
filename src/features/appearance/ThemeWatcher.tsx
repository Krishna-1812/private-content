import { useEffect } from 'react';
import { Appearance, AppState, Platform } from 'react-native';

import { useSession } from '@/features/security/session';

import { restartForAppearance, schemeIsStale, useAppearance } from './store';

/**
 * Keeps the app's look in step with the phone. Every stylesheet is built once
 * at launch, so when the phone switches between light and dark the app
 * restarts quietly at a calm moment: while it's in the background, or while
 * the vault is locked (nothing open, nothing lost).
 */
export function ThemeWatcher() {
  const status = useSession((s) => s.status);
  const pending = useAppearance((s) => s.pending);
  const markPending = useAppearance((s) => s.markPending);

  // Notice the phone (or browser) changing scheme.
  useEffect(() => {
    const check = () => markPending(schemeIsStale());
    if (Platform.OS === 'web') {
      const mq = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
      mq?.addEventListener?.('change', check);
      return () => mq?.removeEventListener?.('change', check);
    }
    const sub = Appearance.addChangeListener(check);
    return () => sub.remove();
  }, [markPending]);

  // Restart when it's calm.
  useEffect(() => {
    if (!pending) return;
    if (status === 'locked') {
      restartForAppearance();
      return;
    }
    if (Platform.OS === 'web') {
      const onHide = () => document.visibilityState === 'hidden' && restartForAppearance();
      document.addEventListener('visibilitychange', onHide);
      return () => document.removeEventListener('visibilitychange', onHide);
    }
    const sub = AppState.addEventListener('change', (s) => s === 'background' && restartForAppearance());
    return () => sub.remove();
  }, [pending, status]);

  return null;
}
