/**
 * Escalating lockout after wrong PINs.
 *
 *   attempts 1–4 → no delay
 *   5 → 30 s · 6 → 1 min · 7 → 5 min · 8 → 15 min · 9+ → 1 h each
 *
 * State is persisted in the Keychain/Keystore so it survives app restarts.
 */
export interface LockoutState {
  failures: number;
  lockedUntil: number; // epoch ms, 0 = not locked
}

export const FREE_ATTEMPTS = 4;
const SCHEDULE_MS = [30_000, 60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000];

export const initialLockout: LockoutState = { failures: 0, lockedUntil: 0 };

export function lockoutDurationFor(failures: number): number {
  if (failures <= FREE_ATTEMPTS) return 0;
  const idx = Math.min(failures - FREE_ATTEMPTS - 1, SCHEDULE_MS.length - 1);
  return SCHEDULE_MS[idx]!;
}

export function registerFailure(state: LockoutState, now: number): LockoutState {
  const failures = state.failures + 1;
  const duration = lockoutDurationFor(failures);
  return { failures, lockedUntil: duration ? now + duration : 0 };
}

export function remainingLockMs(state: LockoutState, now: number): number {
  return Math.max(0, state.lockedUntil - now);
}

/** Wrong attempts left before the next lockout kicks in (for UI hints). */
export function attemptsBeforeLockout(state: LockoutState): number {
  if (state.failures < FREE_ATTEMPTS) return FREE_ATTEMPTS + 1 - state.failures;
  return 1;
}

export function formatDuration(ms: number): string {
  const s = Math.ceil(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m < 60) return rem ? `${m}m ${rem}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return mm ? `${h}h ${mm}m` : `${h}h`;
}
