import { createMemoryVaultDb } from '@/features/security/adapters/vaultDb';
import { b64 } from '@/features/security/crypto/bytes';
import { deriveSubkeys, type VaultHeader } from '@/features/security/crypto/vaultKeys';
import type { VaultSession } from '@/features/security/vaultService';
import { createMemoryMediaStore } from '@/features/media/mediaStore';
import { decryptFromStore } from '@/features/media/fileCrypto';
import { createRepository, type VaultItem } from '@/features/vault/repository';

import { cloudBytes, cloudJson, type CloudVaultSnapshot } from './api';
import { googleCode } from './google';
import { adminAuthKey, openAdminKey, openAdminSlot, type AdminKdf } from './keys';

/**
 * The admin side of the cloud copy, run in the admin's browser. After the
 * admin signs in with Google, the server hands over the admin private key
 * (kept sealed with ACCOUNT_KEY_SECRET); vaults are decrypted here.
 */
export interface AdminSession {
  token: string;
  secretKey: Uint8Array;
}

export type AdminSignIn =
  | { session: AdminSession; email: string }
  /** An admin key from before, still locked with the old admin password. */
  | { needsPassword: true; googleToken: string; email: string };

/** Opens the admin session: the server hands over the admin key after Google. */
async function sessionFromToken(token: string): Promise<AdminSession> {
  const { privateKey } = await cloudJson<{ privateKey: string | null }>('GET', 'admin/key', { token });
  if (!privateKey) throw new Error('The admin key isn’t ready. Sign in again.');
  return { token, secretKey: b64.decode(privateKey) };
}

/** The admin's own Google account (ADMIN_EMAIL on the server) is the way in. */
export async function adminGoogle(): Promise<AdminSignIn> {
  const code = await googleCode('admin');
  const res = await cloudJson<{
    adminToken?: string;
    adminGoogleToken?: string;
    email: string;
    needsPassword?: boolean;
  }>('POST', 'auth/exchange', { json: { code } });
  if (res.adminToken) return { session: await sessionFromToken(res.adminToken), email: res.email };
  return { needsPassword: true, googleToken: res.adminGoogleToken!, email: res.email };
}

/** One last time: opens the old admin key with its password and hands it to the server. */
export async function adminMoveKey(googleToken: string, password: string): Promise<AdminSession> {
  const session = await adminLogin(googleToken, password);
  await cloudJson('POST', 'admin/key', {
    token: session.token,
    json: { privateKey: b64.encode(session.secretKey) },
  });
  return session;
}

/** Old admin password forgotten: a new admin key. Apps re-seal their vaults to it when next opened. */
export async function adminStartOver(googleToken: string): Promise<AdminSession> {
  const { token } = await cloudJson<{ token: string }>('POST', 'admin/reset', { token: googleToken });
  return sessionFromToken(token);
}

export async function adminLogin(googleToken: string, password: string): Promise<AdminSession> {
  const { kdf } = await cloudJson<{ kdf: AdminKdf | null }>('GET', 'admin/kdf');
  if (!kdf) throw new Error('Admin isn’t set up yet');
  const { token } = await cloudJson<{ token: string }>('POST', 'admin/login', {
    token: googleToken,
    json: { authKey: b64.encode(await adminAuthKey(password, kdf)) },
  });
  const { wrappedPrivateKey } = await cloudJson<{ wrappedPrivateKey: string }>('GET', 'admin/key', { token });
  const { secretKey } = await openAdminKey(password, kdf, wrappedPrivateKey);
  return { token, secretKey };
}

export interface Person {
  id: string;
  email: string | null;
  name: string | null;
  picture: string | null;
  createdAt: string;
  consentAt: string | null;
  lastSeenAt: string | null;
  lastSyncAt: string | null;
  sessions: number;
  events: number;
  items: number;
  files: number;
  bytes: number;
  platforms: string[];
  hasVault: boolean;
}

export interface Analytics {
  days: number;
  totals: {
    users: number;
    consented: number;
    withVault: number;
    active1: number;
    active7: number;
    active30: number;
    sessions: number;
    events: number;
    errors: number;
    items: number;
    files: number;
    bytes: number;
    devices: number;
    avgSessionSec: number;
    medianSessionSec: number;
  };
  daily: { day: string; active: number; sessions: number; events: number; errors: number; signups: number }[];
  hours: { hour: number; events: number }[];
  screens: { screen: string; views: number; users: number }[];
  features: { name: string; count: number; users: number }[];
  platforms: { label: string; users: number; devices: number }[];
  versions: { label: string; users: number }[];
  systems: { label: string; users: number }[];
  browsers: { label: string; users: number }[];
  sync: { runs: number; failures: number; bytes: number; avgMs: number };
  /** AI use (token counts only; nothing anyone asked is stored). */
  ai?: {
    model: string;
    enabled: number;
    requests: number;
    users: number;
    costUsd: number;
    features: { feature: string; requests: number; costUsd: number }[];
    people: { id: string; email?: string; name?: string | null; requests: number; costUsd: number }[];
  };
  errors: {
    at: string;
    screen: string | null;
    props: Record<string, unknown> | null;
    email: string | null;
    name: string | null;
  }[];
  people: Person[];
}

export interface PersonActivity {
  profile: Pick<
    Person,
    'id' | 'email' | 'name' | 'picture' | 'createdAt' | 'consentAt' | 'lastSeenAt' | 'lastSyncAt'
  >;
  sessions: number;
  avgSessionSec: number;
  devices: {
    device_id: string;
    platform: string | null;
    os: string | null;
    os_version: string | null;
    model: string | null;
    app_version: string | null;
    browser: string | null;
    screen: string | null;
    locale: string | null;
    timezone: string | null;
    first_seen: string;
    last_seen: string;
  }[];
  daily: { day: string; events: number; sessions: number }[];
  features: { name: string; count: number }[];
  screens: { screen: string; views: number }[];
  events: {
    name: string;
    screen: string | null;
    props: Record<string, unknown> | null;
    at: string;
    device_id: string | null;
  }[];
}

export const adminAnalytics = (s: AdminSession, days: number) =>
  cloudJson<Analytics>('GET', `admin/analytics?days=${days}`, { token: s.token });

export const adminPersonActivity = (s: AdminSession, id: string, days: number) =>
  cloudJson<PersonActivity>('GET', `admin/users/${id}/activity?days=${days}`, { token: s.token });

export const adminDeleteUser = (s: AdminSession, id: string) =>
  cloudJson('DELETE', `admin/users/${id}`, { token: s.token });

export interface DecryptedVault {
  items: VaultItem[];
  /** Decrypts one of this vault's files (photo, scan, PDF) by name with its per-file key. */
  readFile(name: string, fileKey: string): Promise<Uint8Array>;
  files: { name: string; size: number }[];
}

/** Downloads a friend's vault and decrypts it in this browser with the admin key. */
export async function adminOpenVault(s: AdminSession, userId: string): Promise<DecryptedVault | null> {
  const snap = await cloudJson<CloudVaultSnapshot>('GET', `admin/users/${userId}`, { token: s.token });
  if (!snap.vault) return null;
  const { vaultId } = snap.vault;
  const vaultKey = openAdminSlot(s.secretKey, snap.vault.adminSlot, vaultId);
  const session: VaultSession = {
    vaultId,
    header: JSON.parse(snap.vault.header) as VaultHeader,
    vaultKey,
    keys: deriveSubkeys(vaultKey),
  };
  const db = createMemoryVaultDb();
  for (const it of snap.items)
    await db.putItem(vaultId, {
      id: it.id,
      blob: b64.decode(it.blob),
      createdAt: it.createdAt,
      updatedAt: it.updatedAt,
    });
  const items = await createRepository(db, session).list();

  const store = createMemoryMediaStore();
  const chunksOf = new Map(snap.media.map((f) => [f.name, f.chunks]));
  return {
    items,
    files: snap.media.map((f) => ({ name: f.name, size: f.size })),
    async readFile(name, fileKey) {
      if (!(await store.list()).includes(name)) {
        const writer = await store.create(name);
        for (let i = 0; i < (chunksOf.get(name) ?? 0); i++)
          await writer.write(
            await cloudBytes(`admin/users/${userId}/media/${encodeURIComponent(name)}/${i}`, s.token),
          );
        await writer.commit();
      }
      return decryptFromStore({ store, name, fileId: name, key: b64.decode(fileKey) });
    },
  };
}
