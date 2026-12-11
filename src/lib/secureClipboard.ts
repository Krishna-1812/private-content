import * as Clipboard from 'expo-clipboard';
import { AppState, Platform } from 'react-native';

import { haptics } from './haptics';

/**
 * Copies a secret and wipes it from the clipboard after a short time —
 * unless something else has been copied since.
 *
 * iOS pauses timers in the background, so the wipe also runs the next time
 * My Wallet comes back to the foreground after the deadline. On Android the copy
 * is flagged sensitive, which hides it from keyboard and system previews.
 */
export const CLIPBOARD_CLEAR_MS = 60_000;

interface Pending {
  deadline: number;
  timer: ReturnType<typeof setTimeout>;
  replaced: boolean;
}

let pending: Pending | null = null;
let listenersReady = false;
let ignoreChangesUntil = 0;

async function clearNow() {
  const p = pending;
  pending = null;
  if (!p) return;
  clearTimeout(p.timer);
  if (p.replaced) return; // the user copied something else: leave it alone
  ignoreChangesUntil = Date.now() + 500;
  try {
    await Clipboard.setStringAsync('');
  } catch {
    // ignore
  }
}

function ensureListeners() {
  if (listenersReady) return;
  listenersReady = true;
  try {
    Clipboard.addClipboardListener(() => {
      if (pending && Date.now() > ignoreChangesUntil) pending.replaced = true;
    });
  } catch {
    // not available on every platform
  }
  AppState.addEventListener('change', (state) => {
    if (state === 'active' && pending && Date.now() >= pending.deadline) void clearNow();
  });
}

export async function copySecret(value: string, clearAfterMs = CLIPBOARD_CLEAR_MS): Promise<void> {
  // First, while still inside the tap (the web only allows haptics there).
  haptics.copy();
  ensureListeners();
  if (pending) clearTimeout(pending.timer);
  ignoreChangesUntil = Date.now() + 500;
  await Clipboard.setStringAsync(value, Platform.OS === 'android' ? { android: { isSensitive: true } } : {});
  pending = {
    deadline: Date.now() + clearAfterMs,
    timer: setTimeout(() => void clearNow(), clearAfterMs),
    replaced: false,
  };
}
