import { createServer } from 'node:http';
import { resolve } from 'node:path';

import { createApi } from './api.ts';
import { connect, migrate } from './db.ts';
import { SECURITY_HEADERS, createStatic } from './static.ts';

/**
 * My Wallet cloud: one service that serves the web app and the cloud-copy API.
 *
 * Railway variables:
 *   DATABASE_URL       Postgres connection (reference the Postgres service)
 *   INVITE_CODE        what friends type to create an account
 *   ADMIN_SETUP_TOKEN  one-time code for setting the admin password at /admin
 *   PORT               set by Railway
 */
const env = process.env;
const port = Number(env.PORT ?? 8080);
const root = resolve(env.STATIC_DIR ?? 'dist');

const sql = env.DATABASE_URL ? connect(env.DATABASE_URL) : null;
if (sql) await migrate(sql);
else console.warn('DATABASE_URL is not set: serving the app without the cloud copy.');

const api = sql
  ? createApi({ sql, inviteCode: env.INVITE_CODE ?? '', adminSetupToken: env.ADMIN_SETUP_TOKEN ?? '' })
  : null;
const serveStatic = createStatic(root);

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://local');
  if (url.pathname.startsWith('/api/')) {
    if (!api) {
      res.writeHead(503, { 'content-type': 'application/json', ...SECURITY_HEADERS });
      return res.end(JSON.stringify({ error: 'Cloud copy is not configured' }));
    }
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) res.setHeader(k, v);
    return void api(req, res, url.pathname.slice(5).split('/').filter(Boolean).map(decodeURIComponent));
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, SECURITY_HEADERS);
    return res.end();
  }
  serveStatic(req, res, url.pathname);
});

server.requestTimeout = 120_000;
server.listen(port, () => console.log(`My Wallet listening on :${port}`));

const stop = () => server.close(() => void sql?.end().finally(() => process.exit(0)));
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
