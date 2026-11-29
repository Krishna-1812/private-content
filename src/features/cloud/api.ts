import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Talks to the My Wallet cloud (the Railway service). The web app uses its own
 * origin; native apps use `expo.extra.cloudUrl` from app.json.
 */
export class CloudError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'CloudError';
  }
}

export function cloudBaseUrl(): string | null {
  if (Platform.OS === 'web') return '';
  const url = (Constants.expoConfig?.extra as { cloudUrl?: string } | undefined)?.cloudUrl;
  return url ? url.replace(/\/+$/, '') : null;
}

export const cloudAvailable = () => cloudBaseUrl() !== null;

async function request(
  method: string,
  path: string,
  opts: { token?: string | null; json?: unknown; bytes?: Uint8Array; headers?: Record<string, string> } = {},
) {
  const base = cloudBaseUrl();
  if (base === null) throw new CloudError('Cloud copy isn’t set up in this version of the app', 0);
  let res: Response;
  try {
    res = await fetch(`${base}/api/${path}`, {
      method,
      headers: {
        ...(opts.json !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(opts.bytes ? { 'content-type': 'application/octet-stream' } : {}),
        ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
        ...opts.headers,
      },
      body: opts.json !== undefined ? JSON.stringify(opts.json) : (opts.bytes as BodyInit | undefined),
    });
  } catch {
    throw new CloudError('No connection to the cloud', 0);
  }
  if (!res.ok) {
    let message = `Cloud error ${res.status}`;
    try {
      message = ((await res.json()) as { error?: string }).error ?? message;
    } catch {
      // not JSON
    }
    throw new CloudError(message, res.status);
  }
  return res;
}

export const cloudJson = async <T>(method: string, path: string, opts: Parameters<typeof request>[2] = {}) =>
  (await (await request(method, path, opts)).json()) as T;

export const cloudBytes = async (path: string, token: string) =>
  new Uint8Array(await (await request('GET', path, { token })).arrayBuffer());

export const cloudPutBytes = (path: string, token: string, bytes: Uint8Array) =>
  request('PUT', path, { token, bytes }).then(() => undefined);

/** Server shapes. */
export interface CloudVaultSnapshot {
  vault: { vaultId: string; header: string; cloudSlot: string; adminSlot: string } | null;
  items: { id: string; blob: string; createdAt: number; updatedAt: number }[];
  meta: { key: string; value: string }[];
  media: { name: string; size: number; chunks: number }[];
}

export interface CloudMe {
  username: string;
  createdAt: string;
  lastSyncAt: string | null;
  items: number;
  files: number;
  bytes: number;
}

export const MEDIA_CHUNK = 4 * 1024 * 1024;
