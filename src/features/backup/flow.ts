import Constants from 'expo-constants';

import { getMediaStore } from '@/features/media/mediaStore';
import { wipeAllMedia } from '@/features/media/wipe';
import { logActivity } from '@/features/security/activity';
import { wipe } from '@/features/security/crypto/bytes';
import { getVault, useSession } from '@/features/security/session';
import { DEFAULT_PREFS, endSession, type VaultSession } from '@/features/security/vaultService';

import {
  estimateBackup,
  importBackup,
  openBackup,
  verifyBackup,
  writeBackup,
  type BackupSummary,
} from './backup';
import { backupFileName, startBackupFile } from './files';
import type { ByteSource } from './format';

export class BackupInterruptedError extends Error {
  constructor() {
    super('My Wallet locked during the backup');
    this.name = 'BackupInterruptedError';
  }
}

const appVersion = () => Constants.expoConfig?.version ?? '1.0.0';

/** Approximate size of a backup of the open vault, in bytes. */
export async function backupSizeEstimate(): Promise<number> {
  const session = useSession.getState().session;
  if (!session) return 0;
  const { db } = await getVault();
  return estimateBackup(db, await getMediaStore(session.vaultId), session.vaultId);
}

/** Writes the open vault into a .mywallet file and hands it to the share sheet. */
export async function makeBackup(
  onProgress: (fraction: number) => void,
): Promise<BackupSummary & { name: string; at: number }> {
  const state = useSession.getState();
  const session = state.session;
  if (!session) throw new BackupInterruptedError();
  const epoch = state.lockEpoch;
  const { db } = await getVault();
  const at = Date.now();
  const name = backupFileName(at);
  const out = startBackupFile(name);
  let summary: BackupSummary;
  try {
    summary = await writeBackup({
      session,
      db,
      media: await getMediaStore(session.vaultId),
      prefs: state.prefs,
      appVersion: appVersion(),
      now: at,
      onProgress,
      sink: {
        async write(bytes) {
          // If My Wallet locks mid-way, stop: the keys are gone and the file would be incomplete.
          if (useSession.getState().lockEpoch !== epoch) throw new BackupInterruptedError();
          await out.sink.write(bytes);
        },
      },
    });
  } catch (e) {
    out.discard();
    throw e;
  }
  await out.deliver();
  if (!session.decoy) await useSession.getState().setPrefs({ lastBackupAt: at });
  void logActivity('export', 'backup');
  return { ...summary, name, at };
}

export type RestorePhase = 'checking' | 'restoring';

/**
 * Restores a backup over whatever is on this phone. The backup is fully
 * decrypted and checked first; only then is the current vault erased and
 * replaced. Returns the restored vault's session — the caller asks for a
 * new PIN (the old PIN is tied to the old phone).
 */
export async function restoreBackup(
  source: ByteSource,
  words: string[],
  onProgress: (phase: RestorePhase, fraction: number) => void,
): Promise<VaultSession> {
  if (useSession.getState().session?.decoy) throw new Error('Not available');
  const opened = await openBackup(source, words);
  try {
    await verifyBackup(opened, { onProgress: (f) => onProgress('checking', f) });

    // Point of no return: clear this phone, then write the backup in.
    const { service, db } = await getVault();
    const old = useSession.getState().session;
    await service.eraseEverything();
    wipeAllMedia();
    const { prefs } = await importBackup(opened, {
      db,
      media: getMediaStore,
      onProgress: (f) => onProgress('restoring', f),
    });
    await service.setPrefs({
      ...DEFAULT_PREFS,
      ...prefs,
      biometricsEnabled: false,
      lastBackupAt: opened.preamble.createdAt,
    });
    const restored = await service.unlockWithRecovery(words);
    if (!restored) throw new Error('Restored vault did not open');

    endSession(old);
    useSession.setState((s) => ({
      session: null,
      alert: null,
      pendingRecovery: restored,
      lockEpoch: s.lockEpoch + 1,
    }));
    await useSession.getState().init(); // → status "locked", with the restored vault pending a new PIN
    return restored;
  } finally {
    wipe(opened.vaultKey);
    source.close?.();
  }
}
