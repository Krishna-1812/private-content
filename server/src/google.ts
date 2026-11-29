import { createHash, randomBytes } from 'node:crypto';

import { HttpError } from './http.ts';

/**
 * "Sign in with Google" for the website, the Android app and Expo Go, through
 * one Google OAuth client of type *Web application*:
 *
 *   app ──▶ /api/auth/google/start ──▶ Google ──▶ /api/auth/google/callback
 *        ◀── return URL ?code=<one-time code> ◀──┘
 *   app ──▶ POST /api/auth/exchange {code} ──▶ session token
 *
 * The authorization code is exchanged server-side (with PKCE), and the ID
 * token comes straight from Google over TLS, so its claims can be trusted
 * after checking audience, issuer, expiry and that the email is verified.
 * Google only proves who someone is; it never sees or unlocks a vault.
 */
export interface GoogleConfig {
  clientId: string;
  clientSecret: string;
  /** e.g. https://my-wallet.up.railway.app — the callback lives under it. */
  publicUrl: string;
  authUrl?: string;
  tokenUrl?: string;
}

export interface GoogleProfile {
  sub: string;
  email: string;
  name: string | null;
  picture: string | null;
}

export type AuthMode = 'user' | 'admin';

interface Pending {
  mode: AuthMode;
  returnTo: string;
  verifier: string;
  expires: number;
}

const STATE_TTL = 10 * 60 * 1000;
const CODE_TTL = 2 * 60 * 1000;
const states = new Map<string, Pending>();
const codes = new Map<string, { mode: AuthMode; profile: GoogleProfile; expires: number }>();

const b64url = (b: Buffer) => b.toString('base64url');

function sweep() {
  const now = Date.now();
  for (const [k, v] of states) if (v.expires < now) states.delete(k);
  for (const [k, v] of codes) if (v.expires < now) codes.delete(k);
}

export const callbackUrl = (cfg: GoogleConfig) => `${cfg.publicUrl.replace(/\/+$/, '')}/api/auth/google/callback`;

/** Only send codes back to our own site or to the My Wallet / Expo Go apps. */
export function safeReturnUrl(cfg: GoogleConfig, raw: string | null): string {
  if (!raw) throw new HttpError(400, 'Missing return URL');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new HttpError(400, 'Bad return URL');
  }
  const site = new URL(cfg.publicUrl);
  const ok =
    (url.protocol === site.protocol && url.host === site.host) ||
    url.protocol === 'mywallet:' ||
    url.protocol === 'exp:' ||
    url.protocol === 'exps:';
  if (!ok) throw new HttpError(400, 'Return URL not allowed');
  return url.toString();
}

export function startUrl(cfg: GoogleConfig, mode: AuthMode, returnTo: string): string {
  sweep();
  const state = b64url(randomBytes(24));
  const verifier = b64url(randomBytes(48));
  states.set(state, { mode, returnTo, verifier, expires: Date.now() + STATE_TTL });
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: callbackUrl(cfg),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: b64url(createHash('sha256').update(verifier).digest()),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  });
  return `${cfg.authUrl ?? 'https://accounts.google.com/o/oauth2/v2/auth'}?${params}`;
}

function decodeIdToken(cfg: GoogleConfig, idToken: string): GoogleProfile {
  const payload = idToken.split('.')[1];
  if (!payload) throw new HttpError(502, 'Google sign-in failed');
  const c = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
  const issOk = c.iss === 'accounts.google.com' || c.iss === 'https://accounts.google.com';
  if (c.aud !== cfg.clientId || !issOk || typeof c.exp !== 'number' || c.exp * 1000 < Date.now())
    throw new HttpError(401, 'Google sign-in could not be verified');
  if (c.email_verified !== true || typeof c.email !== 'string' || typeof c.sub !== 'string')
    throw new HttpError(401, 'Use a Google account with a verified email');
  return {
    sub: c.sub,
    email: c.email.toLowerCase(),
    name: typeof c.name === 'string' ? c.name : null,
    picture: typeof c.picture === 'string' ? c.picture : null,
  };
}

/** Handles Google's redirect: returns where to send the browser next. */
export async function finish(
  cfg: GoogleConfig,
  query: URLSearchParams,
): Promise<{ location: string }> {
  sweep();
  const pending = states.get(query.get('state') ?? '');
  if (!pending) throw new HttpError(400, 'This sign-in link expired. Try again.');
  states.delete(query.get('state') ?? '');
  const back = (params: Record<string, string>) => {
    const url = new URL(pending.returnTo);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    return { location: url.toString() };
  };
  if (query.get('error') || !query.get('code')) return back({ error: query.get('error') ?? 'cancelled' });

  const res = await fetch(cfg.tokenUrl ?? 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: query.get('code') as string,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: callbackUrl(cfg),
      grant_type: 'authorization_code',
      code_verifier: pending.verifier,
    }),
  });
  if (!res.ok) return back({ error: 'google_exchange_failed' });
  const { id_token } = (await res.json()) as { id_token?: string };
  let profile: GoogleProfile;
  try {
    profile = decodeIdToken(cfg, id_token ?? '');
  } catch (e) {
    return back({ error: e instanceof HttpError ? e.message : 'google_failed' });
  }
  const code = b64url(randomBytes(24));
  codes.set(code, { mode: pending.mode, profile, expires: Date.now() + CODE_TTL });
  return back({ code });
}

/** Trades a one-time code (from the return URL) for the Google profile. */
export function takeCode(code: string): { mode: AuthMode; profile: GoogleProfile } {
  sweep();
  const entry = codes.get(code);
  if (!entry) throw new HttpError(401, 'This sign-in expired. Try again.');
  codes.delete(code);
  return entry;
}
