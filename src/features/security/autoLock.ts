/** Auto-lock choices offered in Settings (ms; 0 = immediately). */
export const AUTO_LOCK_OPTIONS = [0, 30_000, 60_000, 5 * 60_000] as const;

/**
 * Decides whether returning to the app should lock it.
 * `leftAt` is when My Wallet went to the background (null = it never did).
 */
export function shouldLockOnReturn(leftAt: number | null, now: number, autoLockMs: number): boolean {
  if (leftAt === null) return false;
  return now - leftAt >= autoLockMs;
}
