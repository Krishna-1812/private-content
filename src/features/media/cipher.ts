import { gcm } from '@noble/ciphers/aes.js';
import * as ExpoCrypto from 'expo-crypto';

import { DecryptionError } from '@/features/security/crypto/aead';
import { b64, concatBytes } from '@/features/security/crypto/bytes';
import { randomBytes } from '@/features/security/crypto/random';

import { NONCE_LENGTH } from './chunkFormat';

/** AES-256-GCM with a key that's been loaded once for many chunks. */
export interface ChunkKey {
  /** Returns nonce ‖ ciphertext ‖ tag. */
  seal(plaintext: Uint8Array, aad: Uint8Array): Promise<Uint8Array>;
  open(sealed: Uint8Array, aad: Uint8Array): Promise<Uint8Array>;
  openBase64(sealed: Uint8Array, aad: Uint8Array): Promise<string>;
}

export interface ChunkCipher {
  readonly kind: 'native' | 'js';
  load(key: Uint8Array): Promise<ChunkKey>;
}

/** Pure-JS fallback (@noble/ciphers). Used in tests and if the native module is missing. */
export const jsCipher: ChunkCipher = {
  kind: 'js',
  async load(key) {
    const k = key.slice();
    const open = (sealed: Uint8Array, aad: Uint8Array) => {
      if (sealed.length < NONCE_LENGTH + 16) throw new DecryptionError('Chunk too short');
      try {
        return gcm(k, sealed.subarray(0, NONCE_LENGTH), aad).decrypt(sealed.subarray(NONCE_LENGTH));
      } catch {
        throw new DecryptionError();
      }
    };
    return {
      seal: async (plaintext, aad) => {
        const nonce = randomBytes(NONCE_LENGTH);
        return concatBytes(nonce, gcm(k, nonce, aad).encrypt(plaintext));
      },
      open: async (sealed, aad) => open(sealed, aad),
      openBase64: async (sealed, aad) => b64.encode(open(sealed, aad)),
    };
  },
};

/** The platform's AES-GCM (CryptoKit / javax.crypto / WebCrypto) via expo-crypto — much faster for photos. */
export const nativeCipher: ChunkCipher = {
  kind: 'native',
  async load(key) {
    const k = await ExpoCrypto.AESEncryptionKey.import(key);
    const sealedData = (sealed: Uint8Array) => {
      if (sealed.length < NONCE_LENGTH + 16) throw new DecryptionError('Chunk too short');
      return ExpoCrypto.AESSealedData.fromCombined(sealed, { ivLength: NONCE_LENGTH, tagLength: 16 });
    };
    const guard = async <T>(fn: () => Promise<T>): Promise<T> => {
      try {
        return await fn();
      } catch (e) {
        throw e instanceof DecryptionError ? e : new DecryptionError();
      }
    };
    return {
      seal: async (plaintext, aad) => {
        const s = await ExpoCrypto.aesEncryptAsync(plaintext, k, { additionalData: aad });
        return s.combined();
      },
      open: (sealed, aad) =>
        guard(() => ExpoCrypto.aesDecryptAsync(sealedData(sealed), k, { additionalData: aad })),
      openBase64: (sealed, aad) =>
        guard(() =>
          ExpoCrypto.aesDecryptAsync(sealedData(sealed), k, { additionalData: aad, output: 'base64' }),
        ),
    };
  },
};

/**
 * Proves the native cipher writes exactly the format the JS one reads (and
 * vice versa), so every file stays readable whichever engine wrote it.
 */
async function nativeIsCompatible(): Promise<boolean> {
  try {
    const key = randomBytes(32);
    const aad = Uint8Array.of(1, 2, 3);
    const plain = randomBytes(48);
    const [n, j] = await Promise.all([nativeCipher.load(key), jsCipher.load(key)]);
    const a = await j.open(await n.seal(plain, aad), aad);
    const b = await n.open(await j.seal(plain, aad), aad);
    return b64.encode(a) === b64.encode(plain) && b64.encode(b) === b64.encode(plain);
  } catch {
    return false;
  }
}

let chosen: Promise<ChunkCipher> | null = null;

export function getChunkCipher(): Promise<ChunkCipher> {
  if (!chosen) {
    const available =
      typeof ExpoCrypto.aesEncryptAsync === 'function' &&
      typeof ExpoCrypto.AESEncryptionKey?.import === 'function';
    chosen = available
      ? nativeIsCompatible().then((ok) => (ok ? nativeCipher : jsCipher))
      : Promise.resolve(jsCipher);
  }
  return chosen;
}

/** Tests can force a cipher. */
export function setChunkCipher(cipher: ChunkCipher | null) {
  chosen = cipher ? Promise.resolve(cipher) : null;
}
