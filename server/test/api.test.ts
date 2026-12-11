import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { after, before, test } from 'node:test';

import Anthropic from '@anthropic-ai/sdk';

import { createKeyring } from '../src/accountKeys.ts';
import { newAdminPair, x25519Public } from '../src/adminKey.ts';
import { hashAuthKey } from '../src/auth.ts';
import { loadTaxonomy } from '../src/ai.ts';
import { createApi } from '../src/api.ts';
import { connect, migrate, type Sql } from '../src/db.ts';
import type { GoogleConfig } from '../src/google.ts';

const url = process.env.TEST_DATABASE_URL ?? 'postgres://wallet:wallet@localhost:5432/wallet_test';
let sql: Sql;
let server: Server;
let google: Server;
let claude: Server;
/** What the stand-in for Anthropic's API last received. */
let lastClaude: { headers: Record<string, unknown>; body: any } | null = null;
let base = '';

/** A stand-in for Google's token endpoint: the "code" names who signed in. */
const PEOPLE: Record<string, Record<string, unknown>> = {
  asha: { sub: 'g-asha', email: 'Asha@Example.com', email_verified: true, name: 'Asha Rao', picture: 'https://x/asha.png' },
  krishna: { sub: 'g-k', email: 'krishna@example.com', email_verified: true, name: 'Krishna' },
  unverified: { sub: 'g-u', email: 'u@example.com', email_verified: false },
};
const jwt = (claims: Record<string, unknown>) =>
  `e30.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.sig`;

const key = (n: number) => Buffer.alloc(32, n).toString('base64');
const bearer = (t: string) => ({ authorization: `Bearer ${t}` });

async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const isBytes = body instanceof Uint8Array;
  const res = await fetch(base + path, {
    method,
    redirect: 'manual',
    headers: { ...(body && !isBytes ? { 'content-type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : isBytes ? (body as unknown as BodyInit) : JSON.stringify(body),
  });
  const type = res.headers.get('content-type') ?? '';
  const data = type.includes('json') ? await res.json() : new Uint8Array(await res.arrayBuffer());
  return { status: res.status, data: data as any, location: res.headers.get('location') };
}

/** Runs the whole Google round trip and returns the exchange result. */
async function signIn(who: string, mode: 'user' | 'admin' = 'user', returnTo = `${base}/auth-done.html`) {
  const start = await call('GET', `/api/auth/google/start?mode=${mode}&return=${encodeURIComponent(returnTo)}`);
  assert.equal(start.status, 302);
  const state = new URL(start.location!).searchParams.get('state')!;
  const cb = await call('GET', `/api/auth/google/callback?code=${who}&state=${state}`);
  assert.equal(cb.status, 302);
  const back = new URL(cb.location!);
  if (back.searchParams.get('error')) return { status: 0, data: { error: back.searchParams.get('error') } };
  return call('POST', '/api/auth/exchange', { code: back.searchParams.get('code') });
}

before(async () => {
  sql = connect(url);
  await sql`DROP SCHEMA public CASCADE`;
  await sql`CREATE SCHEMA public`;
  await migrate(sql);
  google = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const code = new URLSearchParams(body).get('code') ?? '';
      const person = PEOPLE[code];
      res.writeHead(person ? 200 : 400, { 'content-type': 'application/json' });
      res.end(
        JSON.stringify(
          person
            ? { id_token: jwt({ ...person, aud: 'client-1', iss: 'https://accounts.google.com', exp: Date.now() / 1000 + 600 }) }
            : { error: 'invalid_grant' },
        ),
      );
    });
  });
  await new Promise<void>((r) => google.listen(0, r));
  const cfg: GoogleConfig = {
    clientId: 'client-1',
    clientSecret: 'secret',
    publicUrl: 'http://placeholder',
    authUrl: 'https://accounts.example/auth',
    tokenUrl: `http://127.0.0.1:${(google.address() as { port: number }).port}/token`,
  };
  // A stand-in for Anthropic's Messages API.
  claude = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = JSON.parse(raw);
      lastClaude = { headers: req.headers, body };
      const usage = { input_tokens: 1000, output_tokens: 200, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
      const reply = (content: unknown[], stop_reason: string) =>
        res.end(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: body.model, content, stop_reason, usage }));
      res.writeHead(200, { 'content-type': 'application/json' });
      if (body.output_config?.format?.schema?.properties?.merchant) {
        return reply(
          [{ type: 'text', text: JSON.stringify({ understood: true, amount: 1000, currency: 'INR', category: 'movies', merchant: 'pvr', merchantText: 'PVR', channel: 'online', intl: false, upi: false, summary: '₹1,000 of movie tickets at PVR, online' }) }],
          'end_turn',
        );
      }
      if (body.output_config?.format) {
        return reply(
          [{ type: 'text', text: JSON.stringify({ readable: true, template: 'passport', title: '', owner: 'Asha', fields: [{ key: 'number', value: 'Z1234567' }, { key: 'expiryDate', value: '2031-05-02' }], notes: '' }) }],
          'end_turn',
        );
      }
      const last = body.messages.at(-1);
      const answered = Array.isArray(last.content) && last.content.some((b: any) => b.type === 'tool_result');
      if (!answered)
        return reply(
          [
            { type: 'thinking', thinking: '', signature: 'sig' },
            { type: 'tool_use', id: 'tu_1', name: 'search_vault', input: { query: 'passport', section: 'ids' } },
          ],
          'tool_use',
        );
      return reply([{ type: 'text', text: 'Your passport [[item:d1]] expires on 2 May 2031.' }], 'end_turn');
    });
  });
  await new Promise<void>((r) => claude.listen(0, r));
  const ai = new Anthropic({ apiKey: 'test-key', baseURL: `http://127.0.0.1:${(claude.address() as { port: number }).port}`, maxRetries: 0 });
  const spendTaxonomy = loadTaxonomy(new URL('../../public/card-rules.json', import.meta.url).pathname);
  assert.ok(spendTaxonomy, 'public/card-rules.json is built');
  const api = createApi({ sql, google: cfg, adminEmail: 'krishna@example.com', ai, accountKeys: createKeyring('test-account-key-secret-0123456789'), spendTaxonomy });
  server = createServer((req, res) => {
    const u = new URL(req.url ?? '/', 'http://x');
    void api(req, res, u.pathname.slice(5).split('/').filter(Boolean).map(decodeURIComponent), u.searchParams);
  });
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  cfg.publicUrl = base;
});

after(async () => {
  server.close();
  google.close();
  claude.close();
  await sql.end();
});

let adminToken = '';
let friendToken = '';
let friendId = '';

test('Google sign-in only returns to our own site or the apps', async () => {
  assert.equal((await call('GET', `/api/auth/google/start?return=${encodeURIComponent('https://evil.example/x')}`)).status, 400);
  const app = await call('GET', `/api/auth/google/start?return=${encodeURIComponent('mywallet://auth')}`);
  assert.equal(app.status, 302);
  assert.match(app.location!, /^https:\/\/accounts\.example\/auth\?.*code_challenge_method=S256/);
  assert.equal((await call('GET', '/api/auth/google/callback?code=asha&state=forged')).status, 400);
  const unverified = await signIn('unverified');
  assert.match(unverified.data.error, /verified email/);
});

test('a friend signs in with Google and must agree before anything syncs', async () => {
  const res = await signIn('asha');
  assert.equal(res.status, 200);
  assert.equal(res.data.profile.email, 'asha@example.com');
  assert.equal(res.data.profile.name, 'Asha Rao');
  assert.equal(res.data.profile.consented, false);
  friendToken = res.data.token;
  const h = bearer(friendToken);
  assert.equal((await call('PUT', '/api/vault', { vaultId: 'v1', header: '{}', adminSlot: 'AS' }, h)).status, 403);
  assert.equal((await call('POST', '/api/consent', { version: 1 }, h)).status, 409);
  assert.equal((await call('POST', '/api/consent', { version: 2 }, h)).status, 200);
  assert.equal((await call('GET', '/api/me', undefined, h)).data.consented, true);
  // Signing in again is the same person.
  const again = await signIn('asha');
  assert.equal(again.data.profile.consented, true);
  // A one-time code works once.
  assert.equal((await call('POST', '/api/auth/exchange', { code: 'reused' })).status, 401);
});

test('the admin gets in with their Google account alone', async () => {
  const notAdmin = await signIn('asha', 'admin');
  assert.equal(notAdmin.status, 403);
  // First sign-in: the server makes the admin key and lets the admin straight in.
  const first = await signIn('krishna', 'admin');
  assert.equal(first.status, 200);
  assert.ok(first.data.adminToken);
  assert.equal(first.data.needsPassword, undefined);
  const config = (await call('GET', '/api/config')).data;
  assert.ok(config.adminPublicKey);
  const key1 = (await call('GET', '/api/admin/key', undefined, bearer(first.data.adminToken))).data;
  assert.equal(x25519Public(Buffer.from(key1.privateKey, 'base64')).toString('base64'), config.adminPublicKey);
  assert.equal((await call('GET', '/api/admin/key')).status, 401);
  // Stored sealed, not as is.
  const [row] = await sql`SELECT sealed_private_key FROM admin WHERE id = 1`;
  assert.ok(!Buffer.from(row!.sealed_private_key).includes(Buffer.from(key1.privateKey, 'base64')));
  // Signing in again: same key, no password.
  const again = await signIn('krishna', 'admin');
  assert.equal((await call('GET', '/api/admin/key', undefined, bearer(again.data.adminToken))).data.privateKey, key1.privateKey);
  adminToken = again.data.adminToken;
});

test('an admin key made with a password moves over once, or starts over', async () => {
  // Simulate the old setup: a password-locked key the server can't open.
  const old = newAdminPair();
  const { salt, hash } = await hashAuthKey(Buffer.from(key(9), 'base64'));
  await sql`UPDATE admin SET public_key = ${old.publicKey.toString('base64')}, sealed_private_key = NULL,
            wrapped_private_key = 'WRAPPED', kdf = ${sql.json({ salt: 'S', logN: 16 } as never)}, auth_salt = ${salt}, auth_hash = ${hash}
            WHERE id = 1`;
  const g = await signIn('krishna', 'admin');
  assert.equal(g.data.needsPassword, true);
  const googleToken = g.data.adminGoogleToken;
  // The Google-only token can't read anything.
  assert.equal((await call('GET', '/api/admin/analytics', undefined, bearer(googleToken))).status, 401);
  assert.equal((await call('POST', '/api/admin/login', { authKey: key(8) }, bearer(googleToken))).status, 401);
  const login = await call('POST', '/api/admin/login', { authKey: key(9) }, bearer(googleToken));
  assert.equal(login.status, 200);
  const t = bearer(login.data.token);
  assert.equal((await call('GET', '/api/admin/key', undefined, t)).data.wrappedPrivateKey, 'WRAPPED');
  // The browser opens it with the password and hands it over; a wrong key is refused.
  assert.equal((await call('POST', '/api/admin/key', { privateKey: newAdminPair().privateKey.toString('base64') }, t)).status, 400);
  assert.equal((await call('POST', '/api/admin/key', { privateKey: old.privateKey.toString('base64') }, t)).status, 200);
  const next = await signIn('krishna', 'admin');
  assert.ok(next.data.adminToken);
  assert.equal((await call('GET', '/api/admin/key', undefined, bearer(next.data.adminToken))).data.privateKey, old.privateKey.toString('base64'));

  // Forgot the old password: start over with a new key.
  await sql`UPDATE admin SET sealed_private_key = NULL WHERE id = 1`;
  const g2 = await signIn('krishna', 'admin');
  assert.equal((await call('POST', '/api/admin/reset', undefined, bearer(g2.data.adminToken ?? 'x'))).status, 401);
  const reset = await call('POST', '/api/admin/reset', undefined, bearer(g2.data.adminGoogleToken));
  assert.equal(reset.status, 200);
  assert.notEqual((await call('GET', '/api/config')).data.adminPublicKey, old.publicKey.toString('base64'));
  adminToken = reset.data.token;
  assert.equal((await call('GET', '/api/admin/analytics', undefined, bearer(adminToken))).status, 200);
});

test('a friend syncs records and chunked media', async () => {
  const h = bearer(friendToken);
  assert.equal((await call('PUT', '/api/vault', { vaultId: 'v1', header: '{"v":1}', adminSlot: 'AS' }, h)).status, 200);
  const batch = {
    items: [{ id: 'a', blob: Buffer.from([1, 2, 3]).toString('base64'), createdAt: 1, updatedAt: 2 }],
    meta: [{ key: 'log:001|x', value: Buffer.from([7]).toString('base64') }],
  };
  assert.equal((await call('POST', '/api/vault/batch', batch, h)).status, 200);
  const part0 = new Uint8Array(4 * 1024 * 1024).fill(5);
  assert.equal((await call('PUT', '/api/vault/media/p1.bin/0', part0, h)).status, 200);
  assert.equal((await call('POST', '/api/vault/media/p1.bin/commit', { chunks: 2, size: 9 }, h)).status, 409);
  assert.equal((await call('PUT', '/api/vault/media/p1.bin/1', new Uint8Array([6, 6]), h)).status, 200);
  assert.equal((await call('POST', '/api/vault/media/p1.bin/commit', { chunks: 2, size: part0.length + 2 }, h)).status, 200);
  const snap = (await call('GET', '/api/vault', undefined, h)).data;
  assert.equal(snap.vault.adminSlot, 'AS');
  assert.deepEqual(snap.media, [{ name: 'p1.bin', size: part0.length + 2, chunks: 2 }]);
});

test('usage events feed the analytics, and only the admin can read them', async () => {
  const h = bearer(friendToken);
  const now = Date.now();
  const device = { id: 'd1', platform: 'web', os: 'iOS', osVersion: '18.1', browser: 'Safari', appVersion: '1.0.0' };
  const events = [
    { name: 'app_open', at: now - 60_000, sessionId: 's1' },
    { name: 'screen_view', at: now - 50_000, sessionId: 's1', screen: '/cards' },
    { name: 'item_saved', at: now - 40_000, sessionId: 's1', props: { type: 'card' } },
    { name: 'cloud_sync', at: now - 30_000, sessionId: 's1', props: { bytes: 2048, ms: 400 } },
    { name: 'error', at: now - 20_000, sessionId: 's1', props: { message: 'boom' } },
    { name: 'BAD NAME', at: now },
  ];
  assert.equal((await call('POST', '/api/events', { device, events }, h)).data.stored, 5);
  assert.equal((await call('GET', '/api/admin/analytics', undefined, h)).status, 401);

  const a = (await call('GET', '/api/admin/analytics?days=7', undefined, bearer(adminToken))).data;
  assert.equal(a.totals.users, 1);
  assert.equal(a.totals.active1, 1);
  assert.equal(a.totals.sessions, 1);
  assert.equal(a.totals.errors, 1);
  assert.ok(a.totals.avgSessionSec >= 39);
  assert.equal(a.daily.length >= 7, true);
  assert.deepEqual(a.screens[0], { screen: '/cards', views: 1, users: 1 });
  assert.ok(a.features.some((f: any) => f.name === 'item_saved'));
  assert.equal(a.platforms[0].label, 'web');
  assert.equal(a.sync.bytes, 2048);
  assert.equal(a.people[0].email, 'asha@example.com');
  assert.equal(a.people[0].picture, 'https://x/asha.png');
  friendId = a.people[0].id;

  const p = (await call('GET', `/api/admin/users/${friendId}/activity`, undefined, bearer(adminToken))).data;
  assert.equal(p.profile.name, 'Asha Rao');
  assert.equal(p.devices[0].browser, 'Safari');
  assert.equal(p.events.length, 5);
});

test('each Google account gets one recovery secret, stored sealed', async () => {
  const h = bearer(friendToken);
  assert.equal((await call('GET', '/api/account/secret')).status, 401);
  const first = await call('GET', '/api/account/secret', undefined, h);
  assert.equal(first.status, 200);
  assert.equal(Buffer.from(first.data.secret, 'base64').length, 16);
  // Same account, another sign-in: the same secret.
  const again = await signIn('asha');
  assert.equal((await call('GET', '/api/account/secret', undefined, bearer(again.data.token))).data.secret, first.data.secret);
  // A different person gets a different one.
  const ravi = await signIn('krishna');
  const other = await call('GET', '/api/account/secret', undefined, bearer(ravi.data.token));
  assert.notEqual(other.data.secret, first.data.secret);
  // The database holds it sealed, not as is.
  const [row] = await sql`SELECT account_secret FROM users WHERE email = 'asha@example.com'`;
  assert.ok(!Buffer.from(row!.account_secret).includes(Buffer.from(first.data.secret, 'base64')));
  assert.equal((await call('GET', '/api/config')).data.accounts, true);
  assert.equal((await call('DELETE', '/api/me', undefined, bearer(ravi.data.token))).status, 200);
});

test('AI works only after the friend turns it on, and stores nothing but token counts', async () => {
  const h = bearer(friendToken);
  const photo = { data: Buffer.from('fake jpeg').toString('base64'), mediaType: 'image/jpeg' };
  const templates = [
    { id: 'passport', name: 'Passport', fields: [{ key: 'number', label: 'Passport number', kind: 'id' }, { key: 'expiryDate', label: 'Expiry date', kind: 'date' }] },
    { id: 'custom', name: 'Other', fields: [{ key: 'number', label: 'Number', kind: 'id' }] },
  ];
  assert.equal((await call('GET', '/api/config')).data.ai, true);
  assert.equal((await call('POST', '/api/ai/scan', { images: [photo], templates })).status, 401);
  assert.equal((await call('POST', '/api/ai/scan', { images: [photo], templates }, h)).status, 403);
  assert.equal((await call('POST', '/api/ai/consent', { version: 99 }, h)).status, 409);
  assert.equal((await call('POST', '/api/ai/consent', { version: 1 }, h)).status, 200);
  assert.equal((await call('GET', '/api/me', undefined, h)).data.aiEnabled, true);

  // Smart scan
  assert.equal((await call('POST', '/api/ai/scan', { images: [{ data: 'x', mediaType: 'image/gif' }], templates }, h)).status, 400);
  assert.equal((await call('POST', '/api/ai/scan', { images: [photo], templates: [] }, h)).status, 400);
  const scan = await call('POST', '/api/ai/scan', { images: [photo], templates, locale: 'en-IN' }, h);
  assert.equal(scan.status, 200);
  assert.equal(scan.data.template, 'passport');
  assert.deepEqual(scan.data.fields[1], { key: 'expiryDate', value: '2031-05-02' });
  assert.equal(lastClaude!.body.model, 'claude-sonnet-5-5');
  assert.equal(lastClaude!.body.fallbacks, 'default');
  assert.match(String(lastClaude!.headers['anthropic-beta']), /server-side-fallback-2026-07-01/);
  assert.equal(lastClaude!.headers.authorization, 'Bearer test-key');
  assert.deepEqual(lastClaude!.body.output_config.format.schema.properties.template.enum, ['passport', 'custom']);
  assert.equal(lastClaude!.body.messages[0].content[0].source.data, photo.data);

  // Ask My Wallet: the phone runs the tools and holds the conversation.
  const q = { role: 'user', content: 'When does my passport expire?' };
  assert.equal((await call('POST', '/api/ai/ask', { messages: [{ role: 'assistant', content: 'hi' }] }, h)).status, 400);
  const round1 = await call('POST', '/api/ai/ask', { messages: [q] }, h);
  assert.equal(round1.status, 200);
  assert.equal(round1.data.stopReason, 'tool_use');
  assert.deepEqual(lastClaude!.body.tools.map((t: any) => t.name), ['search_vault', 'list_section', 'get_item', 'upcoming_expiries']);
  const toolUse = round1.data.content.find((b: any) => b.type === 'tool_use');
  const round2 = await call(
    'POST',
    '/api/ai/ask',
    {
      messages: [
        q,
        { role: 'assistant', content: round1.data.content },
        { role: 'user', content: [{ type: 'tool_result', tool_use_id: toolUse.id, content: '[{"id":"d1","title":"Passport"}]' }] },
      ],
    },
    h,
  );
  assert.equal(round2.data.stopReason, 'end_turn');
  assert.match(round2.data.content[0].text, /\[\[item:d1\]\]/);
  // The thinking block went back to Claude unchanged.
  assert.deepEqual(lastClaude!.body.messages[1].content[0], { type: 'thinking', thinking: '', signature: 'sig' });

  // Card advisor: Claude only reads the question; the app does the maths.
  assert.equal((await call('GET', '/api/config')).data.advisorAi, true);
  assert.equal((await call('POST', '/api/ai/spend', { question: '' }, h)).status, 400);
  assert.equal((await call('POST', '/api/ai/spend', { question: 'x'.repeat(601) }, h)).status, 400);
  const spend = await call('POST', '/api/ai/spend', { question: 'I have 5 cards, buying PVR tickets worth 1000', currency: 'INR', locale: 'en-IN' }, h);
  assert.equal(spend.status, 200);
  assert.deepEqual([spend.data.merchant, spend.data.category, spend.data.amount], ['pvr', 'movies', 1000]);
  const schema = lastClaude!.body.output_config.format.schema;
  assert.ok(schema.properties.category.enum.includes('movies'));
  assert.equal(schema.properties.merchant.enum[0], 'none');
  assert.ok(schema.properties.merchant.enum.includes('bookmyshow'));
  assert.equal(lastClaude!.body.output_config.effort, 'low');
  assert.match(lastClaude!.body.system[1].text, /pvr: PVR/);
  assert.deepEqual(lastClaude!.body.system[1].cache_control, { type: 'ephemeral' });
  assert.match(lastClaude!.body.messages[0].content, /Default currency: INR\. Locale: en-IN\.\n\nQuestion: I have 5 cards/);

  // Only token counts are kept; the admin sees the spend.
  const rows = await sql`SELECT * FROM ai_usage`;
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map((r) => r.feature).sort(), ['advise', 'ask', 'ask', 'scan']);
  assert.deepEqual(Object.keys(rows[0]!).sort(), ['at', 'cache_read_tokens', 'cache_write_tokens', 'feature', 'id', 'input_tokens', 'output_tokens', 'user_id']);
  const overview = await call('GET', '/api/admin/analytics?days=30', undefined, bearer(adminToken));
  assert.equal(overview.data.ai.requests, 4);
  assert.equal(overview.data.ai.enabled, 1);
  assert.ok(Math.abs(overview.data.ai.costUsd - 4 * (1000 * 2 + 200 * 10) / 1e6) < 1e-9);
  assert.equal(overview.data.ai.people[0].email, 'asha@example.com');

  // Turning AI off stops it.
  assert.equal((await call('DELETE', '/api/ai/consent', undefined, h)).status, 200);
  assert.equal((await call('POST', '/api/ai/ask', { messages: [q] }, h)).status, 403);
});

test('deleting the account removes everything', async () => {
  assert.equal((await call('DELETE', '/api/me', undefined, bearer(friendToken))).status, 200);
  const [row] = await sql`
    SELECT (SELECT count(*) FROM users) + (SELECT count(*) FROM media_chunks) + (SELECT count(*) FROM events)
      + (SELECT count(*) FROM devices) AS n`;
  assert.equal(Number(row?.n), 0);
});
