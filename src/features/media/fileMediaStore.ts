import { Directory, File, FileMode, Paths } from 'expo-file-system';

import { MediaNotFoundError, assertSafeName, type MediaStore } from './mediaStore';

const ROOT = 'hush-media';
const PARTIAL = '.part';

/**
 * Encrypted files under <Documents>/hush-media/<vaultId>/. Writes go to a
 * ".part" file that's renamed only once complete, so a crash never leaves a
 * half-written file under a real name.
 */
export function createFileMediaStore(vaultId: string): MediaStore {
  assertSafeName(vaultId);
  const dir = new Directory(Paths.document, ROOT, vaultId);
  const ensureDir = () => {
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  };
  const fileFor = (name: string) => {
    assertSafeName(name);
    return new File(dir, name);
  };

  // Leftovers from an interrupted write are useless ciphertext: clear them.
  try {
    if (dir.exists) {
      for (const entry of dir.list()) {
        if (entry instanceof File && entry.name.endsWith(PARTIAL)) entry.delete();
      }
    }
  } catch {
    // best effort
  }

  return {
    async create(name) {
      ensureDir();
      const target = fileFor(name);
      const partial = new File(dir, name + PARTIAL);
      if (partial.exists) partial.delete();
      partial.create();
      const handle = partial.open(FileMode.WriteOnly);
      let open = true;
      const close = () => {
        if (open) handle.close();
        open = false;
      };
      return {
        write: (bytes) => handle.writeBytes(bytes),
        async commit() {
          close();
          if (target.exists) target.delete();
          partial.moveSync(target);
          return target.size;
        },
        async abort() {
          close();
          if (partial.exists) partial.delete();
        },
      };
    },

    async open(name) {
      const file = fileFor(name);
      if (!file.exists) throw new MediaNotFoundError(name);
      const handle = file.open(FileMode.ReadOnly);
      const size = handle.size ?? file.size;
      return {
        size,
        async read(offset, length) {
          handle.offset = offset;
          return handle.readBytes(length);
        },
        close: () => handle.close(),
      };
    },

    async remove(name) {
      const file = fileFor(name);
      if (file.exists) file.delete();
    },

    async list() {
      if (!dir.exists) return [];
      return dir
        .list()
        .filter((e): e is File => e instanceof File && !e.name.endsWith(PARTIAL))
        .map((f) => f.name);
    },

    async usage() {
      if (!dir.exists) return 0;
      return dir.list().reduce((n, e) => n + (e instanceof File ? e.size : 0), 0);
    },

    async clear() {
      if (dir.exists) dir.delete();
    },
  };
}
