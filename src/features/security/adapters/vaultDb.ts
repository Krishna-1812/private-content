import { Platform } from 'react-native';

import { emitVaultChange } from '@/lib/changeBus';
import { idbBackend, type KVBackend } from '@/lib/webStorage';

/**
 * Persistence for vaults. Everything stored here is either a non-secret
 * header (keys inside are wrapped) or AES-256-GCM ciphertext.
 */
export interface StoredItem {
  id: string;
  blob: Uint8Array;
  createdAt: number;
  updatedAt: number;
}

export interface VaultDb {
  listVaults(): Promise<{ id: string; header: string }[]>;
  saveVault(id: string, header: string): Promise<void>;
  deleteVault(id: string): Promise<void>;
  getMeta(vaultId: string, key: string): Promise<Uint8Array | null>;
  setMeta(vaultId: string, key: string, value: Uint8Array): Promise<void>;
  /** Keys of a vault's meta entries starting with `prefix`, sorted. */
  listMeta(vaultId: string, prefix: string): Promise<string[]>;
  deleteMeta(vaultId: string, key: string): Promise<void>;
  putItem(vaultId: string, item: StoredItem): Promise<void>;
  listItems(vaultId: string): Promise<StoredItem[]>;
  deleteItem(vaultId: string, id: string): Promise<void>;
  /** Raw view of every stored value — used by tests to prove there's no plaintext. */
  rawDump?(): Promise<Uint8Array[]>;
}

export function createMemoryVaultDb(): VaultDb {
  const vaults = new Map<string, string>();
  const meta = new Map<string, Uint8Array>();
  const items = new Map<string, Map<string, StoredItem>>();
  const bucket = (v: string) => items.get(v) ?? items.set(v, new Map()).get(v)!;
  return {
    listVaults: async () => [...vaults].map(([id, header]) => ({ id, header })),
    saveVault: async (id, header) => void vaults.set(id, header),
    async deleteVault(id) {
      vaults.delete(id);
      items.delete(id);
      for (const k of [...meta.keys()]) if (k.startsWith(`${id}|`)) meta.delete(k);
    },
    getMeta: async (v, k) => meta.get(`${v}|${k}`) ?? null,
    setMeta: async (v, k, value) => void meta.set(`${v}|${k}`, value),
    listMeta: async (v, prefix) =>
      [...meta.keys()]
        .filter((k) => k.startsWith(`${v}|${prefix}`))
        .map((k) => k.slice(v.length + 1))
        .sort(),
    deleteMeta: async (v, k) => void meta.delete(`${v}|${k}`),
    putItem: async (v, item) => void bucket(v).set(item.id, { ...item }),
    listItems: async (v) => [...bucket(v).values()].sort((a, b) => a.createdAt - b.createdAt),
    deleteItem: async (v, id) => void bucket(v).delete(id),
    rawDump: async () => [
      ...[...vaults.values()].map((h) => new TextEncoder().encode(h)),
      ...meta.values(),
      ...[...items.values()].flatMap((m) => [...m.values()].map((i) => i.blob)),
    ],
  };
}

/**
 * A vault database kept in memory and written through to durable key–value
 * stores (IndexedDB in the web app). Loads everything once, on open.
 */
export async function createPersistentVaultDb(stores: {
  vaults: KVBackend<string>;
  meta: KVBackend<Uint8Array>;
  items: KVBackend<StoredItem>;
}): Promise<VaultDb> {
  const mem = createMemoryVaultDb();
  const [vaults, meta, items] = await Promise.all([
    stores.vaults.getAll(),
    stores.meta.getAll(),
    stores.items.getAll(),
  ]);
  for (const [id, header] of vaults) await mem.saveVault(id, header);
  for (const [key, value] of meta) {
    const at = key.indexOf('|');
    await mem.setMeta(key.slice(0, at), key.slice(at + 1), value);
  }
  for (const [key, item] of items) await mem.putItem(key.slice(0, key.indexOf('|')), item);

  return {
    ...mem,
    async saveVault(id, header) {
      await stores.vaults.put(id, header);
      await mem.saveVault(id, header);
    },
    async deleteVault(id) {
      const prefix = `${id}|`;
      await Promise.all([
        stores.vaults.del(id),
        ...(await stores.meta.keys(prefix)).map((k) => stores.meta.del(k)),
        ...(await stores.items.keys(prefix)).map((k) => stores.items.del(k)),
      ]);
      await mem.deleteVault(id);
    },
    async setMeta(v, k, value) {
      await stores.meta.put(`${v}|${k}`, value);
      await mem.setMeta(v, k, value);
    },
    async deleteMeta(v, k) {
      await stores.meta.del(`${v}|${k}`);
      await mem.deleteMeta(v, k);
    },
    async putItem(v, item) {
      await stores.items.put(`${v}|${item.id}`, { ...item });
      await mem.putItem(v, item);
    },
    async deleteItem(v, id) {
      await stores.items.del(`${v}|${id}`);
      await mem.deleteItem(v, id);
    },
  };
}

/** Wraps a database so every write is announced on the change bus (for the cloud copy). */
export function observeVaultDb(db: VaultDb): VaultDb {
  return {
    ...db,
    async saveVault(id, header) {
      await db.saveVault(id, header);
      emitVaultChange({ kind: 'header', vaultId: id });
    },
    async setMeta(v, k, value) {
      await db.setMeta(v, k, value);
      emitVaultChange({ kind: 'meta', vaultId: v, key: k });
    },
    async deleteMeta(v, k) {
      await db.deleteMeta(v, k);
      emitVaultChange({ kind: 'meta', vaultId: v, key: k });
    },
    async putItem(v, item) {
      await db.putItem(v, item);
      emitVaultChange({ kind: 'item', vaultId: v, id: item.id });
    },
    async deleteItem(v, id) {
      await db.deleteItem(v, id);
      emitVaultChange({ kind: 'item', vaultId: v, id });
    },
  };
}

let instance: Promise<VaultDb> | null = null;

/** The app-wide database: SQLite on device, IndexedDB in the web app. */
export function getVaultDb(): Promise<VaultDb> {
  if (!instance) {
    instance =
      Platform.OS === 'web'
        ? createPersistentVaultDb({
            vaults: idbBackend('vaults'),
            meta: idbBackend('meta'),
            items: idbBackend('items'),
          }).catch(() => createMemoryVaultDb())
        : import('./sqliteVaultDb').then((m) => m.openSqliteVaultDb());
    instance = instance.then(observeVaultDb);
  }
  return instance;
}
