import { utf8 } from '@/features/security/crypto/bytes';

/**
 * My Wallet encrypted file format (".hsf") — used for every photo, thumbnail and,
 * later, video. Large files are split into chunks so they never have to fit
 * in memory, and each chunk is sealed on its own with AES-256-GCM.
 *
 *   header (16 bytes): "HSF1" | version 0x01 | 3 × 0x00 | chunk size (u32 BE) | 4 × 0x00
 *   chunk i:           nonce (12) | ciphertext (≤ chunk size) | tag (16)
 *
 * Each chunk's associated data binds it to its file, its position and whether
 * it is the last one, so chunks can't be swapped between files, reordered,
 * dropped or the file truncated without decryption failing.
 */
export const HEADER_LENGTH = 16;
export const FORMAT_VERSION = 0x01;
const MAGIC = [0x48, 0x53, 0x46, 0x31]; // "HSF1"
export const NONCE_LENGTH = 12;
export const TAG_LENGTH = 16;
export const CHUNK_OVERHEAD = NONCE_LENGTH + TAG_LENGTH;

/**
 * 768 KiB. A multiple of 3, so per-chunk base64 output can be concatenated
 * into one valid base64 string without re-encoding.
 */
export const DEFAULT_CHUNK_SIZE = 3 * 256 * 1024;
const MAX_CHUNK_SIZE = 16 * 1024 * 1024;

export class MediaFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MediaFormatError';
  }
}

export function encodeHeader(chunkSize: number): Uint8Array {
  if (!Number.isInteger(chunkSize) || chunkSize <= 0 || chunkSize > MAX_CHUNK_SIZE) {
    throw new MediaFormatError('Invalid chunk size');
  }
  const h = new Uint8Array(HEADER_LENGTH);
  h.set(MAGIC, 0);
  h[4] = FORMAT_VERSION;
  new DataView(h.buffer).setUint32(8, chunkSize, false);
  return h;
}

export function parseHeader(h: Uint8Array): { chunkSize: number } {
  if (h.length < HEADER_LENGTH || MAGIC.some((b, i) => h[i] !== b))
    throw new MediaFormatError('Not a My Wallet file');
  if (h[4] !== FORMAT_VERSION) throw new MediaFormatError('Unsupported file version');
  const chunkSize = new DataView(h.buffer, h.byteOffset, h.byteLength).getUint32(8, false);
  if (chunkSize <= 0 || chunkSize > MAX_CHUNK_SIZE) throw new MediaFormatError('Invalid chunk size');
  return { chunkSize };
}

export function chunkAad(fileId: string, chunkSize: number, index: number, final: boolean): Uint8Array {
  return utf8.encode(`hush/file/v1|${fileId}|${chunkSize}|${index}|${final ? 1 : 0}`);
}

/** Byte ranges of each sealed chunk in a stored file of `fileSize` bytes. */
export function chunkLayout(fileSize: number, chunkSize: number): { offset: number; length: number }[] {
  const body = fileSize - HEADER_LENGTH;
  if (body < CHUNK_OVERHEAD) throw new MediaFormatError('File too short');
  const sealedChunk = chunkSize + CHUNK_OVERHEAD;
  const out: { offset: number; length: number }[] = [];
  for (let at = 0; at < body; at += sealedChunk) {
    const length = Math.min(sealedChunk, body - at);
    if (length < CHUNK_OVERHEAD) throw new MediaFormatError('Truncated chunk');
    out.push({ offset: HEADER_LENGTH + at, length });
  }
  return out;
}

/** Stored size of a plaintext of `size` bytes. */
export function sealedSize(size: number, chunkSize = DEFAULT_CHUNK_SIZE): number {
  const chunks = Math.max(1, Math.ceil(size / chunkSize));
  return HEADER_LENGTH + size + chunks * CHUNK_OVERHEAD;
}
