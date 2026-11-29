import { track } from '@/features/analytics/track';

import { getVault, useSession } from './session';
import type { LogEventType, VaultSession } from './vaultService';

/** Adds a sealed entry to the activity log. Never throws: logging must not break anything. */
export async function logActivity(type: LogEventType, detail?: string, photo?: string) {
  // Usage analytics (cloud copy only): what happened, e.g. "share:card", never contents.
  if (type !== 'failedPin') track(type, detail ? { detail: detail.slice(0, 60) } : undefined);
  try {
    const { service } = await getVault();
    await service.appendLog({ type, ...(detail ? { detail } : {}), ...(photo ? { photo } : {}) });
  } catch {
    // ignore
  }
}

/** Bookkeeping after any successful unlock. */
export async function afterUnlock(
  session: VaultSession,
  how: 'pin' | 'biometric' | 'recovery',
  failedBefore = 0,
) {
  track('unlock', { how, failedBefore });
  try {
    const { service } = await getVault();
    if (!session.decoy) await service.ensureLogKeys(session);
  } catch {
    // ignore
  }
  await logActivity(
    session.decoy
      ? 'unlockDecoy'
      : how === 'pin'
        ? 'unlockPin'
        : how === 'biometric'
          ? 'unlockBiometric'
          : 'unlockRecovery',
  );
  if (!session.decoy && failedBefore > 0) useSession.getState().setAlert({ failedAttempts: failedBefore });
}
