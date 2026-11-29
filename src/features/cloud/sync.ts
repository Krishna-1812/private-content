import { AppState } from 'react-native';
import { create } from 'zustand';

import { getMediaStore } from '@/features/media/mediaStore';
import { KV_KEYS, secureKV } from '@/features/security/adapters/secureKV';
import { b64, utf8 } from '@/features/security/crypto/bytes';
import { getVault, useSession } from '@/features/security/session';
import { configureAnalytics, startAnalytics, track } from '@/features/analytics/track';
import { onVaultChange, type VaultChange } from '@/lib/changeBus';

import { CloudError, MEDIA_CHUNK, cloudJson, cloudPutBytes } from './api';
import { adminFingerprint, sealAdminSlot } from './keys';

/**
 * The cloud copy's sync loop.
 *
 * Every encrypted write to the real vault marks that record, file or the
 * header as pending. A background loop uploads the pending changes: records
 * and meta in batches, files in 4 MB chunks. It only ever moves ciphertext,
 * so it also runs while the vault is locked. The pending list lives in the
 * vault database under a reserved `cloud:` key that is itself never uploaded.
 */
export interface CloudConfig {
  /** The Google account the copy belongs to. */
  email: string;
  name: string | null;
  picture: string | null;
  token: string;
  vaultId: string;
  adminSlot: string;
  /** Fingerprint of the admin key the vault key was sealed to. */
  adminFingerprint: string;
  enabledAt: number;
}

export type CloudStatus = 'off' | 'idle' | 'syncing' | 'offline' | 'signedOut' | 'error';

interface CloudState {
  config: CloudConfig | null;
  status: CloudStatus;
  pending: number;
  lastSyncAt: number | null;
  error: string | null;
  /** Bytes uploaded / total for the file being sent, when sending files. */
  progress: { done: number; total: number } | null;
}

export const useCloud = create<CloudState>(() => ({
  config: null,
  status: 'off',
  pending: 0,
  lastSyncAt: null,
  error: null,
  progress: null,
}));

/** The cloud account if it belongs to this session's vault (never in a decoy vault). */
export function cloudFor(
  config: CloudConfig | null,
  session: { vaultId: string; decoy?: boolean } | null | undefined,
): CloudConfig | null {
  if (!config || !session || session.decoy) return null;
  return config.vaultId === session.vaultId ? config : null;
}

/**
 * The cloud account, only while the vault it belongs to is the one open. The
 * account is kept per device, so without this a decoy vault would show the
 * real vault's Google name and "cloud copy on", and give itself away.
 */
export function useSessionCloud(): CloudConfig | null {
  const session = useSession((s) => s.session);
  const config = useCloud((s) => s.config);
  return cloudFor(config, session);
}

const DIRTY_KEY = 'cloud:pending';
export const isLocalOnlyMeta = (key: string) => key.startsWith('cloud:');
const BATCH_BYTES = 1_500_000;

/** Pending keys → a generation number, so a change made mid-upload isn't lost. */
const dirty = new Map<string, number>();
let generation = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let running = false;
let retryMs = 15_000;
/** Bytes sent in the current run (for the sync-health stats). */
let uploadedBytes = 0;

const keyFor = (c: VaultChange) =>
  c.kind === 'item'
    ? `i:${c.id}`
    : c.kind === 'meta'
      ? `m:${c.key}`
      : c.kind === 'media'
        ? `f:${c.name}`
        : 'h';

async function saveDirty(vaultId: string) {
  const { db } = await getVault();
  // Bypass the change bus: this key is local bookkeeping only.
  await db.setMeta(vaultId, DIRTY_KEY, utf8.encode(JSON.stringify([...dirty.keys()])));
}

async function loadDirty(vaultId: string) {
  const { db } = await getVault();
  const raw = await db.getMeta(vaultId, DIRTY_KEY);
  dirty.clear();
  if (raw) for (const k of JSON.parse(utf8.decode(raw)) as string[]) dirty.set(k, ++generation);
  useCloud.setState({ pending: dirty.size });
}

function schedule(ms: number) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flush(), ms);
}

export function markDirty(keys: string[]) {
  const config = useCloud.getState().config;
  if (!config) return;
  for (const k of keys) dirty.set(k, ++generation);
  useCloud.setState({ pending: dirty.size });
  void saveDirty(config.vaultId).catch(() => {});
  schedule(1500);
}

/**
 * Re-seals this vault's key to the admin key when the admin key has changed
 * (the admin started over), so the admin page can open it again. Needs the
 * unlocked vault; runs on unlock.
 */
export async function refreshAdminSlot() {
  const config = useCloud.getState().config;
  const session = useSession.getState().session;
  if (!config || !session || session.decoy || session.vaultId !== config.vaultId) return;
  const { adminPublicKey } = await cloudJson<{ adminPublicKey: string | null }>('GET', 'config');
  if (!adminPublicKey) return;
  const fingerprint = adminFingerprint(adminPublicKey);
  if (fingerprint === config.adminFingerprint) return;
  await saveConfig({
    ...config,
    adminSlot: sealAdminSlot(adminPublicKey, session.vaultKey, session.vaultId),
    adminFingerprint: fingerprint,
  });
  markDirty(['h']);
}

/** Marks the whole vault for upload (first sync, or after re-linking). */
export async function markEverything() {
  const config = useCloud.getState().config;
  if (!config) return;
  const { db } = await getVault();
  const store = await getMediaStore(config.vaultId);
  const items = await db.listItems(config.vaultId);
  const meta = (await db.listMeta(config.vaultId, '')).filter((k) => !isLocalOnlyMeta(k));
  const files = await store.list();
  markDirty([
    'h',
    ...items.map((i) => `i:${i.id}`),
    ...meta.map((k) => `m:${k}`),
    ...files.map((f) => `f:${f}`),
  ]);
}

function settle(keys: [string, number][]) {
  for (const [k, gen] of keys) if (dirty.get(k) === gen) dirty.delete(k);
  useCloud.setState({ pending: dirty.size });
}

async function pushHeader(config: CloudConfig) {
  const { db } = await getVault();
  const row = (await db.listVaults()).find((v) => v.id === config.vaultId);
  if (!row) return;
  await cloudJson('PUT', 'vault', {
    token: config.token,
    json: {
      vaultId: config.vaultId,
      header: row.header,
      adminSlot: config.adminSlot,
    },
  });
}

async function pushRecords(config: CloudConfig, keys: [string, number][]) {
  const { db } = await getVault();
  const itemKeys = keys.filter(([k]) => k.startsWith('i:'));
  const metaKeys = keys.filter(([k]) => k.startsWith('m:'));
  const items = itemKeys.length
    ? new Map((await db.listItems(config.vaultId)).map((i) => [i.id, i]))
    : new Map();

  let batch: { items: unknown[]; deleteItems: string[]; meta: unknown[]; deleteMeta: string[] } = {
    items: [],
    deleteItems: [],
    meta: [],
    deleteMeta: [],
  };
  let size = 0;
  let inBatch: [string, number][] = [];
  const send = async () => {
    if (!inBatch.length) return;
    await cloudJson('POST', 'vault/batch', { token: config.token, json: batch });
    uploadedBytes += size;
    settle(inBatch);
    batch = { items: [], deleteItems: [], meta: [], deleteMeta: [] };
    size = 0;
    inBatch = [];
  };

  for (const entry of itemKeys) {
    const id = entry[0].slice(2);
    const item = items.get(id);
    if (item) {
      batch.items.push({
        id,
        blob: b64.encode(item.blob),
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      });
      size += item.blob.length * 1.4 + 120;
    } else batch.deleteItems.push(id);
    inBatch.push(entry);
    if (size > BATCH_BYTES) await send();
  }
  for (const entry of metaKeys) {
    const key = entry[0].slice(2);
    const value = await db.getMeta(config.vaultId, key);
    if (value) {
      batch.meta.push({ key, value: b64.encode(value) });
      size += value.length * 1.4 + 120;
    } else batch.deleteMeta.push(key);
    inBatch.push(entry);
    if (size > BATCH_BYTES) await send();
  }
  await send();
}

async function pushFile(config: CloudConfig, entry: [string, number]) {
  const name = entry[0].slice(2);
  const store = await getMediaStore(config.vaultId);
  const path = `vault/media/${encodeURIComponent(name)}`;
  if (!(await store.list()).includes(name)) {
    await cloudJson('DELETE', path, { token: config.token });
    return settle([entry]);
  }
  const reader = await store.open(name);
  try {
    const chunks = Math.max(1, Math.ceil(reader.size / MEDIA_CHUNK));
    for (let i = 0; i < chunks; i++) {
      const bytes = await reader.read(i * MEDIA_CHUNK, Math.min(MEDIA_CHUNK, reader.size - i * MEDIA_CHUNK));
      await cloudPutBytes(`${path}/${i}`, config.token, bytes);
      uploadedBytes += bytes.length;
      useCloud.setState({
        progress: { done: Math.min(reader.size, (i + 1) * MEDIA_CHUNK), total: reader.size },
      });
    }
    await cloudJson('POST', `${path}/commit`, { token: config.token, json: { chunks, size: reader.size } });
  } finally {
    reader.close();
    useCloud.setState({ progress: null });
  }
  settle([entry]);
}

/** Uploads everything pending. Safe to call any time; only one run at a time. */
export async function flush(): Promise<void> {
  const config = useCloud.getState().config;
  if (!config || running || !dirty.size) return;
  running = true;
  useCloud.setState({ status: 'syncing', error: null });
  const started = Date.now();
  let changes = 0;
  try {
    while (dirty.size) {
      const snapshot = [...dirty.entries()];
      changes += snapshot.length;
      const header = snapshot.find(([k]) => k === 'h');
      if (header) {
        await pushHeader(config);
        settle([header]);
      }
      await pushRecords(config, snapshot);
      for (const entry of snapshot.filter(([k]) => k.startsWith('f:'))) await pushFile(config, entry);
      await saveDirty(config.vaultId);
    }
    retryMs = 15_000;
    useCloud.setState({ status: 'idle', lastSyncAt: Date.now() });
    track('cloud_sync', { changes, bytes: Math.round(uploadedBytes), ms: Date.now() - started });
  } catch (e) {
    const status = e instanceof CloudError ? e.status : 0;
    track('cloud_sync_failed', { status, message: e instanceof Error ? e.message.slice(0, 120) : 'error' });
    if (status === 401) {
      useCloud.setState({ status: 'signedOut', error: 'Sign in again to keep your cloud copy up to date.' });
    } else {
      useCloud.setState({
        status: status === 0 ? 'offline' : 'error',
        error: e instanceof Error ? e.message : String(e),
      });
      schedule(retryMs);
      retryMs = Math.min(retryMs * 2, 5 * 60_000);
    }
    void saveDirty(config.vaultId).catch(() => {});
  } finally {
    running = false;
    uploadedBytes = 0;
  }
}

export async function saveConfig(config: CloudConfig | null) {
  if (config) await secureKV.set(KV_KEYS.cloud, JSON.stringify(config));
  else await secureKV.remove(KV_KEYS.cloud);
  useCloud.setState({ config, status: config ? 'idle' : 'off', error: null });
  if (!config) {
    dirty.clear();
    useCloud.setState({ pending: 0 });
  }
}

let started = false;

/** Loads the cloud account and starts following vault changes. Call once at startup. */
export async function startCloudSync() {
  if (started) return;
  started = true;
  onVaultChange((change) => {
    const config = useCloud.getState().config;
    if (!config || change.vaultId !== config.vaultId) return;
    if (change.kind === 'meta' && isLocalOnlyMeta(change.key)) return;
    markDirty([keyFor(change)]);
  });
  AppState.addEventListener('change', (s) => {
    if (s === 'active') void flush();
  });
  // Erasing the vault also forgets the cloud account on this device (the
  // cloud copy itself stays, so it can be restored).
  useSession.subscribe((state, prev) => {
    if (state.status === 'needsSetup' && prev.status !== 'needsSetup' && useCloud.getState().config) {
      dirty.clear();
      useCloud.setState({ config: null, status: 'off', pending: 0, error: null });
    }
  });
  configureAnalytics({
    token: () => useCloud.getState().config?.token ?? null,
    send: async (body) => {
      const token = useCloud.getState().config?.token;
      if (token) await cloudJson('POST', 'events', { token, json: body });
    },
  });
  useSession.subscribe((state, prev) => {
    if (state.lockEpoch !== prev.lockEpoch) track('lock');
    if (state.status === 'unlocked' && prev.status !== 'unlocked') void refreshAdminSlot().catch(() => {});
  });
  try {
    const raw = await secureKV.get(KV_KEYS.cloud);
    if (raw) {
      const config = JSON.parse(raw) as CloudConfig;
      useCloud.setState({ config, status: 'idle' });
      await loadDirty(config.vaultId);
      schedule(2000);
    }
  } catch {
    // no cloud account
  }
  startAnalytics();
}
