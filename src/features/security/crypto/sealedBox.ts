import { x25519 } from '@noble/curves/ed25519.js';

import { open, seal } from './aead';
import { concatBytes, wipe } from './bytes';
import { deriveKey } from './kdf';
import { randomBytes } from './random';

/**
 * Public-key "sealed box" (X25519 + HKDF + AES-256-GCM).
 *
 * Lets My Wallet record things while the vault is LOCKED — failed PIN attempts,
 * intruder photos — that only the unlocked vault can read: anyone can seal
 * to the public key, only the private key (kept encrypted inside the vault)
 * opens it.
 *
 *   [ ephemeral public key: 32 bytes ][ sealed AES-GCM box ]
 */
export const PUBLIC_KEY_LENGTH = 32;

export function generateBoxKeyPair(): { publicKey: Uint8Array; secretKey: Uint8Array } {
  const secretKey = randomBytes(32);
  return { secretKey, publicKey: x25519.getPublicKey(secretKey) };
}

function boxKey(shared: Uint8Array, ephPublic: Uint8Array, recipient: Uint8Array) {
  const ikm = concatBytes(shared, ephPublic, recipient);
  try {
    return deriveKey(ikm, 'sealed-box/v1');
  } finally {
    wipe(ikm);
  }
}

export function sealToPublicKey(recipient: Uint8Array, plaintext: Uint8Array, aad: string): Uint8Array {
  const ephSecret = randomBytes(32);
  const ephPublic = x25519.getPublicKey(ephSecret);
  const shared = x25519.getSharedSecret(ephSecret, recipient);
  const key = boxKey(shared, ephPublic, recipient);
  try {
    return concatBytes(ephPublic, seal(key, plaintext, aad));
  } finally {
    wipe(ephSecret, shared, key);
  }
}

export function openSealedBox(secretKey: Uint8Array, box: Uint8Array, aad: string): Uint8Array {
  const ephPublic = box.subarray(0, PUBLIC_KEY_LENGTH);
  const recipient = x25519.getPublicKey(secretKey);
  const shared = x25519.getSharedSecret(secretKey, ephPublic);
  const key = boxKey(shared, ephPublic, recipient);
  try {
    return open(key, box.subarray(PUBLIC_KEY_LENGTH), aad);
  } finally {
    wipe(shared, key);
  }
}
