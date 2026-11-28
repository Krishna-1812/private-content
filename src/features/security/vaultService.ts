import { b64, wipe } from './crypto/bytes';
import { openString, sealString } from './crypto/aead';
import type { ScryptParams } from './crypto/kdf';
import { generateRecoveryPhrase } from './crypto/recovery';
import { randomId } from './crypto/random';
import {
  createVaultHeader,
  deriveSubkeys,
  generateDeviceSecret,
  generateVaultKey,
  isVaultHeader,
  unwrapWithPin,
  unwrapWithRecovery,
  wrapWithPin,
  wrapWithRecovery,
  type VaultHeader,
  type VaultSubkeys,
} from './crypto/vaultKeys';
import { BiometricPromptError, KV_KEYS, type SecureKV } from './adapters/secureKV';
import type { VaultDb } from './adapters/vaultDb';
import { initialLockout, registerFailure, remainingLockMs, type LockoutState } from './lockout';

/** An unlocked vault. Holds key material in memory — wipe it on lock. */
export interface VaultSession {
  vaultId: string;
  header: VaultHeader;
  vaultKey: Uint8Array;
  keys: VaultSubkeys;
}

export interface SecurityPrefs {
  /** 0 = lock immediately when Hush leaves the screen. */
  autoLockMs: number;
  biometricsEnabled: boolean;
  /** Opt-in: allow the k-anonymous Have I Been Pwned password check (the only online feature so far). */
  breachCheck: boolean;
}

export const DEFAULT_PREFS: SecurityPrefs = { autoLockMs: 0, biometricsEnabled: false, breachCheck: false };

export type PinUnlockResult =
  | { ok: true; session: VaultSession }
  | { ok: false; reason: 'wrongPin'; lockout: LockoutState }
  | { ok: false; reason: 'lockedOut'; lockout: LockoutState }
  /** The Keychain device secret is gone (new phone / restored backup) → use the Recovery Kit. */
  | { ok: false; reason: 'deviceChanged' };

const META_RECOVERY = 'recovery-phrase';

export function endSession(session: VaultSession | null) {
  if (!session) return;
  wipe(session.vaultKey, session.keys.records, session.keys.meta);
}

export class VaultService {
  constructor(
    private readonly kv: SecureKV,
    private readonly db: VaultDb,
    private readonly opts: { kdf?: ScryptParams; now?: () => number } = {},
  ) {}

  private now() {
    return this.opts.now?.() ?? Date.now();
  }

  // ── State ──────────────────────────────────────────────────────────────

  async getPrimaryHeader(): Promise<VaultHeader | null> {
    const vaults = await this.db.listVaults();
    for (const v of vaults) {
      try {
        const h: unknown = JSON.parse(v.header);
        if (isVaultHeader(h)) return h;
      } catch {
        // ignore corrupt rows
      }
    }
    return null;
  }

  /**
   * `needsSetup` when no vault exists. On iOS, Keychain items survive an app
   * reinstall, so stale secrets from a previous install are cleared here.
   */
  async getStatus(): Promise<'needsSetup' | 'locked'> {
    const header = await this.getPrimaryHeader();
    if (header) return 'locked';
    await Promise.all(Object.values(KV_KEYS).map((k) => this.kv.remove(k).catch(() => {})));
    return 'needsSetup';
  }

  async getPrefs(): Promise<SecurityPrefs> {
    try {
      const raw = await this.kv.get(KV_KEYS.prefs);
      return raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<SecurityPrefs>) } : DEFAULT_PREFS;
    } catch {
      return DEFAULT_PREFS;
    }
  }

  async setPrefs(patch: Partial<SecurityPrefs>): Promise<SecurityPrefs> {
    const next = { ...(await this.getPrefs()), ...patch };
    await this.kv.set(KV_KEYS.prefs, JSON.stringify(next));
    return next;
  }

  async getLockout(): Promise<LockoutState> {
    try {
      const raw = await this.kv.get(KV_KEYS.lockout);
      return raw ? (JSON.parse(raw) as LockoutState) : initialLockout;
    } catch {
      return initialLockout;
    }
  }

  private async setLockout(state: LockoutState) {
    await this.kv.set(KV_KEYS.lockout, JSON.stringify(state));
  }

  private async getDeviceSecret(): Promise<Uint8Array | null> {
    const raw = await this.kv.get(KV_KEYS.deviceSecret);
    return raw ? b64.decode(raw) : null;
  }

  private async ensureDeviceSecret(): Promise<Uint8Array> {
    const existing = await this.getDeviceSecret();
    if (existing) return existing;
    const fresh = generateDeviceSecret();
    await this.kv.set(KV_KEYS.deviceSecret, b64.encode(fresh));
    return fresh;
  }

  private open(header: VaultHeader, vaultKey: Uint8Array): VaultSession {
    return { vaultId: header.vaultId, header, vaultKey, keys: deriveSubkeys(vaultKey) };
  }

  // ── Setup ──────────────────────────────────────────────────────────────

  /** Creates the vault. Call once onboarding has collected PIN + Recovery Kit. */
  async createVault(input: {
    pin: string;
    recoveryWords: string[];
    enableBiometrics: boolean;
  }): Promise<VaultSession> {
    // Fresh device secret for a fresh vault.
    await this.kv.remove(KV_KEYS.deviceSecret);
    const deviceSecret = await this.ensureDeviceSecret();
    const vaultKey = generateVaultKey();
    const vaultId = randomId();
    const header = await createVaultHeader({
      vaultId,
      vaultKey,
      pin: input.pin,
      deviceSecret,
      recoveryWords: input.recoveryWords,
      kdf: this.opts.kdf,
      now: this.now(),
    });
    wipe(deviceSecret);
    await this.db.saveVault(vaultId, JSON.stringify(header));
    const session = this.open(header, vaultKey);
    await this.storeRecoveryPhrase(session, input.recoveryWords);
    await this.setLockout(initialLockout);
    await this.setPrefs({ ...DEFAULT_PREFS, biometricsEnabled: false });
    if (input.enableBiometrics) await this.setBiometrics(session, true);
    return session;
  }

  // ── Unlock ─────────────────────────────────────────────────────────────

  async unlockWithPin(pin: string): Promise<PinUnlockResult> {
    const header = await this.getPrimaryHeader();
    if (!header) throw new Error('No vault');
    const lockout = await this.getLockout();
    if (remainingLockMs(lockout, this.now()) > 0) return { ok: false, reason: 'lockedOut', lockout };

    const deviceSecret = await this.getDeviceSecret();
    if (!deviceSecret) return { ok: false, reason: 'deviceChanged' };

    const vaultKey = await unwrapWithPin(header, pin, deviceSecret);
    wipe(deviceSecret);
    if (!vaultKey) {
      const next = registerFailure(lockout, this.now());
      await this.setLockout(next);
      return { ok: false, reason: 'wrongPin', lockout: next };
    }
    await this.setLockout(initialLockout);
    return { ok: true, session: this.open(header, vaultKey) };
  }

  /**
   * Shows Face ID / fingerprint and reads the protected vault key.
   * Returns `null` if biometrics were cancelled, changed, or aren't set up.
   */
  async unlockWithBiometrics(prompt: string): Promise<VaultSession | null> {
    const prefs = await this.getPrefs();
    if (!prefs.biometricsEnabled) return null;
    const header = await this.getPrimaryHeader();
    if (!header) return null;
    let raw: string | null;
    try {
      raw = await this.kv.getBiometric(KV_KEYS.biometricVaultKey, prompt);
    } catch (e) {
      if (e instanceof BiometricPromptError) return null;
      throw e;
    }
    if (!raw) {
      // Invalidated because biometrics changed — turn it off; PIN still works.
      await this.setPrefs({ biometricsEnabled: false });
      return null;
    }
    await this.setLockout(initialLockout);
    return this.open(header, b64.decode(raw));
  }

  /** Opens the vault with the 12-word Recovery Kit (works on a new phone too). */
  async unlockWithRecovery(words: string[]): Promise<VaultSession | null> {
    const header = await this.getPrimaryHeader();
    if (!header) return null;
    const vaultKey = unwrapWithRecovery(header, words);
    return vaultKey ? this.open(header, vaultKey) : null;
  }

  // ── Changes while unlocked ─────────────────────────────────────────────

  /** Sets a new PIN (also re-binds the vault to this device after recovery). */
  async changePin(session: VaultSession, newPin: string): Promise<VaultSession> {
    const deviceSecret = await this.ensureDeviceSecret();
    const pin = await wrapWithPin(
      session.vaultKey,
      session.vaultId,
      newPin,
      deviceSecret,
      session.header.kdf,
    );
    wipe(deviceSecret);
    const header: VaultHeader = { ...session.header, pin };
    await this.db.saveVault(session.vaultId, JSON.stringify(header));
    await this.setLockout(initialLockout);
    return { ...session, header };
  }

  async setBiometrics(session: VaultSession, enabled: boolean): Promise<void> {
    if (enabled) {
      await this.kv.setBiometric(KV_KEYS.biometricVaultKey, b64.encode(session.vaultKey));
    } else {
      await this.kv.remove(KV_KEYS.biometricVaultKey);
    }
    await this.setPrefs({ biometricsEnabled: enabled });
  }

  private async storeRecoveryPhrase(session: VaultSession, words: string[]) {
    const sealed = sealString(session.keys.meta, words.join(' '), `meta:${META_RECOVERY}|${session.vaultId}`);
    await this.db.setMeta(session.vaultId, META_RECOVERY, sealed);
  }

  /** The current Recovery Kit words (stored encrypted, readable only when unlocked). */
  async getRecoveryPhrase(session: VaultSession): Promise<string[] | null> {
    const sealed = await this.db.getMeta(session.vaultId, META_RECOVERY);
    if (!sealed) return null;
    return openString(session.keys.meta, sealed, `meta:${META_RECOVERY}|${session.vaultId}`).split(' ');
  }

  /** Issues a brand-new Recovery Kit; the old one stops working immediately. */
  async rotateRecoveryKit(session: VaultSession): Promise<{ session: VaultSession; words: string[] }> {
    const words = generateRecoveryPhrase();
    const recovery = wrapWithRecovery(session.vaultKey, session.vaultId, words);
    const header: VaultHeader = { ...session.header, recovery };
    await this.db.saveVault(session.vaultId, JSON.stringify(header));
    const next = { ...session, header };
    await this.storeRecoveryPhrase(next, words);
    return { session: next, words };
  }

  /** Re-checks the PIN for sensitive actions without touching the session. */
  async verifyPin(pin: string): Promise<boolean> {
    const result = await this.unlockWithPin(pin);
    if (result.ok) {
      endSession(result.session);
      return true;
    }
    return false;
  }
}
