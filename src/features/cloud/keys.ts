import { sha256 } from '@noble/hashes/sha2.js';

import { open, seal } from '@/features/security/crypto/aead';
import { b64, utf8, wipe } from '@/features/security/crypto/bytes';
import { deriveKey, stretchPin, type ScryptParams } from '@/features/security/crypto/kdf';
import { randomBytes } from '@/features/security/crypto/random';
import { generateBoxKeyPair, openSealedBox, sealToPublicKey } from '@/features/security/crypto/sealedBox';

/**
 * Keys for the cloud copy.
 *
 *   account password ──scrypt──▶ master ─┬─ HKDF ▶ auth key   (sent to the server to sign in)
 *                                        └─ HKDF ▶ wrap key   (never leaves the device)
 *
 *   cloud slot = AES-GCM(wrap key, vault key)          → restore on a new phone with the password
 *   admin slot = sealed box(admin public key, vault key) → only the admin's private key opens it
 *
 *   admin password ──scrypt──▶ master ─┬─ HKDF ▶ admin auth key
 *                                      └─ HKDF ▶ admin wrap key ─▶ AES-GCM(admin private key)
 *
 * The server stores slots, the wrapped admin key and ciphertext, so neither
 * Railway nor a leaked database can read anything without a password.
 */
export const ACCOUNT_KDF: ScryptParams = { alg: 'scrypt', logN: 15, r: 8, p: 1 };
export const ADMIN_KDF: ScryptParams = { alg: 'scrypt', logN: 16, r: 8, p: 1 };
export const MIN_PASSWORD = 10;
export const MIN_ADMIN_PASSWORD = 12;

export const normalizeUsername = (u: string) => u.trim().toLowerCase();

/** Per-account salt, derived from the username so signing in needs no extra round trip. */
function accountSalt(username: string) {
  return sha256(utf8.encode(`my-wallet/cloud-account|${normalizeUsername(username)}`)).slice(0, 16);
}

export interface AccountKeys {
  authKey: Uint8Array;
  wrapKey: Uint8Array;
}

export async function deriveAccountKeys(
  username: string,
  password: string,
  params: ScryptParams = ACCOUNT_KDF,
): Promise<AccountKeys> {
  const master = await stretchPin(password, accountSalt(username), params);
  try {
    return { authKey: deriveKey(master, 'cloud-auth/v1'), wrapKey: deriveKey(master, 'cloud-wrap/v1') };
  } finally {
    wipe(master);
  }
}

export const sealCloudSlot = (wrapKey: Uint8Array, vaultKey: Uint8Array, vaultId: string) =>
  b64.encode(seal(wrapKey, vaultKey, `cloud-slot|${vaultId}`));

export const openCloudSlot = (wrapKey: Uint8Array, slot: string, vaultId: string) =>
  open(wrapKey, b64.decode(slot), `cloud-slot|${vaultId}`);

export const sealAdminSlot = (adminPublicKey: string, vaultKey: Uint8Array, vaultId: string) =>
  b64.encode(sealToPublicKey(b64.decode(adminPublicKey), vaultKey, `admin-slot|${vaultId}`));

export const openAdminSlot = (adminSecret: Uint8Array, slot: string, vaultId: string) =>
  openSealedBox(adminSecret, b64.decode(slot), `admin-slot|${vaultId}`);

export interface AdminKdf extends ScryptParams {
  salt: string;
}

async function adminMaster(password: string, kdf: AdminKdf) {
  const master = await stretchPin(password, b64.decode(kdf.salt), kdf);
  try {
    return { authKey: deriveKey(master, 'admin-auth/v1'), wrapKey: deriveKey(master, 'admin-wrap/v1') };
  } finally {
    wipe(master);
  }
}

/** Creates the admin key pair, wrapped by the admin password (done once, in the admin's browser). */
export async function createAdminKeys(password: string, params: ScryptParams = ADMIN_KDF) {
  const kdf: AdminKdf = { ...params, salt: b64.encode(randomBytes(16)) };
  const { authKey, wrapKey } = await adminMaster(password, kdf);
  const { publicKey, secretKey } = generateBoxKeyPair();
  const wrappedPrivateKey = b64.encode(seal(wrapKey, secretKey, 'admin-key/v1'));
  wipe(wrapKey);
  return { kdf, authKey, publicKey: b64.encode(publicKey), wrappedPrivateKey, secretKey };
}

export const adminAuthKey = async (password: string, kdf: AdminKdf) => {
  const { authKey, wrapKey } = await adminMaster(password, kdf);
  wipe(wrapKey);
  return authKey;
};

/** Unwraps the admin private key with the admin password. Throws if the password is wrong. */
export async function openAdminKey(password: string, kdf: AdminKdf, wrappedPrivateKey: string) {
  const { authKey, wrapKey } = await adminMaster(password, kdf);
  try {
    return { authKey, secretKey: open(wrapKey, b64.decode(wrappedPrivateKey), 'admin-key/v1') };
  } finally {
    wipe(wrapKey);
  }
}

/** A short, human-checkable fingerprint of the admin public key. */
export function adminFingerprint(publicKey: string) {
  const hex = Array.from(sha256(b64.decode(publicKey)).slice(0, 6), (x) =>
    x.toString(16).padStart(2, '0'),
  ).join('');
  return hex.toUpperCase().match(/.{4}/g)!.join('-');
}
