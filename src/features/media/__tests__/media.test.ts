import { DecryptionError } from '@/features/security/crypto/aead';
import { b64, utf8 } from '@/features/security/crypto/bytes';
import { randomBytes } from '@/features/security/crypto/random';

import {
  CHUNK_OVERHEAD,
  DEFAULT_CHUNK_SIZE,
  HEADER_LENGTH,
  MediaFormatError,
  chunkLayout,
  encodeHeader,
  parseHeader,
  sealedSize,
} from '../chunkFormat';
import { jsCipher, setChunkCipher } from '../cipher';
import {
  EncryptAbortedError,
  bytesReader,
  decryptFromStore,
  decryptFromStoreBase64,
  encryptToStore,
} from '../fileCrypto';
import { createMemoryMediaStore, type MediaStore } from '../mediaStore';

beforeAll(() => setChunkCipher(jsCipher));

const key = () => randomBytes(32);

async function roundTrip(size: number, chunkSize: number) {
  const store = createMemoryMediaStore();
  const k = key();
  const plain = randomBytes(size);
  const progress: number[] = [];
  const res = await encryptToStore({
    store,
    name: 'f1',
    fileId: 'f1',
    key: k,
    source: bytesReader(plain),
    chunkSize,
    onProgress: (done) => progress.push(done),
  });
  return { store, k, plain, res, progress };
}

const rewrite = async (store: MediaStore, name: string, mutate: (b: Uint8Array) => Uint8Array) => {
  const r = await store.open(name);
  const bytes = await r.read(0, r.size);
  const w = await store.create(name);
  await w.write(mutate(bytes.slice()));
  await w.commit();
};

describe('chunk format', () => {
  it('round-trips the header and rejects foreign files', () => {
    expect(parseHeader(encodeHeader(DEFAULT_CHUNK_SIZE)).chunkSize).toBe(DEFAULT_CHUNK_SIZE);
    expect(() => parseHeader(utf8.encode('GIF89a-not-hush!'))).toThrow(MediaFormatError);
    expect(() => encodeHeader(0)).toThrow(MediaFormatError);
  });

  it('uses a chunk size that keeps base64 joinable', () => {
    expect(DEFAULT_CHUNK_SIZE % 3).toBe(0);
  });

  it('lays out chunks and predicts the stored size', () => {
    const size = sealedSize(250, 100);
    expect(size).toBe(HEADER_LENGTH + 250 + 3 * CHUNK_OVERHEAD);
    expect(chunkLayout(size, 100).map((c) => c.length)).toEqual([128, 128, 78]);
    expect(() => chunkLayout(HEADER_LENGTH + 10, 100)).toThrow(MediaFormatError);
  });
});

describe('encrypted media files', () => {
  it.each([
    [0, 64],
    [1, 64],
    [64, 64],
    [65, 64],
    [1000, 64],
    [5000, 999],
  ])('round-trips %i bytes in %i-byte chunks', async (size, chunk) => {
    const { store, k, plain, res, progress } = await roundTrip(size, chunk);
    expect(res.size).toBe(size);
    expect(res.stored).toBe(sealedSize(size, chunk));
    expect(progress.at(-1)).toBe(size);
    const out = await decryptFromStore({ store, name: 'f1', fileId: 'f1', key: k });
    expect(b64.encode(out)).toBe(b64.encode(plain));
  });

  it('decrypts straight to base64, across chunks', async () => {
    const { store, k, plain } = await roundTrip(10_000, 3 * 1000);
    expect(await decryptFromStoreBase64({ store, name: 'f1', fileId: 'f1', key: k })).toBe(b64.encode(plain));
    // Not a multiple of 3: falls back to joining bytes first.
    const odd = await roundTrip(10_000, 1000);
    expect(await decryptFromStoreBase64({ store: odd.store, name: 'f1', fileId: 'f1', key: odd.k })).toBe(
      b64.encode(odd.plain),
    );
  });

  it('never stores plaintext', async () => {
    const store = createMemoryMediaStore();
    const secret = utf8.encode('PRIVATE-PHOTO-BYTES '.repeat(200));
    await encryptToStore({
      store,
      name: 'p',
      fileId: 'p',
      key: key(),
      source: bytesReader(secret),
      chunkSize: 512,
    });
    const needle = 'PRIVATE-PHOTO';
    for (const raw of store.rawDump!()) expect(Buffer.from(raw).toString('latin1')).not.toContain(needle);
  });

  it('rejects the wrong key and the wrong file id', async () => {
    const { store, k } = await roundTrip(300, 100);
    await expect(decryptFromStore({ store, name: 'f1', fileId: 'f1', key: key() })).rejects.toThrow(
      DecryptionError,
    );
    await expect(decryptFromStore({ store, name: 'f1', fileId: 'other', key: k })).rejects.toThrow(
      DecryptionError,
    );
  });

  it('detects tampering, truncation, reordering and appended chunks', async () => {
    const seal = HEADER_LENGTH;
    const sealedChunk = 100 + CHUNK_OVERHEAD;
    const cases: [string, (b: Uint8Array) => Uint8Array][] = [
      ['flipped bit', (b) => ((b[seal + 20]! ^= 1), b)],
      ['dropped last chunk', (b) => b.slice(0, seal + 2 * sealedChunk)],
      [
        'swapped chunks',
        (b) => {
          const out = b.slice();
          out.set(b.subarray(seal, seal + sealedChunk), seal + sealedChunk);
          out.set(b.subarray(seal + sealedChunk, seal + 2 * sealedChunk), seal);
          return out;
        },
      ],
      [
        'duplicated chunk',
        (b) => {
          const out = new Uint8Array(b.length + sealedChunk);
          out.set(b.subarray(0, seal + sealedChunk));
          out.set(b.subarray(seal, seal + sealedChunk), seal + sealedChunk);
          out.set(b.subarray(seal + sealedChunk), seal + 2 * sealedChunk);
          return out;
        },
      ],
    ];
    for (const [, mutate] of cases) {
      const { store, k } = await roundTrip(250, 100);
      await rewrite(store, 'f1', mutate);
      await expect(decryptFromStore({ store, name: 'f1', fileId: 'f1', key: k })).rejects.toThrow();
    }
  });

  it('discards the partial file when stopped', async () => {
    const store = createMemoryMediaStore();
    const signal = { aborted: false };
    const source = bytesReader(randomBytes(1000));
    await expect(
      encryptToStore({
        store,
        name: 'x',
        fileId: 'x',
        key: key(),
        source,
        chunkSize: 100,
        signal,
        onProgress: (done) => {
          if (done >= 300) signal.aborted = true;
        },
      }),
    ).rejects.toThrow(EncryptAbortedError);
    expect(await store.list()).toEqual([]);
  });

  it('refuses unsafe file names', async () => {
    const store = createMemoryMediaStore();
    await expect(store.create('../escape')).rejects.toThrow();
  });
});
