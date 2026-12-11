import { createServer } from 'node:http';
import { resolve } from 'node:path';

import { createKeyring } from './accountKeys.ts';
import { ensureAdminKey } from './adminKey.ts';
import { createAiClient, loadTaxonomy } from './ai.ts';
import { createApi } from './api.ts';
import { connect, migrate } from './db.ts';
import { SECURITY_HEADERS, createStatic } from './static.ts';

/**
 * My Wallet cloud: one service that serves the web app and the cloud-copy API.
 *
 * Railway variables:
 *   DATABASE_URL          Postgres connection (reference the Postgres service)
 *   PUBLIC_URL            this site's address, e.g. https://my-wallet.up.railway.app
 *   GOOGLE_CLIENT_ID      Google OAuth client (type: Web application)
 *   GOOGLE_CLIENT_SECRET
 *   ADMIN_EMAIL           the one Google account that may open /admin
 *   ACCOUNT_KEY_SECRET    long random secret that seals each account's recovery key (keep it forever)
 *   ANTHROPIC_API_KEY     turns on AI (Smart scan, Ask My Wallet, the card advisor); never sent to apps
 *   PORT                  set by Railway
 */
const env = process.env;
const port = Number(env.PORT ?? 8080);
const root = resolve(env.STATIC_DIR ?? 'dist');

const sql = env.DATABASE_URL ? connect(env.DATABASE_URL) : null;
if (sql) await migrate(sql);
else console.warn('DATABASE_URL is not set: serving the app without the cloud copy.');

const google =
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.PUBLIC_URL
    ? {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        publicUrl: env.PUBLIC_URL,
        authUrl: env.GOOGLE_AUTH_URL,
        tokenUrl: env.GOOGLE_TOKEN_URL,
      }
    : null;
if (!google) console.warn('Google sign-in is off: set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and PUBLIC_URL.');

const ai = createAiClient(env.ANTHROPIC_API_KEY);
if (!ai) console.warn('AI is off: set ANTHROPIC_API_KEY to turn on Smart scan and Ask My Wallet.');

// The card advisor's vocabulary comes from the rules file the web app ships with.
const spendTaxonomy = loadTaxonomy(resolve(root, 'card-rules.json'));
if (ai && !spendTaxonomy) console.warn('Card advisor AI is off: card-rules.json is missing from the web build.');

const accountKeys = createKeyring(env.ACCOUNT_KEY_SECRET);
if (!accountKeys) console.warn('Sign-up is off: set ACCOUNT_KEY_SECRET (40+ random characters, never change it).');
// The admin key exists from the start, so friends' vaults can be sealed to it.
if (sql) await ensureAdminKey(sql, accountKeys);

const api = sql
  ? createApi({
      sql,
      google,
      adminEmail: env.ADMIN_EMAIL ?? '',
      ai,
      accountKeys,
      spendTaxonomy,
    })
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
    return void api(req, res, url.pathname.slice(5).split('/').filter(Boolean).map(decodeURIComponent), url.searchParams);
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
