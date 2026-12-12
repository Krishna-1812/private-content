import { createPrivateKey, createPublicKey, generateKeyPairSync } from 'node:crypto';

import type { AccountKeyring } from './accountKeys.ts';
import type { Sql } from './db.ts';
import { HttpError } from './http.ts';

/**
 * The admin key (X25519): every friend's vault key is sealed to its public
 * half, so the admin page can open any vault.
 *
 * The server keeps the private half sealed with ACCOUNT_KEY_SECRET and hands
 * it to the admin's browser after the admin signs in with Google (ADMIN_EMAIL).
 * No admin password: the Google account is the way in. An admin key made
 * earlier with a password moves over once, when the admin types it again.
 */
const PKCS8_X25519 = Buffer.from('302e020100300506032b656e04220420', 'hex');

/** The public key for a raw 32-byte X25519 private key. */
export function x25519Public(privateKey: Buffer): Buffer {
  const key = createPrivateKey({
    key: Buffer.concat([PKCS8_X25519, privateKey]),
    format: 'der',
    type: 'pkcs8',
  });
  return Buffer.from(createPublicKey(key).export({ format: 'jwk' }).x!, 'base64url');
}

export function newAdminPair(): { publicKey: Buffer; privateKey: Buffer } {
  const { privateKey } = generateKeyPairSync('x25519');
  const raw = Buffer.from(privateKey.export({ format: 'jwk' }).d!, 'base64url');
  return { privateKey: raw, publicKey: x25519Public(raw) };
}

export type AdminState = 'ready' | 'needsPassword' | 'none';

export async function adminState(sql: Sql): Promise<AdminState> {
  const [row] = await sql`SELECT sealed_private_key IS NOT NULL AS ready FROM admin WHERE id = 1`;
  return !row ? 'none' : row.ready ? 'ready' : 'needsPassword';
}

/** Makes the admin key on first start (when ACCOUNT_KEY_SECRET is set). */
export async function ensureAdminKey(sql: Sql, keyring: AccountKeyring | null): Promise<void> {
  if (!keyring || (await adminState(sql)) !== 'none') return;
  const { publicKey, privateKey } = newAdminPair();
  await sql`
    INSERT INTO admin (id, public_key, sealed_private_key)
    VALUES (1, ${publicKey.toString('base64')}, ${keyring.seal(privateKey)})
    ON CONFLICT (id) DO NOTHING`;
}

/** Stores the admin private key sealed, if it really belongs to the admin public key. */
export async function keepAdminKey(sql: Sql, keyring: AccountKeyring, privateKey: Buffer): Promise<boolean> {
  if (privateKey.length !== 32) return false;
  const [row] = await sql`SELECT public_key FROM admin WHERE id = 1`;
  if (!row || x25519Public(privateKey).toString('base64') !== row.public_key) return false;
  await sql`UPDATE admin SET sealed_private_key = ${keyring.seal(privateKey)} WHERE id = 1`;
  return true;
}

/** A brand-new admin key (the old password is forgotten). Apps re-seal their vaults to it. */
export async function replaceAdminKey(sql: Sql, keyring: AccountKeyring): Promise<void> {
  const { publicKey, privateKey } = newAdminPair();
  await sql`
    UPDATE admin SET public_key = ${publicKey.toString('base64')}, sealed_private_key = ${keyring.seal(privateKey)},
      wrapped_private_key = NULL, kdf = NULL, auth_salt = NULL, auth_hash = NULL
    WHERE id = 1`;
}

export async function adminPrivateKey(sql: Sql, keyring: AccountKeyring): Promise<Buffer | null> {
  const [row] = await sql`SELECT sealed_private_key FROM admin WHERE id = 1`;
  if (!row?.sealed_private_key) return null;
  try {
    return keyring.open(Buffer.from(row.sealed_private_key));
  } catch {
    // Sealed with a different ACCOUNT_KEY_SECRET: say so instead of a bare crypto error.
    throw new HttpError(500, 'The admin key can’t be read. Check that ACCOUNT_KEY_SECRET hasn’t changed.');
  }
}
