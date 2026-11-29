import { createMemoryVaultDb } from '@/features/security/adapters/vaultDb';
import { b64 } from '@/features/security/crypto/bytes';
import { deriveSubkeys, type VaultHeader } from '@/features/security/crypto/vaultKeys';
import type { VaultSession } from '@/features/security/vaultService';
import { createMemoryMediaStore } from '@/features/media/mediaStore';
import { decryptFromStore } from '@/features/media/fileCrypto';
import { createRepository, type VaultItem } from '@/features/vault/repository';

import { cloudBytes, cloudJson, type CloudVaultSnapshot } from './api';
import { adminAuthKey, createAdminKeys, openAdminKey, openAdminSlot, type AdminKdf } from './keys';

/**
 * The admin side of the cloud copy, run in the admin's browser. The admin
 * password unwraps the admin private key locally; the server never sees it.
 */
export interface AdminSession {
  token: string;
  secretKey: Uint8Array;
}

export interface AdminUser {
  id: string;
  username: string;
  createdAt: string;
  consentAt: string;
  lastSyncAt: string | null;
  items: number;
  files: number;
  bytes: number;
}

export async function adminSetup(setupCode: string, password: string): Promise<AdminSession> {
  const keys = await createAdminKeys(password);
  const { token } = await cloudJson<{ token: string }>('POST', 'admin/setup', {
    headers: { 'x-setup-token': setupCode },
    json: {
      publicKey: keys.publicKey,
      wrappedPrivateKey: keys.wrappedPrivateKey,
      kdf: keys.kdf,
      authKey: b64.encode(keys.authKey),
    },
  });
  return { token, secretKey: keys.secretKey };
}

export async function adminIsSetUp(): Promise<boolean> {
  return !!(await cloudJson<{ kdf: AdminKdf | null }>('GET', 'admin/kdf')).kdf;
}

export async function adminLogin(password: string): Promise<AdminSession> {
  const { kdf } = await cloudJson<{ kdf: AdminKdf | null }>('GET', 'admin/kdf');
  if (!kdf) throw new Error('Admin isn’t set up yet');
  const { token } = await cloudJson<{ token: string }>('POST', 'admin/login', {
    json: { authKey: b64.encode(await adminAuthKey(password, kdf)) },
  });
  const { wrappedPrivateKey } = await cloudJson<{ wrappedPrivateKey: string }>('GET', 'admin/key', { token });
  const { secretKey } = await openAdminKey(password, kdf, wrappedPrivateKey);
  return { token, secretKey };
}

export const adminUsers = (s: AdminSession) =>
  cloudJson<AdminUser[]>('GET', 'admin/users', { token: s.token });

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
