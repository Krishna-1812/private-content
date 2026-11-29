import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { after, before, test } from 'node:test';

import { createApi } from '../src/api.ts';
import { connect, migrate, type Sql } from '../src/db.ts';

const url = process.env.TEST_DATABASE_URL ?? 'postgres://wallet:wallet@localhost:5432/wallet';
let sql: Sql;
let server: Server;
let base = '';

const key = (n: number) => Buffer.alloc(32, n).toString('base64');

async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const isBytes = body instanceof Uint8Array;
  const res = await fetch(base + path, {
    method,
    headers: { ...(body && !isBytes ? { 'content-type': 'application/json' } : {}), ...headers },
    body: body === undefined ? undefined : isBytes ? (body as unknown as BodyInit) : JSON.stringify(body),
  });
  const type = res.headers.get('content-type') ?? '';
  const data = type.includes('json') ? await res.json() : new Uint8Array(await res.arrayBuffer());
  return { status: res.status, data: data as any };
}
const bearer = (t: string) => ({ authorization: `Bearer ${t}` });

before(async () => {
  sql = connect(url);
  await sql`DROP SCHEMA public CASCADE`;
  await sql`CREATE SCHEMA public`;
  await migrate(sql);
  const api = createApi({ sql, inviteCode: 'friends-2026', adminSetupToken: 'setup-secret' });
  server = createServer((req, res) => {
    const u = new URL(req.url ?? '/', 'http://x');
    void api(req, res, u.pathname.slice(5).split('/').filter(Boolean).map(decodeURIComponent));
  });
  await new Promise<void>((r) => server.listen(0, r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});

after(async () => {
  server.close();
  await sql.end();
});

let adminToken = '';
let friendToken = '';
let friendId = '';

test('sign-up is closed until the admin key exists, and setup needs the setup code', async () => {
  assert.equal((await call('GET', '/api/config')).data.adminPublicKey, null);
  const early = await call('POST', '/api/signup', { username: 'asha', authKey: key(1), inviteCode: 'friends-2026', consent: true });
  assert.equal(early.status, 503);

  const setup = { publicKey: 'PUB', wrappedPrivateKey: 'WRAPPED', kdf: { salt: 'S', logN: 15 }, authKey: key(9) };
  assert.equal((await call('POST', '/api/admin/setup', setup, { 'x-setup-token': 'nope' })).status, 403);
  const ok = await call('POST', '/api/admin/setup', setup, { 'x-setup-token': 'setup-secret' });
  assert.equal(ok.status, 200);
  assert.equal((await call('POST', '/api/admin/setup', setup, { 'x-setup-token': 'setup-secret' })).status, 409);
  assert.equal((await call('GET', '/api/config')).data.adminPublicKey, 'PUB');
  assert.deepEqual((await call('GET', '/api/admin/kdf')).data.kdf, { salt: 'S', logN: 15 });

  assert.equal((await call('POST', '/api/admin/login', { authKey: key(8) })).status, 401);
  const login = await call('POST', '/api/admin/login', { authKey: key(9) });
  assert.equal(login.status, 200);
  adminToken = login.data.token;
  assert.equal((await call('GET', '/api/admin/key', undefined, bearer(adminToken))).data.wrappedPrivateKey, 'WRAPPED');
});

test('friends need the invite code and must consent', async () => {
  const base = { username: 'Asha', authKey: key(1), consent: true };
  assert.equal((await call('POST', '/api/signup', { ...base, inviteCode: 'wrong' })).status, 403);
  assert.equal((await call('POST', '/api/signup', { ...base, inviteCode: 'friends-2026', consent: false })).status, 400);
  const res = await call('POST', '/api/signup', { ...base, inviteCode: 'friends-2026' });
  assert.equal(res.status, 200);
  assert.equal((await call('POST', '/api/signup', { ...base, inviteCode: 'friends-2026' })).status, 409);
  assert.equal((await call('POST', '/api/login', { username: 'asha', authKey: key(2) })).status, 401);
  const login = await call('POST', '/api/login', { username: 'ASHA', authKey: key(1) });
  assert.equal(login.status, 200);
  friendToken = login.data.token;
});

test('a friend syncs records, meta and chunked media, and reads them back', async () => {
  const h = bearer(friendToken);
  assert.equal(
    (await call('PUT', '/api/vault', { vaultId: 'v1', header: '{"v":1}', cloudSlot: 'CS', adminSlot: 'AS' }, h)).status,
    200,
  );
  const batch = {
    items: [
      { id: 'a', blob: Buffer.from([1, 2, 3]).toString('base64'), createdAt: 1, updatedAt: 2 },
      { id: 'b', blob: Buffer.from([4]).toString('base64'), createdAt: 3, updatedAt: 3 },
    ],
    meta: [{ key: 'log:001|x', value: Buffer.from([7]).toString('base64') }],
  };
  assert.equal((await call('POST', '/api/vault/batch', batch, h)).status, 200);
  assert.equal((await call('POST', '/api/vault/batch', { deleteItems: ['b'] }, h)).status, 200);

  const part0 = new Uint8Array(4 * 1024 * 1024).fill(5);
  const part1 = new Uint8Array([6, 6]);
  assert.equal((await call('PUT', '/api/vault/media/p1.bin/0', part0, h)).status, 200);
  assert.equal((await call('POST', '/api/vault/media/p1.bin/commit', { chunks: 2, size: part0.length + 2 }, h)).status, 409);
  assert.equal((await call('PUT', '/api/vault/media/p1.bin/1', part1, h)).status, 200);
  assert.equal((await call('POST', '/api/vault/media/p1.bin/commit', { chunks: 2, size: part0.length + 2 }, h)).status, 200);
  assert.equal((await call('PUT', '/api/vault/media/..%2Fetc/0', part1, h)).status, 400);

  const snap = (await call('GET', '/api/vault', undefined, h)).data;
  assert.equal(snap.vault.cloudSlot, 'CS');
  assert.deepEqual(snap.items.map((i: any) => i.id), ['a']);
  assert.deepEqual(snap.meta.map((m: any) => m.key), ['log:001|x']);
  assert.deepEqual(snap.media, [{ name: 'p1.bin', size: part0.length + 2, chunks: 2 }]);
  const chunk = await call('GET', '/api/vault/media/p1.bin/1', undefined, h);
  assert.deepEqual([...chunk.data], [6, 6]);

  const me = (await call('GET', '/api/me', undefined, h)).data;
  assert.equal(me.username, 'asha');
  assert.equal(me.items, 1);
  assert.equal(me.files, 1);
});

test('only the admin sees every friend; friends can’t use admin endpoints', async () => {
  assert.equal((await call('GET', '/api/admin/users', undefined, bearer(friendToken))).status, 401);
  assert.equal((await call('GET', '/api/admin/users')).status, 401);
  const users = (await call('GET', '/api/admin/users', undefined, bearer(adminToken))).data;
  assert.equal(users.length, 1);
  friendId = users[0].id;
  assert.equal(users[0].username, 'asha');
  const vault = (await call('GET', `/api/admin/users/${friendId}`, undefined, bearer(adminToken))).data;
  assert.equal(vault.vault.adminSlot, 'AS');
  const chunk = await call('GET', `/api/admin/users/${friendId}/media/p1.bin/1`, undefined, bearer(adminToken));
  assert.deepEqual([...chunk.data], [6, 6]);
  assert.equal((await call('GET', '/api/admin/users/not-a-uuid', undefined, bearer(adminToken))).status, 404);
});

test('a new vault id starts the copy fresh, and deleting the account removes everything', async () => {
  const h = bearer(friendToken);
  await call('PUT', '/api/vault', { vaultId: 'v2', header: '{"v":1}', cloudSlot: 'CS2', adminSlot: 'AS2' }, h);
  const snap = (await call('GET', '/api/vault', undefined, h)).data;
  assert.equal(snap.items.length, 0);
  assert.equal(snap.media.length, 0);

  assert.equal((await call('DELETE', '/api/me', undefined, h)).status, 200);
  assert.equal((await call('GET', '/api/vault', undefined, h)).status, 401);
  const [row] = await sql`SELECT (SELECT count(*) FROM users) + (SELECT count(*) FROM media_chunks) AS n`;
  assert.equal(Number(row?.n), 0);
});
