import { Platform } from 'react-native';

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

let instance: Promise<VaultDb> | null = null;

/** The app-wide database: SQLite on device, memory in the web preview. */
export function getVaultDb(): Promise<VaultDb> {
  if (!instance) {
    instance =
      Platform.OS === 'web'
        ? Promise.resolve(createMemoryVaultDb())
        : import('./sqliteVaultDb').then((m) => m.openSqliteVaultDb());
  }
  return instance;
}
