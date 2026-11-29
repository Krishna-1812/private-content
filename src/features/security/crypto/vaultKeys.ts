import { open, seal, DecryptionError, KEY_LENGTH } from './aead';
import { b64, wipe } from './bytes';
import { DEFAULT_SCRYPT, deriveKey, derivePinKek, type ScryptParams } from './kdf';
import { phraseToEntropy } from './recovery';
import { randomBytes } from './random';

/**
 * Key hierarchy
 *
 *   PIN ──scrypt──┐
 *                 ├─HKDF─▶ PIN KEK ──wraps──┐
 *   Device secret ┘                         │
 *                                           ▼
 *   Recovery phrase ──HKDF─▶ Recovery KEK ─wraps─▶ VAULT KEY (256-bit random)
 *                                           ▲            │
 *   Face ID / fingerprint ─ Keychain item ──┘            ├─HKDF─▶ records key
 *                                                        └─HKDF─▶ meta key
 *
 * The header below is not secret: every key in it is wrapped (encrypted).
 */
export interface WrappedKey {
  salt: string; // base64
  wrapped: string; // base64 sealed box
}

export interface VaultHeader {
  v: 1;
  vaultId: string;
  createdAt: number;
  kdf: ScryptParams;
  pin: WrappedKey;
  recovery: WrappedKey;
  /** A decoy vault opened by a second PIN. Absent on the real vault. */
  role?: 'decoy';
  /** The recovery slot opens with the Google account's key (no Recovery Kit to keep). */
  recoveryVia?: 'account';
}

const aad = (vaultId: string, slot: 'pin' | 'recovery') => `hush/vault-key/${slot}/v1|${vaultId}`;

export function generateVaultKey(): Uint8Array {
  return randomBytes(KEY_LENGTH);
}

export function generateDeviceSecret(): Uint8Array {
  return randomBytes(KEY_LENGTH);
}

function recoveryKek(words: string[], salt: Uint8Array): Uint8Array {
  const entropy = phraseToEntropy(words);
  try {
    return deriveKey(entropy, 'recovery-kek/v1', salt);
  } finally {
    wipe(entropy);
  }
}

export async function wrapWithPin(
  vaultKey: Uint8Array,
  vaultId: string,
  pin: string,
  deviceSecret: Uint8Array,
  params: ScryptParams = DEFAULT_SCRYPT,
  /** Keep an existing salt (so a decoy vault sharing it stays reachable). */
  existingSalt?: string,
): Promise<WrappedKey> {
  const salt = existingSalt ? b64.decode(existingSalt) : randomBytes(16);
  const kek = await derivePinKek(pin, salt, deviceSecret, params);
  try {
    return { salt: b64.encode(salt), wrapped: b64.encode(seal(kek, vaultKey, aad(vaultId, 'pin'))) };
  } finally {
    wipe(kek);
  }
}

/** The PIN key for a header's salt (one scrypt run can then try several vaults). */
export async function pinKekFor(
  header: VaultHeader,
  pin: string,
  deviceSecret: Uint8Array,
): Promise<Uint8Array> {
  return derivePinKek(pin, b64.decode(header.pin.salt), deviceSecret, header.kdf);
}

/** Opens a header's PIN slot with an already-derived key; `null` if it doesn't fit. */
export function unwrapPinWithKek(header: VaultHeader, kek: Uint8Array): Uint8Array | null {
  try {
    return open(kek, b64.decode(header.pin.wrapped), aad(header.vaultId, 'pin'));
  } catch (e) {
    if (e instanceof DecryptionError) return null;
    throw e;
  }
}

/** Wraps a vault key with an already-derived PIN key, reusing `salt`. */
export function wrapWithPinKek(
  vaultKey: Uint8Array,
  vaultId: string,
  kek: Uint8Array,
  salt: string,
): WrappedKey {
  return { salt, wrapped: b64.encode(seal(kek, vaultKey, aad(vaultId, 'pin'))) };
}

/** Returns the vault key, or `null` if the PIN is wrong. */
export async function unwrapWithPin(
  header: VaultHeader,
  pin: string,
  deviceSecret: Uint8Array,
): Promise<Uint8Array | null> {
  const kek = await derivePinKek(pin, b64.decode(header.pin.salt), deviceSecret, header.kdf);
  try {
    return open(kek, b64.decode(header.pin.wrapped), aad(header.vaultId, 'pin'));
  } catch (e) {
    if (e instanceof DecryptionError) return null;
    throw e;
  } finally {
    wipe(kek);
  }
}

export function wrapWithRecovery(vaultKey: Uint8Array, vaultId: string, words: string[]): WrappedKey {
  const salt = randomBytes(16);
  const kek = recoveryKek(words, salt);
  try {
    return { salt: b64.encode(salt), wrapped: b64.encode(seal(kek, vaultKey, aad(vaultId, 'recovery'))) };
  } finally {
    wipe(kek);
  }
}

/** Returns the vault key, or `null` if the phrase doesn't open this vault. */
export function unwrapWithRecovery(header: VaultHeader, words: string[]): Uint8Array | null {
  let kek: Uint8Array;
  try {
    kek = recoveryKek(words, b64.decode(header.recovery.salt));
  } catch {
    return null; // invalid phrase / checksum
  }
  try {
    return open(kek, b64.decode(header.recovery.wrapped), aad(header.vaultId, 'recovery'));
  } catch (e) {
    if (e instanceof DecryptionError) return null;
    throw e;
  } finally {
    wipe(kek);
  }
}

export async function createVaultHeader(opts: {
  vaultId: string;
  vaultKey: Uint8Array;
  pin: string;
  deviceSecret: Uint8Array;
  recoveryWords: string[];
  kdf?: ScryptParams;
  now?: number;
}): Promise<VaultHeader> {
  const kdf = opts.kdf ?? DEFAULT_SCRYPT;
  return {
    v: 1,
    vaultId: opts.vaultId,
    createdAt: opts.now ?? Date.now(),
    kdf,
    pin: await wrapWithPin(opts.vaultKey, opts.vaultId, opts.pin, opts.deviceSecret, kdf),
    recovery: wrapWithRecovery(opts.vaultKey, opts.vaultId, opts.recoveryWords),
  };
}

/** Purpose-specific sub-keys, so one key never encrypts two kinds of data. */
export function deriveSubkeys(vaultKey: Uint8Array) {
  return {
    records: deriveKey(vaultKey, 'records/v1'),
    meta: deriveKey(vaultKey, 'meta/v1'),
  };
}

export type VaultSubkeys = ReturnType<typeof deriveSubkeys>;

export function isVaultHeader(value: unknown): value is VaultHeader {
  const h = value as VaultHeader;
  return (
    !!h &&
    h.v === 1 &&
    typeof h.vaultId === 'string' &&
    typeof h.pin?.wrapped === 'string' &&
    typeof h.recovery?.wrapped === 'string' &&
    h.kdf?.alg === 'scrypt' &&
    (h.role === undefined || h.role === 'decoy')
  );
}
