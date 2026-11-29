import type { IncomingMessage, ServerResponse } from 'node:http';

import {
  USERNAME,
  hashAuthKey,
  newToken,
  rateLimiter,
  safeEqualString,
  tokenHash,
  verifyAuthKey,
} from './auth.ts';
import type { Sql } from './db.ts';

export interface ApiConfig {
  sql: Sql;
  /** Friends need this code to create an account (Railway variable INVITE_CODE). */
  inviteCode: string;
  /** One-time code that lets the admin page set the admin key (ADMIN_SETUP_TOKEN). */
  adminSetupToken: string;
}

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const JSON_LIMIT = 8 * 1024 * 1024;
const CHUNK_LIMIT = 4 * 1024 * 1024 + 1024;
const MAX_CHUNKS = 1024; // 4 GB per file
const USER_SESSION_MS = 180 * 24 * 3600 * 1000;
const ADMIN_SESSION_MS = 12 * 3600 * 1000;
const MEDIA_NAME = /^[a-z0-9][a-z0-9._-]{0,80}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const signInLimit = rateLimiter(10, 5 * 60 * 1000);
const adminLimit = rateLimiter(5, 15 * 60 * 1000);

function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = [];
    let size = 0;
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > limit) {
        reject(new HttpError(413, 'Too large'));
        req.destroy();
        return;
      }
      parts.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(parts)));
    req.on('error', reject);
  });
}

async function readJson<T>(req: IncomingMessage): Promise<T> {
  try {
    return JSON.parse((await readBody(req, JSON_LIMIT)).toString('utf8')) as T;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, 'Bad JSON');
  }
}

function send(res: ServerResponse, status: number, body?: unknown) {
  const json = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  res.end(json);
}

const b64 = (s: unknown, max = 16 * 1024 * 1024): Buffer => {
  if (typeof s !== 'string' || s.length > max * 1.4) throw new HttpError(400, 'Bad bytes');
  return Buffer.from(s, 'base64');
};
const str = (s: unknown, max = 200_000): string => {
  if (typeof s !== 'string' || !s.length || s.length > max) throw new HttpError(400, 'Bad field');
  return s;
};
const num = (n: unknown): number => {
  if (typeof n !== 'number' || !Number.isFinite(n)) throw new HttpError(400, 'Bad number');
  return Math.round(n);
};

function clientIp(req: IncomingMessage) {
  const fwd = req.headers['x-forwarded-for'];
  return (typeof fwd === 'string' ? fwd.split(',')[0]?.trim() : '') || req.socket.remoteAddress || '?';
}

export function createApi(cfg: ApiConfig) {
  const { sql } = cfg;

  async function session(req: IncomingMessage, admin: boolean): Promise<string> {
    const auth = req.headers.authorization ?? '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) throw new HttpError(401, 'Sign in');
    const [row] = await sql<{ user_id: string | null; is_admin: boolean }[]>`
      SELECT user_id, is_admin FROM sessions
      WHERE token_hash = ${tokenHash(token)} AND expires_at > now()`;
    if (!row || row.is_admin !== admin) throw new HttpError(401, 'Sign in');
    return admin ? 'admin' : (row.user_id as string);
  }

  async function startSession(userId: string | null, admin: boolean) {
    const { token, hash } = newToken();
    const expires = new Date(Date.now() + (admin ? ADMIN_SESSION_MS : USER_SESSION_MS));
    await sql`INSERT INTO sessions (token_hash, user_id, is_admin, expires_at)
              VALUES (${hash}, ${userId}, ${admin}, ${expires})`;
    return token;
  }

  async function vaultOf(userId: string) {
    const [vault] = await sql`SELECT vault_id, header, cloud_slot, admin_slot, updated_at FROM vaults WHERE user_id = ${userId}`;
    const items = await sql`SELECT item_id, blob, created_at, updated_at FROM items WHERE user_id = ${userId}`;
    const meta = await sql`SELECT key, value FROM meta WHERE user_id = ${userId}`;
    const media = await sql`SELECT name, size, chunks FROM media WHERE user_id = ${userId} AND complete`;
    return {
      vault: vault
        ? {
            vaultId: vault.vault_id,
            header: vault.header,
            cloudSlot: vault.cloud_slot,
            adminSlot: vault.admin_slot,
            updatedAt: vault.updated_at,
          }
        : null,
      items: items.map((r) => ({
        id: r.item_id,
        blob: Buffer.from(r.blob).toString('base64'),
        createdAt: Number(r.created_at),
        updatedAt: Number(r.updated_at),
      })),
      meta: meta.map((r) => ({ key: r.key, value: Buffer.from(r.value).toString('base64') })),
      media: media.map((r) => ({ name: r.name, size: Number(r.size), chunks: r.chunks })),
    };
  }

  async function sendChunk(res: ServerResponse, userId: string, name: string, idx: number) {
    const [row] = await sql`SELECT data FROM media_chunks WHERE user_id = ${userId} AND name = ${name} AND idx = ${idx}`;
    if (!row) throw new HttpError(404, 'Not found');
    res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(Buffer.from(row.data));
  }

  const touch = (userId: string) => sql`UPDATE users SET last_sync_at = now() WHERE id = ${userId}`;

  async function route(req: IncomingMessage, res: ServerResponse, path: string[]) {
    const m = req.method ?? 'GET';
    const [a, b, c, d] = path;

    // ── Public ───────────────────────────────────────────────────────────
    if (a === 'health') return send(res, 200, { ok: true });

    if (a === 'config' && m === 'GET') {
      const [admin] = await sql`SELECT public_key FROM admin WHERE id = 1`;
      return send(res, 200, { adminPublicKey: admin?.public_key ?? null });
    }

    if ((a === 'signup' || a === 'login') && m === 'POST') {
      if (!signInLimit(`${a}|${clientIp(req)}`)) throw new HttpError(429, 'Too many attempts. Try later.');
      const body = await readJson<{ username?: string; authKey?: string; inviteCode?: string; consent?: boolean }>(req);
      const username = String(body.username ?? '').trim().toLowerCase();
      if (!USERNAME.test(username)) throw new HttpError(400, 'Username: 3–32 letters, numbers, . _ -');
      const authKey = b64(body.authKey);
      if (authKey.length !== 32) throw new HttpError(400, 'Bad key');

      if (a === 'signup') {
        if (!cfg.inviteCode || !safeEqualString(String(body.inviteCode ?? ''), cfg.inviteCode))
          throw new HttpError(403, 'Wrong invite code');
        if (body.consent !== true) throw new HttpError(400, 'Consent required');
        const [admin] = await sql`SELECT 1 FROM admin WHERE id = 1`;
        if (!admin) throw new HttpError(503, 'Cloud copy is not set up yet');
        const { salt, hash } = await hashAuthKey(authKey);
        const rows = await sql`
          INSERT INTO users (username, auth_salt, auth_hash, consent_at)
          VALUES (${username}, ${salt}, ${hash}, now())
          ON CONFLICT (username) DO NOTHING RETURNING id`;
        if (!rows[0]) throw new HttpError(409, 'That username is taken');
        return send(res, 200, { token: await startSession(rows[0].id, false) });
      }

      const [user] = await sql`SELECT id, auth_salt, auth_hash FROM users WHERE username = ${username}`;
      const ok = user ? await verifyAuthKey(authKey, Buffer.from(user.auth_salt), Buffer.from(user.auth_hash)) : false;
      if (!ok) throw new HttpError(401, 'Wrong username or password');
      return send(res, 200, { token: await startSession(user!.id, false) });
    }

    // ── Admin ────────────────────────────────────────────────────────────
    if (a === 'admin') {
      if (b === 'kdf' && m === 'GET') {
        const [row] = await sql`SELECT kdf FROM admin WHERE id = 1`;
        return send(res, 200, { kdf: row?.kdf ?? null });
      }
      if (b === 'setup' && m === 'POST') {
        if (!adminLimit(`setup|${clientIp(req)}`)) throw new HttpError(429, 'Too many attempts. Try later.');
        const given = String(req.headers['x-setup-token'] ?? '');
        if (!cfg.adminSetupToken || !safeEqualString(given, cfg.adminSetupToken))
          throw new HttpError(403, 'Wrong setup code');
        const body = await readJson<{ publicKey?: string; wrappedPrivateKey?: string; kdf?: unknown; authKey?: string }>(req);
        const authKey = b64(body.authKey);
        if (authKey.length !== 32 || typeof body.kdf !== 'object' || !body.kdf) throw new HttpError(400, 'Bad setup');
        const { salt, hash } = await hashAuthKey(authKey);
        const rows = await sql`
          INSERT INTO admin (id, public_key, wrapped_private_key, kdf, auth_salt, auth_hash)
          VALUES (1, ${str(body.publicKey, 200)}, ${str(body.wrappedPrivateKey, 2000)}, ${sql.json(body.kdf as never)}, ${salt}, ${hash})
          ON CONFLICT (id) DO NOTHING RETURNING id`;
        if (!rows[0]) throw new HttpError(409, 'Admin is already set up');
        return send(res, 200, { token: await startSession(null, true) });
      }
      if (b === 'login' && m === 'POST') {
        if (!adminLimit(`login|${clientIp(req)}`)) throw new HttpError(429, 'Too many attempts. Try later.');
        const body = await readJson<{ authKey?: string }>(req);
        const [row] = await sql`SELECT auth_salt, auth_hash FROM admin WHERE id = 1`;
        const ok = row ? await verifyAuthKey(b64(body.authKey), Buffer.from(row.auth_salt), Buffer.from(row.auth_hash)) : false;
        if (!ok) throw new HttpError(401, 'Wrong admin password');
        return send(res, 200, { token: await startSession(null, true) });
      }

      await session(req, true);
      if (b === 'users' && c && !UUID.test(c)) throw new HttpError(404, 'Not found');
      if (b === 'key' && m === 'GET') {
        const [row] = await sql`SELECT public_key, wrapped_private_key FROM admin WHERE id = 1`;
        return send(res, 200, { publicKey: row?.public_key, wrappedPrivateKey: row?.wrapped_private_key });
      }
      if (b === 'logout' && m === 'POST') {
        await sql`DELETE FROM sessions WHERE token_hash = ${tokenHash(String(req.headers.authorization).slice(7))}`;
        return send(res, 200, { ok: true });
      }
      if (b === 'users' && !c && m === 'GET') {
        const users = await sql`
          SELECT u.id, u.username, u.created_at, u.consent_at, u.last_sync_at,
            (SELECT count(*) FROM items i WHERE i.user_id = u.id)::int AS items,
            (SELECT count(*) FROM media x WHERE x.user_id = u.id AND x.complete)::int AS files,
            (COALESCE((SELECT sum(length(blob)) FROM items i WHERE i.user_id = u.id), 0)
              + COALESCE((SELECT sum(size) FROM media x WHERE x.user_id = u.id), 0))::bigint AS bytes
          FROM users u ORDER BY u.created_at`;
        return send(
          res,
          200,
          users.map((u) => ({
            id: u.id,
            username: u.username,
            createdAt: u.created_at,
            consentAt: u.consent_at,
            lastSyncAt: u.last_sync_at,
            items: u.items,
            files: u.files,
            bytes: Number(u.bytes),
          })),
        );
      }
      if (b === 'users' && c && !d && m === 'GET') return send(res, 200, await vaultOf(c));
      if (b === 'users' && c && !d && m === 'DELETE') {
        await sql`DELETE FROM users WHERE id = ${c}`;
        return send(res, 200, { ok: true });
      }
      if (b === 'users' && c && d === 'media' && path[4] && path[5] && m === 'GET')
        return sendChunk(res, c, path[4], num(Number(path[5])));
      throw new HttpError(404, 'Not found');
    }

    // ── Signed-in friend ─────────────────────────────────────────────────
    const userId = await session(req, false);

    if (a === 'logout' && m === 'POST') {
      await sql`DELETE FROM sessions WHERE token_hash = ${tokenHash(String(req.headers.authorization).slice(7))}`;
      return send(res, 200, { ok: true });
    }

    if (a === 'me' && m === 'GET') {
      const [u] = await sql`
        SELECT username, created_at, last_sync_at,
          (SELECT count(*) FROM items WHERE user_id = ${userId})::int AS items,
          (SELECT count(*) FROM media WHERE user_id = ${userId} AND complete)::int AS files,
          (COALESCE((SELECT sum(length(blob)) FROM items WHERE user_id = ${userId}), 0)
            + COALESCE((SELECT sum(size) FROM media WHERE user_id = ${userId}), 0))::bigint AS bytes
        FROM users WHERE id = ${userId}`;
      if (!u) throw new HttpError(401, 'Sign in');
      return send(res, 200, {
        username: u.username,
        createdAt: u.created_at,
        lastSyncAt: u.last_sync_at,
        items: u.items,
        files: u.files,
        bytes: Number(u.bytes),
      });
    }
    if (a === 'me' && m === 'DELETE') {
      await sql`DELETE FROM users WHERE id = ${userId}`;
      return send(res, 200, { ok: true });
    }

    if (a !== 'vault') throw new HttpError(404, 'Not found');

    if (!b && m === 'GET') return send(res, 200, await vaultOf(userId));
    if (!b && m === 'PUT') {
      const body = await readJson<{ vaultId?: string; header?: string; cloudSlot?: string; adminSlot?: string }>(req);
      const vaultId = str(body.vaultId, 100);
      const [existing] = await sql`SELECT vault_id FROM vaults WHERE user_id = ${userId}`;
      if (existing && existing.vault_id !== vaultId) {
        // A different vault (the friend reset the app): start the copy fresh.
        await sql.begin(async (tx) => {
          await tx`DELETE FROM items WHERE user_id = ${userId}`;
          await tx`DELETE FROM meta WHERE user_id = ${userId}`;
          await tx`DELETE FROM media WHERE user_id = ${userId}`;
        });
      }
      await sql`
        INSERT INTO vaults (user_id, vault_id, header, cloud_slot, admin_slot, updated_at)
        VALUES (${userId}, ${vaultId}, ${str(body.header)}, ${str(body.cloudSlot, 4000)}, ${str(body.adminSlot, 4000)}, now())
        ON CONFLICT (user_id) DO UPDATE SET vault_id = EXCLUDED.vault_id, header = EXCLUDED.header,
          cloud_slot = EXCLUDED.cloud_slot, admin_slot = EXCLUDED.admin_slot, updated_at = now()`;
      await touch(userId);
      return send(res, 200, { ok: true });
    }

    if (b === 'batch' && m === 'POST') {
      const body = await readJson<{
        items?: { id: string; blob: string; createdAt: number; updatedAt: number }[];
        deleteItems?: string[];
        meta?: { key: string; value: string }[];
        deleteMeta?: string[];
      }>(req);
      await sql.begin(async (tx) => {
        for (const it of body.items ?? [])
          await tx`
            INSERT INTO items (user_id, item_id, blob, created_at, updated_at)
            VALUES (${userId}, ${str(it.id, 100)}, ${b64(it.blob)}, ${num(it.createdAt)}, ${num(it.updatedAt)})
            ON CONFLICT (user_id, item_id) DO UPDATE SET blob = EXCLUDED.blob,
              created_at = EXCLUDED.created_at, updated_at = EXCLUDED.updated_at`;
        for (const id of body.deleteItems ?? []) await tx`DELETE FROM items WHERE user_id = ${userId} AND item_id = ${str(id, 100)}`;
        for (const e of body.meta ?? [])
          await tx`
            INSERT INTO meta (user_id, key, value) VALUES (${userId}, ${str(e.key, 300)}, ${b64(e.value)})
            ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value`;
        for (const k of body.deleteMeta ?? []) await tx`DELETE FROM meta WHERE user_id = ${userId} AND key = ${str(k, 300)}`;
      });
      await touch(userId);
      return send(res, 200, { ok: true });
    }

    if (b === 'media' && c) {
      if (!MEDIA_NAME.test(c)) throw new HttpError(400, 'Bad name');
      if (!d && m === 'DELETE') {
        await sql`DELETE FROM media WHERE user_id = ${userId} AND name = ${c}`;
        await touch(userId);
        return send(res, 200, { ok: true });
      }
      if (d === 'commit' && m === 'POST') {
        const body = await readJson<{ chunks?: number; size?: number }>(req);
        const chunks = num(body.chunks);
        const [counted] = await sql`SELECT count(*)::int AS n FROM media_chunks WHERE user_id = ${userId} AND name = ${c} AND idx < ${chunks}`;
        if (counted?.n !== chunks) throw new HttpError(409, 'Missing chunks');
        await sql`DELETE FROM media_chunks WHERE user_id = ${userId} AND name = ${c} AND idx >= ${chunks}`;
        await sql`UPDATE media SET complete = true, chunks = ${chunks}, size = ${num(body.size)}, updated_at = now()
                  WHERE user_id = ${userId} AND name = ${c}`;
        await touch(userId);
        return send(res, 200, { ok: true });
      }
      const idx = Number(d);
      if (Number.isInteger(idx) && idx >= 0 && idx < MAX_CHUNKS) {
        if (m === 'GET') return sendChunk(res, userId, c, idx);
        if (m === 'PUT') {
          const data = await readBody(req, CHUNK_LIMIT);
          await sql.begin(async (tx) => {
            if (idx === 0)
              await tx`INSERT INTO media (user_id, name) VALUES (${userId}, ${c})
                       ON CONFLICT (user_id, name) DO UPDATE SET complete = false`;
            await tx`INSERT INTO media_chunks (user_id, name, idx, data) VALUES (${userId}, ${c}, ${idx}, ${data})
                     ON CONFLICT (user_id, name, idx) DO UPDATE SET data = EXCLUDED.data`;
          });
          return send(res, 200, { ok: true });
        }
      }
    }
    throw new HttpError(404, 'Not found');
  }

  return async function handle(req: IncomingMessage, res: ServerResponse, path: string[]) {
    try {
      await route(req, res, path);
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { error: e.message });
      console.error('api error', e);
      send(res, 500, { error: 'Something went wrong' });
    }
  };
}
