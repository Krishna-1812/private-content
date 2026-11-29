import { AppState, Platform } from 'react-native';

import { randomId } from '@/features/security/crypto/random';

import { deviceInfo } from './device';

/**
 * Usage analytics for friends who turned on the cloud copy and agreed to it.
 * Events say *what* was used (a screen, a feature, a sync result), never vault
 * contents. Nothing is collected without a signed-in, consented account:
 * `track` drops events when there's no token.
 */
interface QueuedEvent {
  name: string;
  at: number;
  sessionId: string;
  screen?: string;
  props?: Record<string, string | number | boolean | null>;
}

type Sender = (body: { device: unknown; events: QueuedEvent[] }) => Promise<void>;

const SESSION_GAP_MS = 30 * 60 * 1000;
const MAX_QUEUE = 500;

let tokenFor: () => string | null = () => null;
let sender: Sender | null = null;
let queue: QueuedEvent[] = [];
let sessionId = randomId();
let activeSince = Date.now();
let backgroundAt: number | null = null;
let currentScreen: string | undefined;
let timer: ReturnType<typeof setInterval> | null = null;
let sending = false;

const snake = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase();

/** Wired by the cloud copy: who is signed in, and how to send. */
export function configureAnalytics(opts: { token: () => string | null; send: Sender }) {
  tokenFor = opts.token;
  sender = opts.send;
}

export function track(name: string, props?: QueuedEvent['props']) {
  if (!tokenFor()) return;
  queue.push({ name: snake(name), at: Date.now(), sessionId, screen: currentScreen, props });
  if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
}

/** Collapses ids in routes so screens group together ("/cards/abc123…" → "/cards/:id"). */
export function normalizeScreen(path: string): string {
  return (
    path
      .split('/')
      .map((seg) => (seg.length >= 10 && /\d/.test(seg) ? ':id' : seg))
      .join('/') || '/'
  );
}

export function trackScreen(path: string) {
  const screen = normalizeScreen(path);
  if (screen === currentScreen) return;
  currentScreen = screen;
  track('screen_view');
}

export async function flushAnalytics() {
  if (sending || !queue.length || !sender || !tokenFor()) return;
  sending = true;
  const batch = queue.slice(0, 200);
  try {
    await sender({ device: await deviceInfo(), events: batch });
    queue = queue.slice(batch.length);
  } catch {
    // keep them for the next try
  } finally {
    sending = false;
  }
}

function newSession() {
  sessionId = randomId();
  activeSince = Date.now();
  track('app_open', { platform: Platform.OS });
}

let started = false;

/** Starts session tracking and error reporting. Call once, after the cloud account has loaded. */
export function startAnalytics() {
  if (started) return;
  started = true;
  newSession();
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      if (backgroundAt && Date.now() - backgroundAt > SESSION_GAP_MS) newSession();
      else activeSince = Date.now();
      backgroundAt = null;
    } else if (state === 'background' && !backgroundAt) {
      backgroundAt = Date.now();
      track('app_background', { durationMs: Date.now() - activeSince });
      void flushAnalytics();
    }
  });
  timer ??= setInterval(() => void flushAnalytics(), 30_000);

  const report = (message: unknown, fatal: boolean) =>
    track('error', {
      message: String(message instanceof Error ? message.message : message).slice(0, 200),
      fatal,
    });
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.addEventListener('error', (e) => report(e.message, false));
    window.addEventListener('unhandledrejection', (e) => report(e.reason, false));
  } else {
    const g = globalThis as {
      ErrorUtils?: {
        getGlobalHandler(): (e: unknown, f?: boolean) => void;
        setGlobalHandler(h: (e: unknown, f?: boolean) => void): void;
      };
    };
    const prev = g.ErrorUtils?.getGlobalHandler();
    g.ErrorUtils?.setGlobalHandler((e, fatal) => {
      report(e, !!fatal);
      void flushAnalytics();
      prev?.(e, fatal);
    });
  }
}

/** For tests. */
export const __analytics = {
  queue: () => queue,
  reset() {
    queue = [];
    currentScreen = undefined;
  },
};
