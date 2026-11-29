import { gcm } from '@noble/ciphers/aes.js';

import { concatBytes, utf8 } from './bytes';
import { randomBytes } from './random';

/**
 * Sealed box format (all My Wallet ciphertexts):
 *
 *   [ version: 1 byte = 0x01 ][ nonce: 12 bytes ][ AES-256-GCM ciphertext ‖ 16-byte tag ]
 *
 * The associated data (AAD) is authenticated but not stored — callers bind
 * each ciphertext to its context (e.g. the record id), so a ciphertext can't
 * be swapped into another slot.
 */
export const SEAL_VERSION = 0x01;
const NONCE_LENGTH = 12;
export const KEY_LENGTH = 32;

export class DecryptionError extends Error {
  constructor(message = 'Decryption failed') {
    super(message);
    this.name = 'DecryptionError';
  }
}

function assertKey(key: Uint8Array) {
  if (key.length !== KEY_LENGTH) throw new Error('AES-256 key must be 32 bytes');
}

export function seal(key: Uint8Array, plaintext: Uint8Array, aad: string | Uint8Array): Uint8Array {
  assertKey(key);
  const nonce = randomBytes(NONCE_LENGTH);
  const ad = typeof aad === 'string' ? utf8.encode(aad) : aad;
  const ciphertext = gcm(key, nonce, ad).encrypt(plaintext);
  return concatBytes(Uint8Array.of(SEAL_VERSION), nonce, ciphertext);
}

export function open(key: Uint8Array, sealed: Uint8Array, aad: string | Uint8Array): Uint8Array {
  assertKey(key);
  if (sealed.length < 1 + NONCE_LENGTH + 16) throw new DecryptionError('Ciphertext too short');
  if (sealed[0] !== SEAL_VERSION) throw new DecryptionError('Unknown ciphertext version');
  const nonce = sealed.subarray(1, 1 + NONCE_LENGTH);
  const ciphertext = sealed.subarray(1 + NONCE_LENGTH);
  const ad = typeof aad === 'string' ? utf8.encode(aad) : aad;
  try {
    return gcm(key, nonce, ad).decrypt(ciphertext);
  } catch {
    throw new DecryptionError();
  }
}

export function sealString(key: Uint8Array, plaintext: string, aad: string): Uint8Array {
  return seal(key, utf8.encode(plaintext), aad);
}

export function openString(key: Uint8Array, sealed: Uint8Array, aad: string): string {
  return utf8.decode(open(key, sealed, aad));
}
