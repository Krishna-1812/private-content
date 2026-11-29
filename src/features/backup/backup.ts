import { getChunkCipher, type ChunkCipher } from '@/features/media/cipher';
import { DEFAULT_CHUNK_SIZE } from '@/features/media/chunkFormat';
import type { MediaStore, MediaWriter } from '@/features/media/mediaStore';
import type { VaultDb } from '@/features/security/adapters/vaultDb';
import { concatBytes, utf8, wipe } from '@/features/security/crypto/bytes';
import { deriveKey } from '@/features/security/crypto/kdf';
import { randomId } from '@/features/security/crypto/random';
import { isVaultHeader, unwrapWithRecovery, type VaultHeader } from '@/features/security/crypto/vaultKeys';
import type { SecurityPrefs, VaultSession } from '@/features/security/vaultService';

import {
  BackupFormatError,
  BackupWriter,
  ENTRY,
  readEntries,
  readPreamble,
  sealedStreamSize,
  streamKeyInfo,
  type BackupPreamble,
  type ByteSink,
  type ByteSource,
} from './format';

/** Device-only meta entries never go into a backup (the activity log is sealed to this phone's key). */
const DEVICE_ONLY_META = [/^log-secret$/, /^log:/, /^intruder:/];
const isPortableMeta = (key: string) => !DEVICE_ONLY_META.some((r) => r.test(key));

/** Preferences that make sense on another phone. */
export type PortablePrefs = Omit<SecurityPrefs, 'biometricsEnabled'>;

export interface BackupSummary {
  size: number;
  items: number;
  files: number;
}

const READ_PART = DEFAULT_CHUNK_SIZE;

function streamKey(vaultKey: Uint8Array, p: Pick<BackupPreamble, 'backupId'>) {
  return deriveKey(vaultKey, streamKeyInfo(p));
}

function encodeItem(createdAt: number, updatedAt: number, blob: Uint8Array) {
  const head = new Uint8Array(16);
  const v = new DataView(head.buffer);
  v.setFloat64(0, createdAt, false);
  v.setFloat64(8, updatedAt, false);
  return concatBytes(head, blob);
}

function decodeItem(id: string, bytes: Uint8Array) {
  if (bytes.length < 16) throw new BackupFormatError('Damaged backup');
  const v = new DataView(bytes.buffer, bytes.byteOffset, 16);
  return { id, createdAt: v.getFloat64(0, false), updatedAt: v.getFloat64(8, false), blob: bytes.slice(16) };
}

/** Rough size of the backup the open vault would make (for the progress bar and the UI). */
export async function estimateBackup(db: VaultDb, media: MediaStore, vaultId: string): Promise<number> {
  const items = await db.listItems(vaultId);
  const plain = items.reduce((n, i) => n + i.blob.length + 64, 0) + (await media.usage()) + 1024;
  return sealedStreamSize(plain);
}

/**
 * Writes the open vault — header, records, preferences and every encrypted
 * file — into `sink` as one .mywallet backup.
 */
export async function writeBackup(opts: {
  session: VaultSession;
  db: VaultDb;
  media: MediaStore;
  prefs: SecurityPrefs;
  sink: ByteSink;
  appVersion: string;
  now?: number;
  cipher?: ChunkCipher;
  chunkSize?: number;
  onProgress?: (fraction: number) => void;
}): Promise<BackupSummary> {
  const { session, db, media } = opts;
  const preamble: BackupPreamble = {
    format: 'hush-backup',
    v: 1,
    backupId: randomId(),
    vaultId: session.vaultId,
    createdAt: opts.now ?? Date.now(),
    chunkSize: opts.chunkSize ?? DEFAULT_CHUNK_SIZE,
    recovery: session.header.recovery,
    appVersion: opts.appVersion,
  };
  const keyBytes = streamKey(session.vaultKey, preamble);
  const key = await (opts.cipher ?? (await getChunkCipher())).load(keyBytes);
  wipe(keyBytes);

  const items = await db.listItems(session.vaultId);
  const files = await media.list();
  const total = Math.max(1, items.reduce((n, i) => n + i.blob.length, 0) + (await media.usage()));
  const w = await BackupWriter.start(preamble, key, opts.sink);
  const report = () => opts.onProgress?.(Math.min(0.99, w.written / total));

  const { role: _role, ...header } = session.header;
  await w.entry(ENTRY.header, 'header', utf8.encode(JSON.stringify(header)));
  const { biometricsEnabled: _bio, ...prefs } = opts.prefs;
  await w.entry(ENTRY.prefs, 'prefs', utf8.encode(JSON.stringify(prefs)));

  for (const key of await db.listMeta(session.vaultId, '')) {
    if (!isPortableMeta(key)) continue;
    const value = await db.getMeta(session.vaultId, key);
    if (value) await w.entry(ENTRY.meta, key, value);
  }
  for (const item of items) {
    await w.entry(ENTRY.item, item.id, encodeItem(item.createdAt, item.updatedAt, item.blob));
    report();
  }
  for (const name of files) {
    const reader = await media.open(name);
    try {
      const size = reader.size;
      async function* parts() {
        for (let at = 0; at < size; at += READ_PART) {
          yield await reader.read(at, Math.min(READ_PART, size - at));
          report();
        }
      }
      await w.streamEntry(ENTRY.file, name, size, parts());
    } finally {
      reader.close();
    }
  }
  await w.finish();
  opts.onProgress?.(1);
  return { size: w.written, items: items.length, files: files.length };
}

// ── Restoring ─────────────────────────────────────────────────────────────

export class WrongRecoveryKitError extends Error {
  constructor() {
    super('This Recovery Kit does not open this backup');
    this.name = 'WrongRecoveryKitError';
  }
}

export interface OpenedBackup {
  source: ByteSource;
  preamble: BackupPreamble;
  start: number;
  vaultKey: Uint8Array;
}

/** Reads the backup's preamble (no key needed): when it was made, by which version. */
export async function inspectBackup(source: ByteSource): Promise<BackupPreamble> {
  return (await readPreamble(source)).preamble;
}

/** Unwraps the backup's vault key with the Recovery Kit words. */
export async function openBackup(source: ByteSource, words: string[]): Promise<OpenedBackup> {
  const { preamble, start } = await readPreamble(source);
  const vaultKey = unwrapWithRecovery(
    { vaultId: preamble.vaultId, recovery: preamble.recovery } as VaultHeader,
    words,
  );
  if (!vaultKey) throw new WrongRecoveryKitError();
  return { source, preamble, start, vaultKey };
}

interface Visit {
  onHeader(header: VaultHeader): Promise<void>;
  onPrefs(prefs: Partial<PortablePrefs>): Promise<void>;
  onMeta(key: string, value: Uint8Array): Promise<void>;
  onItem(item: { id: string; createdAt: number; updatedAt: number; blob: Uint8Array }): Promise<void>;
  /** Returns where the file's bytes go, or null to skip them. */
  onFile(name: string, size: number): Promise<MediaWriter | null>;
}

const MAX_RECORD = 64 * 1024 * 1024;

async function walk(
  b: OpenedBackup,
  visit: Visit,
  cipher: ChunkCipher | undefined,
  onProgress?: (f: number) => void,
) {
  const keyBytes = streamKey(b.vaultKey, b.preamble);
  const key = await (cipher ?? (await getChunkCipher())).load(keyBytes);
  wipe(keyBytes);
  let sawHeader = false;
  const collect = (done: (bytes: Uint8Array) => Promise<void>, length: number) => {
    if (length > MAX_RECORD) throw new BackupFormatError('Damaged backup');
    const parts: Uint8Array[] = [];
    return {
      write: async (p: Uint8Array) => void parts.push(p.slice()),
      done: () => done(concatBytes(...parts)),
    };
  };
  await readEntries(b.source, b.start, b.preamble, key, {
    progress: onProgress,
    async entry(type, name, length) {
      if (type !== ENTRY.header && !sawHeader) throw new BackupFormatError('Damaged backup');
      switch (type) {
        case ENTRY.header:
          return collect(async (bytes) => {
            const h = JSON.parse(utf8.decode(bytes)) as unknown;
            if (!isVaultHeader(h) || h.vaultId !== b.preamble.vaultId)
              throw new BackupFormatError('Damaged backup');
            sawHeader = true;
            await visit.onHeader({ ...h, recovery: b.preamble.recovery });
          }, length);
        case ENTRY.prefs:
          return collect(
            async (bytes) => visit.onPrefs(JSON.parse(utf8.decode(bytes)) as Partial<PortablePrefs>),
            length,
          );
        case ENTRY.meta:
          return collect((bytes) => visit.onMeta(name, bytes), length);
        case ENTRY.item:
          return collect((bytes) => visit.onItem(decodeItem(name, bytes)), length);
        case ENTRY.file: {
          const writer = await visit.onFile(name, length);
          if (!writer) return null;
          return {
            write: (p) => writer.write(p),
            done: async () => void (await writer.commit()),
          };
        }
        default:
          return null;
      }
    },
  });
  if (!sawHeader) throw new BackupFormatError('Damaged backup');
}

/** Decrypts the whole backup without writing anything. Throws if any part is damaged. */
export async function verifyBackup(
  b: OpenedBackup,
  opts: { cipher?: ChunkCipher; onProgress?: (f: number) => void } = {},
): Promise<{ items: number; files: number }> {
  let items = 0;
  let files = 0;
  await walk(
    b,
    {
      onHeader: async () => {},
      onPrefs: async () => {},
      onMeta: async () => {},
      onItem: async () => void items++,
      onFile: async () => {
        files++;
        return null;
      },
    },
    opts.cipher,
    opts.onProgress,
  );
  return { items, files };
}

/**
 * Writes the backup's vault into an empty database and media store.
 * Run verifyBackup first: this one writes as it goes.
 */
export async function importBackup(
  b: OpenedBackup,
  opts: {
    db: VaultDb;
    media: (vaultId: string) => Promise<MediaStore>;
    cipher?: ChunkCipher;
    onProgress?: (f: number) => void;
  },
): Promise<{ header: VaultHeader; prefs: Partial<PortablePrefs> }> {
  const { db } = opts;
  const vaultId = b.preamble.vaultId;
  const store = await opts.media(vaultId);
  let header: VaultHeader | null = null;
  let prefs: Partial<PortablePrefs> = {};
  await walk(
    b,
    {
      onHeader: async (h) => {
        header = h;
        await db.saveVault(vaultId, JSON.stringify(h));
      },
      onPrefs: async (p) => void (prefs = p),
      onMeta: async (k, v) => (isPortableMeta(k) ? db.setMeta(vaultId, k, v) : undefined),
      onItem: (item) => db.putItem(vaultId, item),
      onFile: (name) => store.create(name),
    },
    opts.cipher,
    opts.onProgress,
  );
  return { header: header!, prefs };
}
