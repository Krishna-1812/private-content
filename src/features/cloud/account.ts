import { getMediaStore } from '@/features/media/mediaStore';
import { b64 } from '@/features/security/crypto/bytes';
import { secretToPhrase } from '@/features/security/crypto/recovery';
import { unwrapWithRecovery, type VaultHeader } from '@/features/security/crypto/vaultKeys';
import { getVault, useSession } from '@/features/security/session';
import type { VaultSession } from '@/features/security/vaultService';

import { CloudError, cloudBytes, cloudJson, type CloudVaultSnapshot } from './api';
import { googleCode } from './google';
import { adminFingerprint, sealAdminSlot } from './keys';
import { flush, markEverything, saveConfig, useCloud } from './sync';

/** Bumped with the consent wording; must match the server's CONSENT_VERSION. */
export const CONSENT_VERSION = 2;

export interface CloudProfile {
  email: string;
  name: string | null;
  picture: string | null;
  createdAt: string;
  lastSyncAt: string | null;
  consented: boolean;
  vaultId: string | null;
  items: number;
  files: number;
  bytes: number;
}

export interface GoogleAccount {
  token: string;
  profile: CloudProfile;
}

/** Signs in with Google and returns the friend's cloud account. */
export async function signInWithGoogle(): Promise<GoogleAccount> {
  const code = await googleCode('user');
  return cloudJson<GoogleAccount>('POST', 'auth/exchange', { json: { code } });
}

/**
 * The account's recovery key, held by the server for this Google account and
 * used in place of a Recovery Kit: it opens this person's vault on a new
 * phone, after a forgotten PIN, and from a backup file.
 */
export async function accountWords(token: string): Promise<string[]> {
  const { secret } = await cloudJson<{ secret: string }>('GET', 'account/secret', { token });
  return secretToPhrase(b64.decode(secret));
}

/** Whether this server can create accounts (it has ACCOUNT_KEY_SECRET). */
export async function accountsReady(): Promise<boolean> {
  try {
    return !!(await cloudJson<{ accounts?: boolean }>('GET', 'config')).accounts;
  } catch {
    return false;
  }
}

/** The admin's public key, from the server. Without it the cloud copy can't start. */
export async function fetchAdminKey(): Promise<{ publicKey: string; fingerprint: string }> {
  const { adminPublicKey } = await cloudJson<{ adminPublicKey: string | null }>('GET', 'config');
  if (!adminPublicKey)
    throw new CloudError('The cloud copy isn’t set up yet. Ask Krishna to finish setting it up.', 503);
  return { publicKey: adminPublicKey, fingerprint: adminFingerprint(adminPublicKey) };
}

export const agree = (token: string) =>
  cloudJson('POST', 'consent', { token, json: { version: CONSENT_VERSION } });

/**
 * Links the unlocked real vault to a signed-in Google account: records the
 * friend's consent, seals the vault key to the admin key, then uploads
 * everything. (Restoring on a new device uses the Recovery Kit instead.)
 */
export async function linkVault(account: GoogleAccount): Promise<void> {
  const session = useSession.getState().session;
  if (!session || session.decoy) throw new Error('Unlock My Wallet first');
  const admin = await fetchAdminKey();
  await agree(account.token);
  await saveConfig({
    email: account.profile.email,
    name: account.profile.name,
    picture: account.profile.picture,
    token: account.token,
    vaultId: session.vaultId,
    adminSlot: sealAdminSlot(admin.publicKey, session.vaultKey, session.vaultId),
    adminFingerprint: admin.fingerprint,
    enabledAt: Date.now(),
  });
  await markEverything();
  await flush();
}

/**
 * Ties the open vault to a Google account: its way back in becomes the
 * account (replacing a Recovery Kit from before sign-in with Google), and its
 * copy is kept in the cloud from now on.
 */
export async function connectAccount(account: GoogleAccount): Promise<void> {
  const session = useSession.getState().session;
  if (!session || session.decoy) throw new Error('Unlock My Wallet first');
  const words = await accountWords(account.token);
  const { service } = await getVault();
  if (!(await service.recoversWithAccount(session))) {
    useSession.getState().replaceSession(await service.useAccountRecovery(session, words));
  }
  await linkVault(account);
}

/** Signs back in with Google after the session expired, keeping everything else. */
export async function reconnectCloud(): Promise<void> {
  const config = useCloud.getState().config;
  if (!config) throw new Error('Cloud copy is off');
  const account = await signInWithGoogle();
  if (account.profile.email !== config.email)
    throw new CloudError(`Sign in as ${config.email} to keep this cloud copy`, 0);
  await saveConfig({
    ...config,
    token: account.token,
    name: account.profile.name,
    picture: account.profile.picture,
  });
  await markEverything();
  await flush();
}

export const fetchMe = () => {
  const config = useCloud.getState().config;
  if (!config) throw new Error('Cloud copy is off');
  return cloudJson<CloudProfile>('GET', 'me', { token: config.token });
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

export class WrongRecoveryKitError extends Error {
  constructor() {
    super('Those 12 words don’t open this cloud copy');
    this.name = 'WrongRecoveryKitError';
  }
}

/**
 * Restores a vault from the cloud onto this device (which has no vault yet),
 * unlocking it with the friend's Recovery Kit. Returns the opened session;
 * the caller then asks for a new PIN, which binds the vault to this device.
 */
export async function restoreFromCloud(
  account: GoogleAccount,
  words: string[],
  onProgress?: (done: number, total: number) => void,
): Promise<VaultSession> {
  const { token, profile } = account;
  if (!profile.consented) await agree(token);
  const snap = await cloudJson<CloudVaultSnapshot>('GET', 'vault', { token });
  if (!snap.vault) throw new CloudError('This Google account has no cloud copy yet.', 404);
  const vaultKey = unwrapWithRecovery(JSON.parse(snap.vault.header) as VaultHeader, words);
  if (!vaultKey) throw new WrongRecoveryKitError();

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
    email: profile.email,
    name: profile.name,
    picture: profile.picture,
    token,
    vaultId,
    adminSlot: snap.vault.adminSlot,
    adminFingerprint: '',
    enabledAt: Date.now(),
  });
  return session;
}
