import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

import type { Sql } from './db.ts';
import { HttpError } from './http.ts';

/**
 * Account recovery secrets.
 *
 * Every Google account gets one random 128-bit secret. The app turns it into
 * the vault's recovery key (it used to be the 12-word Recovery Kit the person
 * wrote down), so signing in with the same Google account is enough to open
 * the vault on a new phone, after a forgotten PIN, or from a backup file.
 *
 * The secrets are stored encrypted (AES-256-GCM) with ACCOUNT_KEY_SECRET, a
 * Railway variable, so a copy of the database alone opens nothing.
 */
const SECRET_BYTES = 16;

export interface AccountKeyring {
  seal(plain: Buffer): Buffer;
  open(sealed: Buffer): Buffer;
}

export function createKeyring(secret: string | undefined): AccountKeyring | null {
  if (!secret || secret.length < 16) return null;
  const key = createHash('sha256').update(`my-wallet/account-secrets/v1|${secret}`).digest();
  return {
    seal(plain) {
      const iv = randomBytes(12);
      const c = createCipheriv('aes-256-gcm', key, iv);
      const body = Buffer.concat([c.update(plain), c.final()]);
      return Buffer.concat([iv, body, c.getAuthTag()]);
    },
    open(sealed) {
      const d = createDecipheriv('aes-256-gcm', key, sealed.subarray(0, 12));
      d.setAuthTag(sealed.subarray(sealed.length - 16));
      return Buffer.concat([d.update(sealed.subarray(12, sealed.length - 16)), d.final()]);
    },
  };
}

/** The account's recovery secret, made on first use. */
export async function accountSecret(sql: Sql, keyring: AccountKeyring | null, userId: string): Promise<Buffer> {
  if (!keyring) throw new HttpError(503, 'Accounts aren’t set up on the server yet');
  const read = async () => {
    const [row] = await sql`SELECT account_secret FROM users WHERE id = ${userId}`;
    if (!row) throw new HttpError(401, 'Sign in');
    return row.account_secret ? Buffer.from(row.account_secret) : null;
  };
  let sealed = await read();
  if (!sealed) {
    // Only the first request writes one, so two phones signing in at once agree.
    await sql`UPDATE users SET account_secret = ${keyring.seal(randomBytes(SECRET_BYTES))}
              WHERE id = ${userId} AND account_secret IS NULL`;
    sealed = await read();
  }
  try {
    return keyring.open(sealed!);
  } catch {
    throw new HttpError(500, 'This account’s key can’t be read. Ask Krishna to check ACCOUNT_KEY_SECRET.');
  }
}
