/**
 * Durable key–value storage for the web build (the home-screen web app).
 *
 * Native builds never use this: they keep the vault in SQLite, the Keychain /
 * Keystore and the app sandbox. On the web the same encrypted bytes go to
 * IndexedDB instead, so a vault survives reloads. Everything stored here is
 * already ciphertext or a wrapped key; see `docs/SECURITY.md` for what the
 * web version does and doesn't protect.
 */
export interface KVBackend<V> {
  keys(prefix?: string): Promise<string[]>;
  get(key: string): Promise<V | undefined>;
  getAll(prefix?: string): Promise<Map<string, V>>;
  put(key: string, value: V): Promise<void>;
  del(key: string): Promise<void>;
}

/** A Map-backed backend, for tests. */
export function memoryBackend<V>(): KVBackend<V> & { map: Map<string, V> } {
  const map = new Map<string, V>();
  const match = (prefix?: string) => [...map.keys()].filter((k) => !prefix || k.startsWith(prefix));
  return {
    map,
    keys: async (prefix) => match(prefix),
    get: async (k) => map.get(k),
    getAll: async (prefix) => new Map(match(prefix).map((k) => [k, map.get(k) as V])),
    put: async (k, v) => void map.set(k, v),
    del: async (k) => void map.delete(k),
  };
}

const DB_NAME = 'my-wallet';
const DB_VERSION = 1;
export const WEB_STORES = ['vaults', 'meta', 'items', 'kv', 'media'] as const;
export type WebStoreName = (typeof WEB_STORES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      for (const name of WEB_STORES) {
        if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  // Ask the browser not to evict our data under storage pressure.
  void globalThis.navigator?.storage?.persist?.().catch(() => {});
  return dbPromise;
}

function run<T>(store: WebStoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>) {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(store, mode);
        const req = fn(tx.objectStore(store));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error ?? req.error);
        tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
      }),
  );
}

const range = (prefix?: string) => (prefix ? IDBKeyRange.bound(prefix, `${prefix}￿`) : undefined);

/** An IndexedDB-backed store. */
export function idbBackend<V>(store: WebStoreName): KVBackend<V> {
  return {
    keys: (prefix) => run(store, 'readonly', (s) => s.getAllKeys(range(prefix))).then((ks) => ks.map(String)),
    get: (key) => run(store, 'readonly', (s) => s.get(key) as IDBRequest<V | undefined>),
    async getAll(prefix) {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const out = new Map<string, V>();
        const tx = db.transaction(store, 'readonly');
        const req = tx.objectStore(store).openCursor(range(prefix));
        req.onsuccess = () => {
          const cursor = req.result;
          if (!cursor) return;
          out.set(String(cursor.key), cursor.value as V);
          cursor.continue();
        };
        tx.oncomplete = () => resolve(out);
        tx.onerror = () => reject(tx.error);
      });
    },
    put: (key, value) => run(store, 'readwrite', (s) => s.put(value, key)).then(() => undefined),
    del: (key) => run(store, 'readwrite', (s) => s.delete(key)).then(() => undefined),
  };
}
