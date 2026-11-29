import { getMediaStore } from '@/features/media/mediaStore';
import { b64, wipe } from '@/features/security/crypto/bytes';
import { getVault, useSession } from '@/features/security/session';
import type { VaultSession } from '@/features/security/vaultService';

import { CloudError, MEDIA_CHUNK, cloudBytes, cloudJson, type CloudMe, type CloudVaultSnapshot } from './api';
import {
  adminFingerprint,
  deriveAccountKeys,
  normalizeUsername,
  openCloudSlot,
  sealAdminSlot,
  sealCloudSlot,
} from './keys';
import { flush, markEverything, saveConfig, useCloud } from './sync';

/** The admin's public key, from the server. Without it the cloud copy can't start. */
export async function fetchAdminKey(): Promise<{ publicKey: string; fingerprint: string }> {
  const { adminPublicKey } = await cloudJson<{ adminPublicKey: string | null }>('GET', 'config');
  if (!adminPublicKey)
    throw new CloudError('The cloud copy isn’t set up yet. Ask Krishna to finish setting it up.', 503);
  return { publicKey: adminPublicKey, fingerprint: adminFingerprint(adminPublicKey) };
}

/**
 * Turns the cloud copy on for the unlocked real vault: creates the account
 * (or signs in), seals the vault key for the friend's password and for the
 * admin, then uploads everything.
 */
export async function enableCloud(input: {
  mode: 'signup' | 'login';
  username: string;
  password: string;
  inviteCode?: string;
}): Promise<void> {
  const session = useSession.getState().session;
  if (!session || session.decoy) throw new Error('Unlock My Wallet first');
  const username = normalizeUsername(input.username);
  const admin = await fetchAdminKey();
  const keys = await deriveAccountKeys(username, input.password);
  try {
    const { token } = await cloudJson<{ token: string }>('POST', input.mode, {
      json: {
        username,
        authKey: b64.encode(keys.authKey),
        inviteCode: input.inviteCode,
        consent: input.mode === 'signup' ? true : undefined,
      },
    });
    await saveConfig({
      username,
      token,
      vaultId: session.vaultId,
      cloudSlot: sealCloudSlot(keys.wrapKey, session.vaultKey, session.vaultId),
      adminSlot: sealAdminSlot(admin.publicKey, session.vaultKey, session.vaultId),
      adminFingerprint: admin.fingerprint,
      enabledAt: Date.now(),
    });
  } finally {
    wipe(keys.authKey, keys.wrapKey);
  }
  await markEverything();
  await flush();
}

/** Signs back in after the session expired, keeping everything else. */
export async function reconnectCloud(password: string): Promise<void> {
  const config = useCloud.getState().config;
  if (!config) throw new Error('Cloud copy is off');
  const keys = await deriveAccountKeys(config.username, password);
  try {
    const { token } = await cloudJson<{ token: string }>('POST', 'login', {
      json: { username: config.username, authKey: b64.encode(keys.authKey) },
    });
    await saveConfig({ ...config, token });
  } finally {
    wipe(keys.authKey, keys.wrapKey);
  }
  await markEverything();
  await flush();
}

export const fetchMe = () => {
  const config = useCloud.getState().config;
  if (!config) throw new Error('Cloud copy is off');
  return cloudJson<CloudMe>('GET', 'me', { token: config.token });
};

/** Stops syncing; with `deleteCopy` also erases the account and everything stored in the cloud. */
export async function disableCloud(deleteCopy: boolean): Promise<void> {
  const config = useCloud.getState().config;
  if (config) {
    try {
      await cloudJson(deleteCopy ? 'DELETE' : 'POST', deleteCopy ? 'me' : 'logout', { token: config.token });
    } catch (e) {
      // Deleting must succeed; signing out can fail quietly.
      if (deleteCopy && !(e instanceof CloudError && e.status === 401)) throw e;
    }
  }
  await saveConfig(null);
}

/**
 * Restores a vault from the cloud onto this device (which has no vault yet).
 * Returns the opened session; the caller then asks for a new PIN, which
 * binds the vault to this device.
 */
export async function restoreFromCloud(
  input: { username: string; password: string },
  onProgress?: (done: number, total: number) => void,
): Promise<VaultSession> {
  const username = normalizeUsername(input.username);
  const keys = await deriveAccountKeys(username, input.password);
  let vaultKey: Uint8Array;
  let token: string;
  let snap: CloudVaultSnapshot;
  try {
    ({ token } = await cloudJson<{ token: string }>('POST', 'login', {
      json: { username, authKey: b64.encode(keys.authKey) },
    }));
    snap = await cloudJson<CloudVaultSnapshot>('GET', 'vault', { token });
    if (!snap.vault) throw new CloudError('This account has no cloud copy yet.', 404);
    vaultKey = openCloudSlot(keys.wrapKey, snap.vault.cloudSlot, snap.vault.vaultId);
  } finally {
    wipe(keys.authKey, keys.wrapKey);
  }
  const { vaultId } = snap.vault;
  const { db, service } = await getVault();
  const store = await getMediaStore(vaultId);

  // Start clean, then bring everything down; the header goes in last so an
  // interrupted restore never leaves a half-made vault behind.
  await db.deleteVault(vaultId);
  await store.clear();
  const total = snap.items.length + snap.meta.length + snap.media.reduce((n, f) => n + f.chunks, 0);
  let done = 0;
  const tick = () => onProgress?.(++done, total);
  for (const it of snap.items) {
    await db.putItem(vaultId, {
      id: it.id,
      blob: b64.decode(it.blob),
      createdAt: it.createdAt,
      updatedAt: it.updatedAt,
    });
    tick();
  }
  for (const m of snap.meta) {
    await db.setMeta(vaultId, m.key, b64.decode(m.value));
    tick();
  }
  for (const f of snap.media) {
    const writer = await store.create(f.name);
    for (let i = 0; i < f.chunks; i++) {
      await writer.write(await cloudBytes(`vault/media/${encodeURIComponent(f.name)}/${i}`, token));
      tick();
    }
    await writer.commit();
  }
  await db.saveVault(vaultId, snap.vault.header);

  const session = await service.openWithVaultKey(vaultKey);
  await saveConfig({
    username,
    token,
    vaultId,
    cloudSlot: snap.vault.cloudSlot,
    adminSlot: snap.vault.adminSlot,
    adminFingerprint: '',
    enabledAt: Date.now(),
  });
  return session;
}

export const CHUNK_BYTES = MEDIA_CHUNK;
