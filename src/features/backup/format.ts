import { CHUNK_OVERHEAD, DEFAULT_CHUNK_SIZE } from '@/features/media/chunkFormat';
import type { ChunkKey } from '@/features/media/cipher';
import { concatBytes, utf8 } from '@/features/security/crypto/bytes';
import type { WrappedKey } from '@/features/security/crypto/vaultKeys';

/**
 * My Wallet backup file (".mywallet").
 *
 *   "HUSHBAK1" (8) | preamble length (u32 BE) | preamble JSON
 *   then sealed chunks, each: nonce (12) | ciphertext (≤ chunk size) | tag (16)
 *
 * The preamble holds only what's needed to open the rest: the vault id, the
 * vault key wrapped by the Recovery Kit, and the parameters of the stream. The
 * stream key is derived from the vault key, and every chunk's associated data
 * binds it to this backup, its position and whether it is last, so chunks
 * can't be reordered, dropped, swapped between backups or truncated.
 *
 * Inside the stream is a sequence of entries:
 *   type (u8) | name length (u16 BE) | name (UTF-8) | payload length (u64 BE) | payload
 */
export const BACKUP_MAGIC = utf8.encode('HUSHBAK1');
export const BACKUP_VERSION = 1;
export const BACKUP_EXTENSION = 'mywallet';
const MAX_PREAMBLE = 64 * 1024;
const MAX_CHUNK = 16 * 1024 * 1024;

export interface BackupPreamble {
  format: 'hush-backup';
  v: typeof BACKUP_VERSION;
  backupId: string;
  vaultId: string;
  createdAt: number;
  chunkSize: number;
  /** The vault key, wrapped by the Recovery Kit (same as in the vault header). */
  recovery: WrappedKey;
  appVersion: string;
}

export const ENTRY = {
  header: 1,
  prefs: 2,
  meta: 3,
  item: 4,
  file: 5,
  end: 0xff,
} as const;
export type EntryType = (typeof ENTRY)[keyof typeof ENTRY];

export class BackupFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupFormatError';
  }
}

export function encodePreamble(p: BackupPreamble): Uint8Array {
  const json = utf8.encode(JSON.stringify(p));
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, json.length, false);
  return concatBytes(BACKUP_MAGIC, len, json);
}

/** Reads the preamble; returns it and where the sealed stream starts. */
export async function readPreamble(source: ByteSource): Promise<{ preamble: BackupPreamble; start: number }> {
  if (source.size < BACKUP_MAGIC.length + 4) throw new BackupFormatError('Not a My Wallet backup');
  const head = await source.read(0, BACKUP_MAGIC.length + 4);
  if (BACKUP_MAGIC.some((b, i) => head[i] !== b)) throw new BackupFormatError('Not a My Wallet backup');
  const len = new DataView(head.buffer, head.byteOffset, head.byteLength).getUint32(
    BACKUP_MAGIC.length,
    false,
  );
  if (len <= 0 || len > MAX_PREAMBLE || head.length + len > source.size)
    throw new BackupFormatError('Damaged backup');
  let p: BackupPreamble;
  try {
    p = JSON.parse(utf8.decode(await source.read(head.length, len))) as BackupPreamble;
  } catch {
    throw new BackupFormatError('Damaged backup');
  }
  if (p?.format !== 'hush-backup') throw new BackupFormatError('Not a My Wallet backup');
  if (p.v !== BACKUP_VERSION) throw new BackupFormatError('Made by a newer version of My Wallet');
  if (
    typeof p.backupId !== 'string' ||
    typeof p.vaultId !== 'string' ||
    typeof p.createdAt !== 'number' ||
    !Number.isInteger(p.chunkSize) ||
    p.chunkSize <= 0 ||
    p.chunkSize > MAX_CHUNK ||
    typeof p.recovery?.salt !== 'string' ||
    typeof p.recovery?.wrapped !== 'string'
  )
    throw new BackupFormatError('Damaged backup');
  return { preamble: p, start: head.length + len };
}

export const streamKeyInfo = (p: Pick<BackupPreamble, 'backupId'>) => `hush/backup/v1|${p.backupId}`;

function chunkAad(p: BackupPreamble, index: number, final: boolean) {
  return utf8.encode(
    `hush/backup/v1|${p.backupId}|${p.vaultId}|${p.createdAt}|${p.chunkSize}|${index}|${final ? 1 : 0}`,
  );
}

// ── Byte plumbing ─────────────────────────────────────────────────────────

export interface ByteSink {
  write(bytes: Uint8Array): Promise<void>;
}

export interface ByteSource {
  readonly size: number;
  read(offset: number, length: number): Promise<Uint8Array>;
  close?(): void;
}

export function bytesSource(bytes: Uint8Array): ByteSource {
  return { size: bytes.length, read: async (o, l) => bytes.slice(o, o + l) };
}

// ── Writing ───────────────────────────────────────────────────────────────

/** Encrypts the entry stream chunk by chunk into `sink`. */
export class BackupWriter {
  private buffer: Uint8Array[] = [];
  private buffered = 0;
  private index = 0;
  /** Plaintext bytes written so far. */
  written = 0;

  constructor(
    private readonly preamble: BackupPreamble,
    private readonly key: ChunkKey,
    private readonly sink: ByteSink,
  ) {}

  static async start(preamble: BackupPreamble, key: ChunkKey, sink: ByteSink) {
    await sink.write(encodePreamble(preamble));
    return new BackupWriter(preamble, key, sink);
  }

  private async push(bytes: Uint8Array) {
    const size = this.preamble.chunkSize;
    let at = 0;
    while (at < bytes.length) {
      // Keep at least one byte back, so the last chunk is only sealed in finish().
      const room = size + 1 - this.buffered;
      const take = Math.min(room, bytes.length - at);
      this.buffer.push(bytes.slice(at, at + take));
      this.buffered += take;
      at += take;
      if (this.buffered > size) {
        const all = concatBytes(...this.buffer);
        await this.sink.write(
          await this.key.seal(all.subarray(0, size), chunkAad(this.preamble, this.index++, false)),
        );
        this.buffer = [all.slice(size)];
        this.buffered = all.length - size;
      }
    }
    this.written += bytes.length;
  }

  private entryHead(type: EntryType, name: string, length: number) {
    const n = utf8.encode(name);
    if (n.length > 0xffff) throw new BackupFormatError('Name too long');
    const h = new Uint8Array(1 + 2 + n.length + 8);
    const v = new DataView(h.buffer);
    h[0] = type;
    v.setUint16(1, n.length, false);
    h.set(n, 3);
    v.setUint32(3 + n.length, Math.floor(length / 2 ** 32), false);
    v.setUint32(7 + n.length, length >>> 0, false);
    return h;
  }

  async entry(type: EntryType, name: string, payload: Uint8Array) {
    await this.push(this.entryHead(type, name, payload.length));
    await this.push(payload);
  }

  /** An entry whose payload is streamed in parts (large files). */
  async streamEntry(type: EntryType, name: string, length: number, parts: AsyncIterable<Uint8Array>) {
    await this.push(this.entryHead(type, name, length));
    let got = 0;
    for await (const part of parts) {
      got += part.length;
      if (got > length) throw new BackupFormatError('File changed during backup');
      await this.push(part);
    }
    if (got !== length) throw new BackupFormatError('File changed during backup');
  }

  async finish() {
    await this.entry(ENTRY.end, '', new Uint8Array(0));
    const all = concatBytes(...this.buffer);
    await this.sink.write(await this.key.seal(all, chunkAad(this.preamble, this.index++, true)));
    this.buffer = [];
    this.buffered = 0;
  }
}

/** Size of a backup with `plaintext` bytes of entries. */
export function sealedStreamSize(plaintext: number, chunkSize = DEFAULT_CHUNK_SIZE) {
  return plaintext + Math.max(1, Math.ceil(plaintext / chunkSize)) * CHUNK_OVERHEAD;
}

// ── Reading ───────────────────────────────────────────────────────────────

export interface EntryConsumer {
  write(part: Uint8Array): Promise<void>;
  /** The whole payload has arrived. */
  done(): Promise<void>;
}

export interface EntryVisitor {
  /** Called for every entry; return a consumer to receive the payload in parts (or null to skip it). */
  entry(type: EntryType, name: string, length: number): Promise<EntryConsumer | null>;
  progress?(fraction: number): void;
}

/**
 * Decrypts the stream and walks its entries. Throws (DecryptionError /
 * BackupFormatError) on any damage, including a missing end marker.
 */
export async function readEntries(
  source: ByteSource,
  start: number,
  preamble: BackupPreamble,
  key: ChunkKey,
  visitor: EntryVisitor,
): Promise<void> {
  const sealed = preamble.chunkSize + CHUNK_OVERHEAD;
  const body = source.size - start;
  if (body < CHUNK_OVERHEAD) throw new BackupFormatError('Damaged backup');
  const count = Math.ceil(body / sealed);
  let index = 0;
  let current: Uint8Array = new Uint8Array(0);
  let pos = 0;

  const nextChunk = async (): Promise<boolean> => {
    if (index >= count) return false;
    const offset = start + index * sealed;
    const length = Math.min(sealed, source.size - offset);
    if (length < CHUNK_OVERHEAD) throw new BackupFormatError('Damaged backup');
    const final = index === count - 1;
    current = await key.open(await source.read(offset, length), chunkAad(preamble, index, final));
    pos = 0;
    index++;
    visitor.progress?.(index / count);
    return true;
  };

  /** Reads up to `n` bytes (fewer only at a chunk boundary). */
  const readSome = async (n: number): Promise<Uint8Array> => {
    while (pos >= current.length) {
      if (!(await nextChunk())) throw new BackupFormatError('Damaged backup');
    }
    const out = current.subarray(pos, Math.min(current.length, pos + n));
    pos += out.length;
    return out;
  };
  const readExact = async (n: number): Promise<Uint8Array> => {
    const parts: Uint8Array[] = [];
    let got = 0;
    while (got < n) {
      const p = await readSome(n - got);
      parts.push(p.slice());
      got += p.length;
    }
    return parts.length === 1 ? parts[0]! : concatBytes(...parts);
  };

  for (;;) {
    const type = (await readExact(1))[0] as EntryType;
    const nameLen = new DataView((await readExact(2)).buffer).getUint16(0, false);
    const name = utf8.decode(await readExact(nameLen));
    const lenBytes = await readExact(8);
    const lv = new DataView(lenBytes.buffer, lenBytes.byteOffset, 8);
    const length = lv.getUint32(0, false) * 2 ** 32 + lv.getUint32(4, false);
    if (type === ENTRY.end) {
      if (length !== 0 || pos !== current.length || index !== count)
        throw new BackupFormatError('Damaged backup');
      return;
    }
    if (!Object.values(ENTRY).includes(type)) throw new BackupFormatError('Damaged backup');
    const consume = await visitor.entry(type, name, length);
    let left = length;
    while (left > 0) {
      const part = await readSome(left);
      left -= part.length;
      if (consume) await consume.write(part);
    }
    if (consume) await consume.done();
  }
}
