import { hkdf } from '@noble/hashes/hkdf.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { sha256 } from '@noble/hashes/sha2.js';

import { concatBytes, utf8, wipe } from './bytes';

export interface ScryptParams {
  alg: 'scrypt';
  /** log2 of the CPU/memory cost N. */
  logN: number;
  r: number;
  p: number;
}

/**
 * Default PIN-stretching cost: N=2^14, r=8 (16 MiB). This takes roughly 1 s in
 * Hermes on a modern phone. It is a speed bump only — the real protection
 * against offline guessing is the device secret mixed into the key, which
 * lives in the Secure Enclave–backed Keychain / Android Keystore and never
 * leaves the phone.
 */
export const DEFAULT_SCRYPT: ScryptParams = { alg: 'scrypt', logN: 14, r: 8, p: 1 };

export async function stretchPin(pin: string, salt: Uint8Array, params: ScryptParams): Promise<Uint8Array> {
  return scryptAsync(utf8.encode(pin), salt, {
    N: 2 ** params.logN,
    r: params.r,
    p: params.p,
    dkLen: 32,
    asyncTick: 16,
  });
}

/** HKDF-SHA256 with a My Wallet-namespaced `info` label. */
export function deriveKey(ikm: Uint8Array, info: string, salt?: Uint8Array, length = 32): Uint8Array {
  return hkdf(sha256, ikm, salt, utf8.encode(`hush/${info}`), length);
}

/**
 * PIN key-encryption key: HKDF(scrypt(PIN) ‖ deviceSecret).
 * Without the device secret, the wrapped vault key can't be attacked offline.
 */
export async function derivePinKek(
  pin: string,
  salt: Uint8Array,
  deviceSecret: Uint8Array,
  params: ScryptParams,
): Promise<Uint8Array> {
  const stretched = await stretchPin(pin, salt, params);
  const ikm = concatBytes(stretched, deviceSecret);
  try {
    return deriveKey(ikm, 'pin-kek/v1', salt);
  } finally {
    wipe(stretched, ikm);
  }
}
