import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

/**
 * Passwords never reach the server. A phone (or the admin page) stretches the
 * password itself and sends only a derived "auth key"; the key that unlocks
 * data is derived separately and never leaves the device. The server stretches
 * the auth key once more before storing it, so a leaked database can't be
 * replayed to log in.
 */
const SCRYPT = { N: 2 ** 14, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function stretch(authKey: Buffer, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(authKey, salt, 32, SCRYPT, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashAuthKey(authKey: Buffer): Promise<{ salt: Buffer; hash: Buffer }> {
  const salt = randomBytes(16);
  return { salt, hash: await stretch(authKey, salt) };
}

export async function verifyAuthKey(authKey: Buffer, salt: Buffer, hash: Buffer): Promise<boolean> {
  const candidate = await stretch(authKey, salt);
  return candidate.length === hash.length && timingSafeEqual(candidate, hash);
}

/** A random bearer token; only its hash is stored. */
export function newToken(): { token: string; hash: Buffer } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: tokenHash(token) };
}

export const tokenHash = (token: string) => createHash('sha256').update(token).digest();

export function safeEqualString(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** Simple fixed-window limiter for sign-in style endpoints. */
export function rateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, { count: number; until: number }>();
  return (key: string): boolean => {
    const now = Date.now();
    if (hits.size > 10_000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
    const entry = hits.get(key);
    if (!entry || entry.until < now) {
      hits.set(key, { count: 1, until: now + windowMs });
      return true;
    }
    entry.count += 1;
    return entry.count <= limit;
  };
}

export const USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/;
