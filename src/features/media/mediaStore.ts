import { Platform } from 'react-native';

import { emitVaultChange } from '@/lib/changeBus';
import { idbBackend, type KVBackend } from '@/lib/webStorage';

/**
 * Where encrypted files live. Everything written here is already ciphertext
 * (see chunkFormat.ts); the store only moves bytes.
 */
export interface MediaWriter {
  write(bytes: Uint8Array): Promise<void>;
  /** Makes the file visible under its name (atomic on device). Returns its size. */
  commit(): Promise<number>;
  abort(): Promise<void>;
}

export interface MediaReader {
  readonly size: number;
  read(offset: number, length: number): Promise<Uint8Array>;
  close(): void;
}

export interface MediaStore {
  create(name: string): Promise<MediaWriter>;
  open(name: string): Promise<MediaReader>;
  remove(name: string): Promise<void>;
  list(): Promise<string[]>;
  /** Total bytes on disk. */
  usage(): Promise<number>;
  /** Removes every file (vault deleted / reset). */
  clear(): Promise<void>;
  /** Raw stored bytes — tests use it to prove there's no plaintext. */
  rawDump?(): Uint8Array[];
}

export class MediaNotFoundError extends Error {
  constructor(name: string) {
    super(`Media file not found: ${name}`);
    this.name = 'MediaNotFoundError';
  }
}

const SAFE_NAME = /^[a-z0-9][a-z0-9._-]{0,80}$/i;
export function assertSafeName(name: string) {
  if (!SAFE_NAME.test(name) || name.includes('..')) throw new Error(`Unsafe media file name: ${name}`);
}

/** In-memory store: the web preview and tests. */
export function createMemoryMediaStore(): MediaStore {
  const files = new Map<string, Uint8Array>();
  return {
    async create(name) {
      assertSafeName(name);
      const parts: Uint8Array[] = [];
      let done = false;
      return {
        write: async (bytes) => {
          if (done) throw new Error('Writer closed');
          parts.push(bytes.slice());
        },
        commit: async () => {
          done = true;
          const size = parts.reduce((n, p) => n + p.length, 0);
          const out = new Uint8Array(size);
          let at = 0;
          for (const p of parts) {
            out.set(p, at);
            at += p.length;
          }
          files.set(name, out);
          return size;
        },
        abort: async () => {
          done = true;
          parts.length = 0;
        },
      };
    },
    async open(name) {
      const file = files.get(name);
      if (!file) throw new MediaNotFoundError(name);
      return {
        size: file.length,
        read: async (offset, length) => file.slice(offset, offset + length),
        close: () => {},
      };
    },
    remove: async (name) => void files.delete(name),
    list: async () => [...files.keys()],
    usage: async () => [...files.values()].reduce((n, f) => n + f.length, 0),
    clear: async () => files.clear(),
    rawDump: () => [...files.values()],
  };
}

/** One vault's encrypted files in a durable key–value store (IndexedDB in the web app). */
export function createPersistentMediaStore(vaultId: string, backend: KVBackend<Uint8Array>): MediaStore {
  const key = (name: string) => `${vaultId}|${name}`;
  const prefix = `${vaultId}|`;
  return {
    async create(name) {
      assertSafeName(name);
      const parts: Uint8Array[] = [];
      let done = false;
      return {
        write: async (bytes) => {
          if (done) throw new Error('Writer closed');
          parts.push(bytes.slice());
        },
        commit: async () => {
          done = true;
          const size = parts.reduce((n, p) => n + p.length, 0);
          const out = new Uint8Array(size);
          let at = 0;
          for (const p of parts) {
            out.set(p, at);
            at += p.length;
          }
          await backend.put(key(name), out);
          return size;
        },
        abort: async () => {
          done = true;
          parts.length = 0;
        },
      };
    },
    async open(name) {
      const file = await backend.get(key(name));
      if (!file) throw new MediaNotFoundError(name);
      return {
        size: file.length,
        read: async (offset, length) => file.slice(offset, offset + length),
        close: () => {},
      };
    },
    remove: (name) => backend.del(key(name)),
    list: async () => (await backend.keys(prefix)).map((k) => k.slice(prefix.length)),
    usage: async () => [...(await backend.getAll(prefix)).values()].reduce((n, f) => n + f.length, 0),
    clear: async () => {
      await Promise.all((await backend.keys(prefix)).map((k) => backend.del(k)));
    },
  };
}

/** Announces committed and removed files on the change bus (for the cloud copy). */
export function observeMediaStore(vaultId: string, store: MediaStore): MediaStore {
  const changed = (name: string) => emitVaultChange({ kind: 'media', vaultId, name });
  return {
    ...store,
    async create(name) {
      const writer = await store.create(name);
      return {
        ...writer,
        async commit() {
          const size = await writer.commit();
          changed(name);
          return size;
        },
      };
    },
    async remove(name) {
      await store.remove(name);
      changed(name);
    },
  };
}

const stores = new Map<string, Promise<MediaStore>>();

/** The encrypted media folder for one vault: app sandbox on device, IndexedDB on web. */
export function getMediaStore(vaultId: string): Promise<MediaStore> {
  let store = stores.get(vaultId);
  if (!store) {
    store =
      Platform.OS === 'web'
        ? Promise.resolve(createPersistentMediaStore(vaultId, idbBackend('media')))
        : import('./fileMediaStore').then((m) => m.createFileMediaStore(vaultId));
    store = store.then((s) => observeMediaStore(vaultId, s));
    stores.set(vaultId, store);
  }
  return store;
}

/** Forgets cached stores (after a vault is erased). */
export function forgetMediaStores() {
  stores.clear();
}
