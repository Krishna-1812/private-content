import { b64, utf8, wipe } from './crypto/bytes';
import { open as openBox, openString, seal as sealBox, sealString } from './crypto/aead';
import { generateBoxKeyPair, openSealedBox, sealToPublicKey } from './crypto/sealedBox';
import type { ScryptParams } from './crypto/kdf';
import { generateRecoveryPhrase } from './crypto/recovery';
import { randomId } from './crypto/random';
import {
  createVaultHeader,
  deriveSubkeys,
  generateDeviceSecret,
  generateVaultKey,
  isVaultHeader,
  pinKekFor,
  unwrapPinWithKek,
  wrapWithPinKek,
  unwrapWithRecovery,
  wrapWithPin,
  wrapWithRecovery,
  generateVaultKey as newVaultKey,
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
  /** Opened with the decoy PIN: a separate, harmless vault. */
  decoy?: boolean;
}

export interface SecurityPrefs {
  /** 0 = lock immediately when My Wallet leaves the screen. */
  autoLockMs: number;
  biometricsEnabled: boolean;
  /** Opt-in: allow the k-anonymous Have I Been Pwned password check (the only online feature so far). */
  breachCheck: boolean;
  /** Erase everything after this many wrong PINs in a row (0 = never). */
  wipeAfter: number;
  /** Take a front-camera photo after wrong PIN attempts. */
  intruderSelfie: boolean;
  /** Reminders say only "You have a reminder". */
  discreetNotifications: boolean;
  /** When the last encrypted backup was made (0 = never). */
  lastBackupAt: number;
}

export const DEFAULT_PREFS: SecurityPrefs = {
  autoLockMs: 0,
  biometricsEnabled: false,
  breachCheck: false,
  wipeAfter: 0,
  intruderSelfie: false,
  discreetNotifications: false,
  lastBackupAt: 0,
};

export const WIPE_OPTIONS = [0, 10, 15, 20] as const;

/** Things My Wallet records about the vault's security (read only when unlocked). */
export type LogEventType =
  | 'unlockPin'
  | 'unlockBiometric'
  | 'unlockRecovery'
  | 'unlockDecoy'
  | 'failedPin'
  | 'lockedOut'
  | 'pinChanged'
  | 'kitRotated'
  | 'decoyCreated'
  | 'decoyRemoved'
  | 'export'
  | 'breachCheck';

export interface LogEvent {
  key: string;
  at: number;
  type: LogEventType;
  /** e.g. number of items exported, failed-attempt count. */
  detail?: string;
  /** Intruder photo stored alongside. */
  photo?: string;
}

const META_LOG_SECRET = 'log-secret';
const LOG_PREFIX = 'log:';
const PHOTO_PREFIX = 'intruder:';
const LOG_MAX = 300;

export class PinInUseError extends Error {
  constructor() {
    super('That PIN is already in use');
    this.name = 'PinInUseError';
  }
}

export type PinUnlockResult =
  | { ok: true; session: VaultSession; failedBefore: number }
  /** Too many wrong PINs with "erase after" turned on: everything is gone. */
  | { ok: false; reason: 'wiped' }
  | { ok: false; reason: 'wrongPin'; lockout: LockoutState }
  | { ok: false; reason: 'lockedOut'; lockout: LockoutState }
  /** The Keychain device secret is gone (new phone / restored backup) → use the Recovery Kit. */
  | { ok: false; reason: 'deviceChanged' };

const META_RECOVERY = 'recovery-phrase';
/** Set when the recovery key is the Google account's (no Recovery Kit to keep). */
const META_RECOVERY_SOURCE = 'recovery-source';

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

  private async headers(): Promise<{ primary: VaultHeader | null; decoy: VaultHeader | null }> {
    const out: { primary: VaultHeader | null; decoy: VaultHeader | null } = { primary: null, decoy: null };
    for (const v of await this.db.listVaults()) {
      try {
        const h: unknown = JSON.parse(v.header);
        if (!isVaultHeader(h)) continue;
        if (h.role === 'decoy') out.decoy ??= h;
        else out.primary ??= h;
      } catch {
        // ignore corrupt rows
      }
    }
    return out;
  }

  async getPrimaryHeader(): Promise<VaultHeader | null> {
    return (await this.headers()).primary;
  }

  async hasDecoy(): Promise<boolean> {
    return !!(await this.headers()).decoy;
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
    const session: VaultSession = {
      vaultId: header.vaultId,
      header,
      vaultKey,
      keys: deriveSubkeys(vaultKey),
    };
    if (header.role === 'decoy') session.decoy = true;
    return session;
  }

  // ── Setup ──────────────────────────────────────────────────────────────

  /** Creates the vault. Call once onboarding has collected PIN + Recovery Kit. */
  async createVault(input: {
    pin: string;
    recoveryWords: string[];
    enableBiometrics: boolean;
    /** The recovery words are the Google account's recovery key. */
    fromAccount?: boolean;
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
    if (input.fromAccount) header.recoveryVia = 'account';
    await this.db.saveVault(vaultId, JSON.stringify(header));
    const session = this.open(header, vaultKey);
    await this.storeRecoveryPhrase(session, input.recoveryWords);
    if (input.fromAccount) await this.markAccountRecovery(session);
    await this.setLockout(initialLockout);
    await this.setPrefs({ ...DEFAULT_PREFS, biometricsEnabled: false });
    if (input.enableBiometrics) await this.setBiometrics(session, true);
    return session;
  }

  // ── Unlock ─────────────────────────────────────────────────────────────

  /**
   * One scrypt run, then the real vault's slot and the decoy's (they share
   * the salt), so either PIN takes exactly as long as the other.
   */
  async unlockWithPin(pin: string): Promise<PinUnlockResult> {
    const { primary, decoy } = await this.headers();
    if (!primary) throw new Error('No vault');
    const lockout = await this.getLockout();
    if (remainingLockMs(lockout, this.now()) > 0) return { ok: false, reason: 'lockedOut', lockout };

    const deviceSecret = await this.getDeviceSecret();
    if (!deviceSecret) return { ok: false, reason: 'deviceChanged' };

    const kek = await pinKekFor(primary, pin, deviceSecret);
    wipe(deviceSecret);
    let header = primary;
    let vaultKey = unwrapPinWithKek(primary, kek);
    const decoyKey = decoy && decoy.pin.salt === primary.pin.salt ? unwrapPinWithKek(decoy, kek) : null;
    if (!vaultKey && decoy && decoyKey) {
      header = decoy;
      vaultKey = decoyKey;
    } else if (decoyKey) {
      wipe(decoyKey);
    }
    wipe(kek);
    if (!vaultKey) {
      const next = registerFailure(lockout, this.now());
      const prefs = await this.getPrefs();
      if (prefs.wipeAfter > 0 && next.failures >= prefs.wipeAfter) {
        await this.eraseEverything();
        return { ok: false, reason: 'wiped' };
      }
      await this.setLockout(next);
      return { ok: false, reason: 'wrongPin', lockout: next };
    }
    await this.setLockout(initialLockout);
    return { ok: true, session: this.open(header, vaultKey), failedBefore: lockout.failures };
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

  /**
   * Opens the vault with its raw key (restored from the cloud copy). The key is
   * checked against the vault's sealed Recovery Kit before it's trusted.
   */
  async openWithVaultKey(vaultKey: Uint8Array): Promise<VaultSession> {
    const header = await this.getPrimaryHeader();
    if (!header) throw new Error('No vault');
    const session = this.open(header, vaultKey);
    try {
      if (!(await this.getRecoveryPhrase(session))) throw new Error('Vault key check failed');
    } catch (e) {
      endSession(session);
      throw e;
    }
    return session;
  }

  // ── Changes while unlocked ─────────────────────────────────────────────

  /** Sets a new PIN (also re-binds the vault to this device after recovery). */
  async changePin(session: VaultSession, newPin: string): Promise<VaultSession> {
    const deviceSecret = await this.ensureDeviceSecret();
    const { primary, decoy } = await this.headers();
    const other = session.decoy ? primary : decoy;
    let pin;
    if (other && other.pin.salt === session.header.pin.salt) {
      // Keep the shared salt, and never let both vaults answer to one PIN.
      const kek = await pinKekFor(session.header, newPin, deviceSecret);
      wipe(deviceSecret);
      const clash = unwrapPinWithKek(other, kek);
      if (clash) {
        wipe(clash, kek);
        throw new PinInUseError();
      }
      pin = wrapWithPinKek(session.vaultKey, session.vaultId, kek, session.header.pin.salt);
      wipe(kek);
    } else {
      pin = await wrapWithPin(
        session.vaultKey,
        session.vaultId,
        newPin,
        deviceSecret,
        session.header.kdf,
        session.header.pin.salt,
      );
      wipe(deviceSecret);
    }
    const header: VaultHeader = { ...session.header, pin };
    await this.db.saveVault(session.vaultId, JSON.stringify(header));
    await this.setLockout(initialLockout);
    return { ...session, header };
  }

  async setBiometrics(session: VaultSession, enabled: boolean): Promise<void> {
    // Face ID always opens the real vault; the decoy can't change that.
    if (session.decoy) return;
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

  private async markAccountRecovery(session: VaultSession) {
    const sealed = sealString(
      session.keys.meta,
      'account',
      `meta:${META_RECOVERY_SOURCE}|${session.vaultId}`,
    );
    await this.db.setMeta(session.vaultId, META_RECOVERY_SOURCE, sealed);
  }

  /** Whether this vault's recovery key is its Google account's. */
  async recoversWithAccount(session: VaultSession): Promise<boolean> {
    const sealed = await this.db.getMeta(session.vaultId, META_RECOVERY_SOURCE);
    if (!sealed) return false;
    return (
      openString(session.keys.meta, sealed, `meta:${META_RECOVERY_SOURCE}|${session.vaultId}`) === 'account'
    );
  }

  /**
   * Makes the Google account's recovery key the way back into this vault
   * (replacing a Recovery Kit from before sign-in with Google).
   */
  async useAccountRecovery(session: VaultSession, words: string[]): Promise<VaultSession> {
    const recovery = wrapWithRecovery(session.vaultKey, session.vaultId, words);
    const header: VaultHeader = { ...session.header, recovery, recoveryVia: 'account' };
    await this.db.saveVault(session.vaultId, JSON.stringify(header));
    const next = { ...session, header };
    await this.storeRecoveryPhrase(next, words);
    await this.markAccountRecovery(next);
    return next;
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

  // ── Decoy vault ────────────────────────────────────────────────────────

  /**
   * Creates (or replaces) the decoy vault, opened by `decoyPin`.
   * Returns the id of a replaced decoy vault so its files can be cleared.
   */
  async createDecoy(session: VaultSession, decoyPin: string): Promise<string | null> {
    if (session.decoy) throw new Error('Not available');
    const deviceSecret = await this.ensureDeviceSecret();
    const kek = await pinKekFor(session.header, decoyPin, deviceSecret);
    wipe(deviceSecret);
    const clash = unwrapPinWithKek(session.header, kek);
    if (clash) {
      wipe(clash, kek);
      throw new PinInUseError();
    }
    const replaced = await this.removeDecoy();
    const vaultKey = newVaultKey();
    const vaultId = randomId();
    const words = generateRecoveryPhrase();
    const header: VaultHeader = {
      v: 1,
      vaultId,
      createdAt: this.now(),
      kdf: session.header.kdf,
      pin: wrapWithPinKek(vaultKey, vaultId, kek, session.header.pin.salt),
      recovery: wrapWithRecovery(vaultKey, vaultId, words),
      role: 'decoy',
    };
    wipe(kek);
    await this.db.saveVault(vaultId, JSON.stringify(header));
    const decoySession = this.open(header, vaultKey);
    await this.storeRecoveryPhrase(decoySession, words);
    endSession(decoySession);
    return replaced;
  }

  /** Deletes the decoy vault's records. Returns its id so its files can be cleared too. */
  async removeDecoy(): Promise<string | null> {
    const { decoy } = await this.headers();
    if (!decoy) return null;
    await this.db.deleteVault(decoy.vaultId);
    return decoy.vaultId;
  }

  /** Erases every vault and every Keychain item. Returns the vault ids (to clear their files). */
  async eraseEverything(): Promise<string[]> {
    const ids = (await this.db.listVaults()).map((v) => v.id);
    for (const id of ids) await this.db.deleteVault(id);
    await Promise.all(Object.values(KV_KEYS).map((k) => this.kv.remove(k).catch(() => {})));
    return ids;
  }

  // ── Activity log & intruder photos (sealed so they can be written while locked) ──

  /** Creates the log key pair on first unlock of the real vault. */
  async ensureLogKeys(session: VaultSession): Promise<void> {
    if (session.decoy) return;
    const hasPublic = await this.kv.get(KV_KEYS.logPublicKey);
    const hasSecret = await this.db.getMeta(session.vaultId, META_LOG_SECRET);
    if (hasPublic && hasSecret) return;
    const { publicKey, secretKey } = generateBoxKeyPair();
    await this.db.setMeta(
      session.vaultId,
      META_LOG_SECRET,
      sealBox(session.keys.meta, secretKey, `meta:${META_LOG_SECRET}|${session.vaultId}`),
    );
    await this.kv.set(KV_KEYS.logPublicKey, b64.encode(publicKey));
    wipe(secretKey);
  }

  private async logTarget(): Promise<{ vaultId: string; publicKey: Uint8Array } | null> {
    const raw = await this.kv.get(KV_KEYS.logPublicKey);
    const primary = await this.getPrimaryHeader();
    return raw && primary ? { vaultId: primary.vaultId, publicKey: b64.decode(raw) } : null;
  }

  private stamp(): string {
    return `${String(this.now()).padStart(15, '0')}-${randomId().slice(0, 8)}`;
  }

  /** Records an event (works locked or unlocked). Returns false if logging isn't set up yet. */
  async appendLog(event: Omit<LogEvent, 'key' | 'at'>): Promise<boolean> {
    const target = await this.logTarget();
    if (!target) return false;
    const record = { ...event, at: this.now() };
    const box = sealToPublicKey(
      target.publicKey,
      utf8.encode(JSON.stringify(record)),
      `log|${target.vaultId}`,
    );
    await this.db.setMeta(target.vaultId, LOG_PREFIX + this.stamp(), box);
    return true;
  }

  /** Stores an intruder photo sealed to the log key. Returns its id. */
  async storeIntruderPhoto(jpeg: Uint8Array): Promise<string | null> {
    const target = await this.logTarget();
    if (!target) return null;
    const id = this.stamp();
    await this.db.setMeta(
      target.vaultId,
      PHOTO_PREFIX + id,
      sealToPublicKey(target.publicKey, jpeg, `photo|${target.vaultId}|${id}`),
    );
    return id;
  }

  private async logSecret(session: VaultSession): Promise<Uint8Array | null> {
    if (session.decoy) return null;
    const sealed = await this.db.getMeta(session.vaultId, META_LOG_SECRET);
    if (!sealed) return null;
    return openBox(session.keys.meta, sealed, `meta:${META_LOG_SECRET}|${session.vaultId}`);
  }

  /** The activity log, newest first (empty in the decoy vault). Oldest entries beyond 300 are pruned. */
  async readLog(session: VaultSession): Promise<LogEvent[]> {
    const secret = await this.logSecret(session);
    if (!secret) return [];
    try {
      const keys = await this.db.listMeta(session.vaultId, LOG_PREFIX);
      for (const old of keys.slice(0, Math.max(0, keys.length - LOG_MAX)))
        await this.db.deleteMeta(session.vaultId, old);
      const out: LogEvent[] = [];
      for (const key of keys.slice(-LOG_MAX)) {
        const box = await this.db.getMeta(session.vaultId, key);
        if (!box) continue;
        try {
          const e = JSON.parse(utf8.decode(openSealedBox(secret, box, `log|${session.vaultId}`))) as Omit<
            LogEvent,
            'key'
          >;
          out.push({ ...e, key });
        } catch {
          // unreadable entry: skip
        }
      }
      // Photos whose entry was pruned or lost go too.
      const used = new Set(
        out
          .map((e) => e.photo)
          .filter(Boolean)
          .map((id) => PHOTO_PREFIX + id),
      );
      for (const k of await this.db.listMeta(session.vaultId, PHOTO_PREFIX)) {
        if (!used.has(k)) await this.db.deleteMeta(session.vaultId, k);
      }
      return out.sort((a, b) => b.at - a.at);
    } finally {
      wipe(secret);
    }
  }

  async readIntruderPhoto(session: VaultSession, id: string): Promise<Uint8Array | null> {
    const secret = await this.logSecret(session);
    if (!secret) return null;
    try {
      const box = await this.db.getMeta(session.vaultId, PHOTO_PREFIX + id);
      return box ? openSealedBox(secret, box, `photo|${session.vaultId}|${id}`) : null;
    } catch {
      return null;
    } finally {
      wipe(secret);
    }
  }

  async deleteLogEntry(session: VaultSession, event: LogEvent): Promise<void> {
    if (session.decoy) return;
    await this.db.deleteMeta(session.vaultId, event.key);
    if (event.photo) await this.db.deleteMeta(session.vaultId, PHOTO_PREFIX + event.photo);
  }

  async clearLog(session: VaultSession): Promise<void> {
    if (session.decoy) return;
    for (const k of [
      ...(await this.db.listMeta(session.vaultId, LOG_PREFIX)),
      ...(await this.db.listMeta(session.vaultId, PHOTO_PREFIX)),
    ]) {
      await this.db.deleteMeta(session.vaultId, k);
    }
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
