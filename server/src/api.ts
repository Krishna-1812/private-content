import type { IncomingMessage, ServerResponse } from 'node:http';

import Anthropic from '@anthropic-ai/sdk';

import { accountSecret, type AccountKeyring } from './accountKeys.ts';
import { adminPrivateKey, adminState, ensureAdminKey, keepAdminKey, replaceAdminKey } from './adminKey.ts';
import { AI_CONSENT_VERSION, askWallet, logUsage, parseSpend, scanDocument, type SpendTaxonomy } from './ai.ts';
import { analyticsOverview, ingestEvents, personActivity, type IncomingDevice, type IncomingEvent } from './analytics.ts';
import { newToken, rateLimiter, tokenHash, verifyAuthKey } from './auth.ts';
import type { Sql } from './db.ts';
import { finish, safeReturnUrl, startUrl, takeCode, type AuthMode, type GoogleConfig } from './google.ts';
import { HttpError, b64, bearer, clientIp, num, readBody, readJson, redirect, send, str } from './http.ts';

export interface ApiConfig {
  sql: Sql;
  /** Google OAuth (Web application client). Without it, sign-in is off. */
  google: GoogleConfig | null;
  /** The one Google account allowed to open the admin page. */
  adminEmail: string;
  /** No longer used: the admin key is made by the server. */
  adminSetupToken?: string;
  /** Claude, for Smart scan and Ask My Wallet. Without it, AI is off. */
  ai?: Anthropic | null;
  /** Seals each account's recovery secret (ACCOUNT_KEY_SECRET). Without it, sign-up is off. */
  accountKeys?: AccountKeyring | null;
  /** Categories and merchants from card-rules.json, for the card advisor. Without it, the advisor's AI is off. */
  spendTaxonomy?: SpendTaxonomy | null;
}

/** Bumped when the consent wording changes; friends agree again. */
export const CONSENT_VERSION = 2;

const CHUNK_LIMIT = 4 * 1024 * 1024 + 1024;
const MAX_CHUNKS = 1024; // 4 GB per file
const USER_SESSION_MS = 180 * 24 * 3600 * 1000;
const ADMIN_SESSION_MS = 12 * 3600 * 1000;
const ADMIN_GOOGLE_MS = 15 * 60 * 1000;
const MEDIA_NAME = /^[a-z0-9][a-z0-9._-]{0,80}$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SessionKind = 'user' | 'admin' | 'admin_google';

const exchangeLimit = rateLimiter(30, 5 * 60 * 1000);
const adminLimit = rateLimiter(8, 15 * 60 * 1000);
/** Not a spending cap: a guard against an app stuck in a loop. */
const aiLimit = rateLimiter(40, 60 * 1000);
const SCAN_LIMIT = 16 * 1024 * 1024;

const clampDays = (q: URLSearchParams) => Math.min(365, Math.max(1, Number(q.get('days') ?? 30) || 30));

export function createApi(cfg: ApiConfig) {
  const { sql } = cfg;

  async function session(req: IncomingMessage, kind: SessionKind): Promise<string> {
    const token = bearer(req);
    if (!token) throw new HttpError(401, 'Sign in');
    const [row] = await sql<{ user_id: string | null; kind: string }[]>`
      SELECT user_id, kind FROM sessions WHERE token_hash = ${tokenHash(token)} AND expires_at > now()`;
    if (!row || row.kind !== kind) throw new HttpError(401, 'Sign in');
    return row.user_id ?? kind;
  }

  async function startSession(userId: string | null, kind: SessionKind) {
    const { token, hash } = newToken();
    const ms = kind === 'user' ? USER_SESSION_MS : kind === 'admin' ? ADMIN_SESSION_MS : ADMIN_GOOGLE_MS;
    await sql`INSERT INTO sessions (token_hash, user_id, is_admin, kind, expires_at)
              VALUES (${hash}, ${userId}, ${kind !== 'user'}, ${kind}, ${new Date(Date.now() + ms)})`;
    return token;
  }

  async function consented(userId: string) {
    const [u] = await sql`SELECT consent_version FROM users WHERE id = ${userId}`;
    if (!u || (u.consent_version ?? 0) < CONSENT_VERSION) throw new HttpError(403, 'Agree to the cloud copy terms first');
  }

  async function profileOf(userId: string) {
    const [u] = await sql`
      SELECT u.email, u.name, u.picture, u.created_at, u.last_sync_at, u.consent_version, u.ai_consent_version, v.vault_id,
        (SELECT count(*) FROM items WHERE user_id = u.id)::int AS items,
        (SELECT count(*) FROM media WHERE user_id = u.id AND complete)::int AS files,
        (COALESCE((SELECT sum(length(blob)) FROM items WHERE user_id = u.id), 0)
          + COALESCE((SELECT sum(size) FROM media WHERE user_id = u.id), 0))::bigint AS bytes
      FROM users u LEFT JOIN vaults v ON v.user_id = u.id WHERE u.id = ${userId}`;
    if (!u) throw new HttpError(401, 'Sign in');
    return {
      email: u.email,
      name: u.name,
      picture: u.picture,
      createdAt: u.created_at,
      lastSyncAt: u.last_sync_at,
      consented: (u.consent_version ?? 0) >= CONSENT_VERSION,
      aiEnabled: (u.ai_consent_version ?? 0) >= AI_CONSENT_VERSION,
      vaultId: u.vault_id ?? null,
      items: u.items,
      files: u.files,
      bytes: Number(u.bytes),
    };
  }

  async function vaultOf(userId: string) {
    const [vault] = await sql`SELECT vault_id, header, admin_slot, updated_at FROM vaults WHERE user_id = ${userId}`;
    const items = await sql`SELECT item_id, blob, created_at, updated_at FROM items WHERE user_id = ${userId}`;
    const meta = await sql`SELECT key, value FROM meta WHERE user_id = ${userId}`;
    const media = await sql`SELECT name, size, chunks FROM media WHERE user_id = ${userId} AND complete`;
    return {
      vault: vault
        ? { vaultId: vault.vault_id, header: vault.header, adminSlot: vault.admin_slot, updatedAt: vault.updated_at }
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

  const touch = (userId: string) =>
    sql`UPDATE users SET last_sync_at = now(), last_seen_at = now() WHERE id = ${userId}`;

  async function route(req: IncomingMessage, res: ServerResponse, path: string[], query: URLSearchParams) {
    const m = req.method ?? 'GET';
    const [a, b, c, d] = path;

    // ── Public ───────────────────────────────────────────────────────────
    if (a === 'health') return send(res, 200, { ok: true });

    if (a === 'config' && m === 'GET') {
      const [admin] = await sql`SELECT public_key FROM admin WHERE id = 1`;
      return send(res, 200, {
        adminPublicKey: admin?.public_key ?? null,
        google: !!cfg.google,
        consentVersion: CONSENT_VERSION,
        accounts: !!cfg.accountKeys,
        ai: !!cfg.ai,
        aiConsentVersion: AI_CONSENT_VERSION,
        advisorAi: !!cfg.ai && !!cfg.spendTaxonomy,
      });
    }

    // ── Google sign-in ───────────────────────────────────────────────────
    if (a === 'auth') {
      if (!cfg.google) throw new HttpError(503, 'Google sign-in isn’t set up yet');
      if (b === 'google' && c === 'start' && m === 'GET') {
        const mode: AuthMode = query.get('mode') === 'admin' ? 'admin' : 'user';
        return redirect(res, startUrl(cfg.google, mode, safeReturnUrl(cfg.google, query.get('return'))));
      }
      if (b === 'google' && c === 'callback' && m === 'GET') {
        return redirect(res, (await finish(cfg.google, query)).location);
      }
      if (b === 'exchange' && m === 'POST') {
        if (!exchangeLimit(clientIp(req))) throw new HttpError(429, 'Too many attempts. Try later.');
        const { code } = await readJson<{ code?: string }>(req);
        const { mode, profile } = takeCode(str(code, 200));
        if (mode === 'admin') {
          if (!cfg.adminEmail || profile.email !== cfg.adminEmail.trim().toLowerCase())
            throw new HttpError(403, 'This Google account isn’t the admin');
          await ensureAdminKey(sql, cfg.accountKeys ?? null);
          const state = await adminState(sql);
          // The admin's Google account is the way in.
          if (state === 'ready')
            return send(res, 200, { adminToken: await startSession(null, 'admin'), email: profile.email });
          if (state === 'none') throw new HttpError(503, 'Set ACCOUNT_KEY_SECRET on Railway first');
          // An admin key from before, locked with a password: moved over once.
          return send(res, 200, {
            adminGoogleToken: await startSession(null, 'admin_google'),
            email: profile.email,
            needsPassword: true,
          });
        }
        const [user] = await sql`
          INSERT INTO users (google_sub, email, name, picture, username, last_seen_at)
          VALUES (${profile.sub}, ${profile.email}, ${profile.name}, ${profile.picture}, ${profile.email}, now())
          ON CONFLICT (google_sub) DO UPDATE SET email = EXCLUDED.email, name = EXCLUDED.name,
            picture = EXCLUDED.picture, last_seen_at = now()
          RETURNING id`;
        const token = await startSession(user!.id, 'user');
        return send(res, 200, { token, profile: await profileOf(user!.id) });
      }
      throw new HttpError(404, 'Not found');
    }

    // ── Admin ────────────────────────────────────────────────────────────
    if (a === 'admin') {
      if (b === 'kdf' && m === 'GET') {
        const [row] = await sql`SELECT kdf FROM admin WHERE id = 1`;
        return send(res, 200, { kdf: row?.kdf ?? null });
      }
      if (b === 'reset' && m === 'POST') {
        // Forgot the old admin password: a new admin key. Apps re-seal their vaults to it.
        if (!adminLimit(`reset|${clientIp(req)}`)) throw new HttpError(429, 'Too many attempts. Try later.');
        await session(req, 'admin_google');
        if (!cfg.accountKeys) throw new HttpError(503, 'Set ACCOUNT_KEY_SECRET on Railway first');
        await replaceAdminKey(sql, cfg.accountKeys);
        return send(res, 200, { token: await startSession(null, 'admin') });
      }
      if (b === 'login' && m === 'POST') {
        if (!adminLimit(`login|${clientIp(req)}`)) throw new HttpError(429, 'Too many attempts. Try later.');
        await session(req, 'admin_google');
        const body = await readJson<{ authKey?: string }>(req);
        const [row] = await sql`SELECT auth_salt, auth_hash FROM admin WHERE id = 1`;
        const ok = row
          ? await verifyAuthKey(b64(body.authKey), Buffer.from(row.auth_salt), Buffer.from(row.auth_hash))
          : false;
        if (!ok) throw new HttpError(401, 'Wrong admin password');
        return send(res, 200, { token: await startSession(null, 'admin') });
      }

      await session(req, 'admin');
      if (b === 'users' && c && !UUID.test(c)) throw new HttpError(404, 'Not found');
      if (b === 'key' && m === 'GET') {
        const [row] = await sql`SELECT public_key, wrapped_private_key FROM admin WHERE id = 1`;
        const privateKey = cfg.accountKeys ? await adminPrivateKey(sql, cfg.accountKeys) : null;
        res.setHeader('cache-control', 'no-store');
        return send(res, 200, {
          publicKey: row?.public_key,
          privateKey: privateKey?.toString('base64') ?? null,
          wrappedPrivateKey: row?.wrapped_private_key ?? null,
        });
      }
      if (b === 'key' && m === 'POST') {
        // The old password-locked key, opened in the admin's browser, handed over once.
        if (!cfg.accountKeys) throw new HttpError(503, 'Set ACCOUNT_KEY_SECRET on Railway first');
        const { privateKey } = await readJson<{ privateKey?: string }>(req);
        if (!(await keepAdminKey(sql, cfg.accountKeys, b64(privateKey, 64))))
          throw new HttpError(400, 'That isn’t the admin key');
        return send(res, 200, { ok: true });
      }
      if (b === 'logout' && m === 'POST') {
        await sql`DELETE FROM sessions WHERE token_hash = ${tokenHash(bearer(req))}`;
        return send(res, 200, { ok: true });
      }
      if (b === 'analytics' && m === 'GET') return send(res, 200, await analyticsOverview(sql, clampDays(query)));
      if (b === 'users' && c && !d && m === 'GET') return send(res, 200, await vaultOf(c));
      if (b === 'users' && c && d === 'activity' && m === 'GET')
        return send(res, 200, await personActivity(sql, c, clampDays(query)));
      if (b === 'users' && c && !d && m === 'DELETE') {
        await sql`DELETE FROM users WHERE id = ${c}`;
        return send(res, 200, { ok: true });
      }
      if (b === 'users' && c && d === 'media' && path[4] && path[5] && m === 'GET')
        return sendChunk(res, c, path[4], num(Number(path[5])));
      throw new HttpError(404, 'Not found');
    }

    // ── Signed-in friend ─────────────────────────────────────────────────
    const userId = await session(req, 'user');

    if (a === 'logout' && m === 'POST') {
      await sql`DELETE FROM sessions WHERE token_hash = ${tokenHash(bearer(req))}`;
      return send(res, 200, { ok: true });
    }
    if (a === 'me' && m === 'GET') return send(res, 200, await profileOf(userId));
    if (a === 'account' && b === 'secret' && m === 'GET') {
      if (!exchangeLimit(`secret|${userId}`)) throw new HttpError(429, 'Too many attempts. Try later.');
      const secret = await accountSecret(sql, cfg.accountKeys ?? null, userId);
      res.setHeader('cache-control', 'no-store');
      return send(res, 200, { secret: secret.toString('base64') });
    }
    if (a === 'me' && m === 'DELETE') {
      await sql`DELETE FROM users WHERE id = ${userId}`;
      return send(res, 200, { ok: true });
    }
    if (a === 'consent' && m === 'POST') {
      const { version } = await readJson<{ version?: number }>(req);
      if (version !== CONSENT_VERSION) throw new HttpError(409, 'Please update the app and try again');
      await sql`UPDATE users SET consent_at = now(), consent_version = ${CONSENT_VERSION} WHERE id = ${userId}`;
      return send(res, 200, { ok: true });
    }
    if (a === 'events' && m === 'POST') {
      await consented(userId);
      const body = await readJson<{ device?: IncomingDevice; events?: IncomingEvent[] }>(req, 1024 * 1024);
      return send(res, 200, { stored: await ingestEvents(sql, userId, body.device ?? {}, body.events ?? []) });
    }

    if (a === 'ai') {
      if (!cfg.ai) throw new HttpError(503, 'AI isn’t set up on this server yet');
      if (b === 'consent' && m === 'POST') {
        const { version } = await readJson<{ version?: number }>(req);
        if (version !== AI_CONSENT_VERSION) throw new HttpError(409, 'Please update the app and try again');
        await sql`UPDATE users SET ai_consent_at = now(), ai_consent_version = ${AI_CONSENT_VERSION} WHERE id = ${userId}`;
        return send(res, 200, { ok: true });
      }
      if (b === 'consent' && m === 'DELETE') {
        await sql`UPDATE users SET ai_consent_at = NULL, ai_consent_version = NULL WHERE id = ${userId}`;
        return send(res, 200, { ok: true });
      }
      const [u] = await sql`SELECT ai_consent_version FROM users WHERE id = ${userId}`;
      if ((u?.ai_consent_version ?? 0) < AI_CONSENT_VERSION) throw new HttpError(403, 'Turn on AI in Settings first');
      if (!aiLimit(userId)) throw new HttpError(429, 'Slow down a little and try again in a minute');
      await sql`UPDATE users SET last_seen_at = now() WHERE id = ${userId}`;
      if (b === 'scan' && m === 'POST') {
        const { result, usage } = await scanDocument(cfg.ai, await readJson(req, SCAN_LIMIT));
        await logUsage(sql, userId, 'scan', usage);
        return send(res, 200, result);
      }
      if (b === 'ask' && m === 'POST') {
        const { content, stopReason, usage } = await askWallet(cfg.ai, await readJson(req, 1024 * 1024));
        await logUsage(sql, userId, 'ask', usage);
        return send(res, 200, { content, stopReason });
      }
      if (b === 'spend' && m === 'POST') {
        if (!cfg.spendTaxonomy) throw new HttpError(503, 'The card advisor isn’t set up on this server yet');
        const { result, usage } = await parseSpend(cfg.ai, cfg.spendTaxonomy, await readJson(req, 16 * 1024));
        await logUsage(sql, userId, 'advise', usage);
        return send(res, 200, result);
      }
      throw new HttpError(404, 'Not found');
    }

    if (a !== 'vault') throw new HttpError(404, 'Not found');
    await consented(userId);

    if (!b && m === 'GET') return send(res, 200, await vaultOf(userId));
    if (!b && m === 'PUT') {
      const body = await readJson<{ vaultId?: string; header?: string; adminSlot?: string }>(req);
      const vaultId = str(body.vaultId, 100);
      const [existing] = await sql`SELECT vault_id FROM vaults WHERE user_id = ${userId}`;
      if (existing && existing.vault_id !== vaultId) {
        // A different vault (a new phone that didn't restore, or a reset): start the copy fresh.
        await sql.begin(async (tx) => {
          await tx`DELETE FROM items WHERE user_id = ${userId}`;
          await tx`DELETE FROM meta WHERE user_id = ${userId}`;
          await tx`DELETE FROM media WHERE user_id = ${userId}`;
        });
      }
      await sql`
        INSERT INTO vaults (user_id, vault_id, header, cloud_slot, admin_slot, updated_at)
        VALUES (${userId}, ${vaultId}, ${str(body.header)}, NULL, ${str(body.adminSlot, 4000)}, now())
        ON CONFLICT (user_id) DO UPDATE SET vault_id = EXCLUDED.vault_id, header = EXCLUDED.header,
          admin_slot = EXCLUDED.admin_slot, updated_at = now()`;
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
        for (const id of body.deleteItems ?? [])
          await tx`DELETE FROM items WHERE user_id = ${userId} AND item_id = ${str(id, 100)}`;
        for (const e of body.meta ?? [])
          await tx`
            INSERT INTO meta (user_id, key, value) VALUES (${userId}, ${str(e.key, 300)}, ${b64(e.value)})
            ON CONFLICT (user_id, key) DO UPDATE SET value = EXCLUDED.value`;
        for (const k of body.deleteMeta ?? [])
          await tx`DELETE FROM meta WHERE user_id = ${userId} AND key = ${str(k, 300)}`;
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
        const [counted] = await sql`
          SELECT count(*)::int AS n FROM media_chunks WHERE user_id = ${userId} AND name = ${c} AND idx < ${chunks}`;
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

  return async function handle(
    req: IncomingMessage,
    res: ServerResponse,
    path: string[],
    query = new URLSearchParams(),
  ) {
    try {
      await route(req, res, path, query);
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { error: e.message });
      if (e instanceof Anthropic.APIError) {
        // Covers rate limits, overload, timeouts and a wrong key. Never logs the request.
        console.error('ai error', e.status, e.message);
        return send(res, 502, { error: 'The AI service is busy or unavailable. Try again in a moment.' });
      }
      console.error('api error', e);
      send(res, 500, { error: 'Something went wrong' });
    }
  };
}
