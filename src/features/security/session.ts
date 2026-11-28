import { create } from 'zustand';

import { getBiometricInfo, type BiometricInfo } from './adapters/biometrics';
import { secureKV } from './adapters/secureKV';
import { getVaultDb, type VaultDb } from './adapters/vaultDb';
import {
  DEFAULT_PREFS,
  VaultService,
  endSession,
  type SecurityPrefs,
  type VaultSession,
} from './vaultService';

export type VaultStatus = 'loading' | 'needsSetup' | 'locked' | 'unlocked';

let servicePromise: Promise<{ service: VaultService; db: VaultDb }> | null = null;

/** Lazily constructed singleton vault service bound to the platform adapters. */
export function getVault() {
  if (!servicePromise) {
    servicePromise = getVaultDb().then((db) => ({ db, service: new VaultService(secureKV, db) }));
  }
  return servicePromise;
}

interface SessionState {
  status: VaultStatus;
  session: VaultSession | null;
  prefs: SecurityPrefs;
  biometric: BiometricInfo;
  /** Recovered-but-not-yet-re-PINned session (forgot-PIN flow). */
  pendingRecovery: VaultSession | null;
  /** While > 0, leaving the app (share sheet, Face ID prompt) won't lock. */
  autoLockSuspended: number;
  /** Bumped when the vault locks, so screens can drop decrypted state. */
  lockEpoch: number;

  init(): Promise<void>;
  unlock(session: VaultSession): void;
  lock(): void;
  setPrefs(patch: Partial<SecurityPrefs>): Promise<void>;
  refreshBiometric(): Promise<void>;
  setPendingRecovery(session: VaultSession | null): void;
  replaceSession(session: VaultSession): void;
  suspendAutoLock(): () => void;
}

export const useSession = create<SessionState>((set, get) => ({
  status: 'loading',
  session: null,
  prefs: DEFAULT_PREFS,
  biometric: { available: false, kind: 'none' },
  pendingRecovery: null,
  autoLockSuspended: 0,
  lockEpoch: 0,

  async init() {
    const { service } = await getVault();
    const [status, prefs, biometric] = await Promise.all([
      service.getStatus(),
      service.getPrefs(),
      getBiometricInfo(),
    ]);
    set({ status, prefs, biometric });
  },

  unlock(session) {
    const pending = get().pendingRecovery;
    // A re-PINned recovery session shares key buffers with `session` — only
    // wipe it if it's genuinely a different set of keys.
    if (pending && pending.vaultKey !== session.vaultKey) endSession(pending);
    set({ status: 'unlocked', session, pendingRecovery: null });
  },

  lock() {
    const { session, pendingRecovery, status } = get();
    if (status !== 'unlocked' && !pendingRecovery) return;
    endSession(session);
    if (pendingRecovery && pendingRecovery.vaultKey !== session?.vaultKey) endSession(pendingRecovery);
    set((s) => ({ status: 'locked', session: null, pendingRecovery: null, lockEpoch: s.lockEpoch + 1 }));
  },

  async setPrefs(patch) {
    const { service } = await getVault();
    set({ prefs: await service.setPrefs(patch) });
  },

  async refreshBiometric() {
    const { service } = await getVault();
    const [biometric, prefs] = await Promise.all([getBiometricInfo(), service.getPrefs()]);
    set({ biometric, prefs });
  },

  setPendingRecovery(pendingRecovery) {
    set({ pendingRecovery });
  },

  replaceSession(session) {
    set({ session });
  },

  suspendAutoLock() {
    set((s) => ({ autoLockSuspended: s.autoLockSuspended + 1 }));
    let released = false;
    return () => {
      if (released) return;
      released = true;
      // Give the OS a moment to hand focus back before re-arming.
      setTimeout(() => set((s) => ({ autoLockSuspended: Math.max(0, s.autoLockSuspended - 1) })), 800);
    };
  },
}));

/** Runs `fn` (e.g. a share sheet or Face ID prompt) without triggering auto-lock. */
export async function withAutoLockSuspended<T>(fn: () => Promise<T>): Promise<T> {
  const release = useSession.getState().suspendAutoLock();
  try {
    return await fn();
  } finally {
    release();
  }
}
