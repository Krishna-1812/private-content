import { createMemoryMediaStore } from '@/features/media/mediaStore';
import { jsCipher, setChunkCipher } from '@/features/media/cipher';
import { createMemoryVaultDb } from '@/features/security/adapters/vaultDb';
import { utf8 } from '@/features/security/crypto/bytes';
import { deriveSubkeys, generateVaultKey } from '@/features/security/crypto/vaultKeys';
import { useSession } from '@/features/security/session';
import type { VaultSession } from '@/features/security/vaultService';
import { useItems, wireItemsToSession } from '@/features/vault/items';

import { decryptToSink } from '@/features/media/fileCrypto';

import {
  addToAlbum,
  deletePhotos,
  moveToAlbum,
  purgeExpiredTrash,
  removeFromAlbum,
  restorePhotos,
  trashPhotos,
} from '../library';
import { selectPhotos, selectTrash } from '../model';
import { clearPhotoCache, loadPhotoUri } from '../photoCache';
import { useImport } from '../importer';
import type { PickedPhoto } from '../picker';

const mockDb = createMemoryVaultDb();
const mockStore = createMemoryMediaStore();
const mockFiles = new Map<string, Uint8Array>();

jest.mock('@/features/security/session', () => {
  const actual = jest.requireActual('@/features/security/session');
  return { ...actual, getVault: async () => ({ db: mockDb, service: {} }) };
});
jest.mock('@/features/media/mediaStore', () => {
  const actual = jest.requireActual('@/features/media/mediaStore');
  return { ...actual, getMediaStore: async () => mockStore };
});
jest.mock('@/features/media/sources', () => {
  const { bytesReader } = jest.requireActual('@/features/media/fileCrypto');
  return {
    openSource: async (uri: string) => {
      const bytes = mockFiles.get(uri);
      if (!bytes) throw new Error('missing source');
      return bytesReader(bytes);
    },
    deletePlaintext: (uri: string) => mockFiles.delete(uri),
    sweepPlaintextCaches: () => {},
  };
});
jest.mock('../renditions', () => {
  const actual = jest.requireActual('../renditions');
  class FakeImage {
    width = 4000;
    height = 3000;
    static async load() {
      return new FakeImage();
    }
    async render(size: { width: number; height: number }, _q: number, base64 = false) {
      const uri = `tmp-${size.width}`;
      const bytes = new TextEncoder().encode(`RENDITION-${size.width}`);
      mockFiles.set(uri, bytes);
      return {
        uri,
        width: size.width,
        height: size.height,
        base64: base64 ? Buffer.from(bytes).toString('base64') : undefined,
      };
    }
    release() {}
  }
  return { ...actual, DecodedImage: FakeImage };
});

jest.mock('../videoPoster', () => ({
  makeVideoPoster: async () => {
    mockFiles.set('poster', new TextEncoder().encode('POSTER-FRAME'));
    return { uri: 'poster', width: 1920, height: 1080 };
  },
}));

const session = (): VaultSession => {
  const vaultKey = generateVaultKey();
  return { vaultId: 'v1', vaultKey, keys: deriveSubkeys(vaultKey), header: {} as VaultSession['header'] };
};
const settle = () => new Promise((r) => setTimeout(r, 0));

const pick = (n: number): PickedPhoto => {
  const uri = `picked-${n}`;
  mockFiles.set(uri, utf8.encode(`SECRET-PHOTO-${n} `.repeat(50)));
  return {
    kind: 'image',
    uri,
    width: 4000,
    height: 3000,
    mime: 'image/heic',
    size: null,
    name: `IMG_${n}.HEIC`,
    assetId: `asset-${n}`,
    exif: null,
  };
};

beforeAll(async () => {
  setChunkCipher(jsCipher);
  wireItemsToSession();
  useSession.getState().unlock(session());
  await settle();
});

it('imports photos encrypted, cleans up plaintext, and offers the originals', async () => {
  await useImport.getState().start([pick(1), pick(2)], null);
  const s = useImport.getState();
  expect(s).toMatchObject({
    phase: 'done',
    done: 2,
    failed: 0,
    originals: ['asset-1', 'asset-2'],
    stopped: null,
  });

  const photos = selectPhotos(useItems.getState().items);
  expect(photos).toHaveLength(2);
  expect(photos[0]!.data.display.file).not.toBe(photos[0]!.data.original.file);
  expect(photos[0]!.data.thumb).toMatchObject({ width: 480, height: 360, mime: 'image/jpeg' });
  // Original + viewer copy + thumbnail per photo, all ciphertext.
  expect(await mockStore.list()).toHaveLength(6);
  for (const raw of mockStore.rawDump!()) {
    const text = Buffer.from(raw).toString('latin1');
    expect(text).not.toContain('SECRET-PHOTO');
    expect(text).not.toContain('RENDITION');
  }
  // Every plaintext temp file is gone.
  expect(mockFiles.size).toBe(0);

  clearPhotoCache();
  const thumb = await loadPhotoUri(photos[0]!, 'thumb');
  expect(Buffer.from(thumb.split(',')[1]!, 'base64').toString()).toBe('RENDITION-480');
});

it('deletes photos and their files', async () => {
  await deletePhotos(selectPhotos(useItems.getState().items));
  expect(selectPhotos(useItems.getState().items)).toEqual([]);
  expect(await mockStore.list()).toEqual([]);
});

it('counts a bad photo as failed and keeps going', async () => {
  const broken: PickedPhoto = { ...pick(9), uri: 'does-not-exist' };
  mockFiles.delete('picked-9');
  await useImport.getState().start([broken, pick(3)], 'album-1');
  expect(useImport.getState()).toMatchObject({ done: 1, failed: 1 });
  const [p] = selectPhotos(useItems.getState().items);
  expect(p!.data.albumIds).toEqual(['album-1']);
  expect(await mockStore.list()).toHaveLength(3);
});

it('stops when the vault locks and never leaves half a photo behind', async () => {
  useImport.getState().reset();
  const before = (await mockStore.list()).length;
  const run = useImport.getState().start([pick(4), pick(5)], null);
  useSession.getState().lock();
  await run;
  expect(useImport.getState().stopped).toBe('locked');
  expect(await mockStore.list()).toHaveLength(before);
  expect(mockFiles.size).toBe(0);
});

describe('videos, queue, trash and albums', () => {
  const pickVideo = (n: number): PickedPhoto => {
    const uri = `video-${n}`;
    mockFiles.set(uri, utf8.encode(`SECRET-VIDEO-${n} `.repeat(4000)));
    return {
      kind: 'video',
      uri,
      width: 0,
      height: 0,
      mime: 'video/quicktime',
      size: null,
      name: `IMG_${n}.MOV`,
      assetId: null,
      exif: null,
      durationMs: 12_000,
    };
  };

  beforeAll(async () => {
    useImport.getState().reset();
    useSession.getState().unlock(session());
    await settle();
    await settle();
  });

  it('imports a video with a poster and streams it back out', async () => {
    await useImport.getState().start([pickVideo(1)], null);
    const video = selectPhotos(useItems.getState().items).find((p) => p.data.kind === 'video')!;
    expect(video.data).toMatchObject({
      durationMs: 12_000,
      original: { width: 1920, height: 1080, mime: 'video/quicktime' },
    });
    expect(video.data.display.file).not.toBe(video.data.original.file);
    const chunks: Uint8Array[] = [];
    const { b64 } = jest.requireActual('@/features/security/crypto/bytes');
    await decryptToSink(
      {
        store: mockStore,
        name: video.data.original.file,
        fileId: video.data.original.file,
        key: b64.decode(video.data.key),
      },
      async (b) => void chunks.push(b),
    );
    expect(Buffer.concat(chunks).toString()).toBe('SECRET-VIDEO-1 '.repeat(4000));
    for (const raw of mockStore.rawDump!())
      expect(Buffer.from(raw).toString('latin1')).not.toContain('SECRET-VIDEO');
    expect(mockFiles.size).toBe(0);
  });

  it('adds new shots to a running import', async () => {
    useImport.getState().reset();
    const run = useImport.getState().start([pick(20)], null);
    void useImport.getState().start([pick(21), pick(22)], null);
    expect(useImport.getState().total).toBe(3);
    await run;
    expect(useImport.getState()).toMatchObject({ phase: 'done', done: 3, failed: 0 });
  });

  it('moves items through Trash, restores them and erases them after 30 days', async () => {
    const [a, b] = selectPhotos(useItems.getState().items);
    await trashPhotos([a!], Date.now() - 31 * 24 * 3600 * 1000);
    await trashPhotos([b!]);
    expect(
      selectTrash(useItems.getState().items)
        .map((p) => p.id)
        .sort(),
    ).toEqual([a!.id, b!.id].sort());
    await restorePhotos([selectTrash(useItems.getState().items).find((p) => p.id === b!.id)!]);
    expect(selectTrash(useItems.getState().items).map((p) => p.id)).toEqual([a!.id]);
    const filesBefore = (await mockStore.list()).length;
    expect(await purgeExpiredTrash()).toBe(1);
    expect(selectTrash(useItems.getState().items)).toEqual([]);
    expect((await mockStore.list()).length).toBeLessThan(filesBefore);
  });

  it('adds, moves and removes album membership', async () => {
    const [p] = selectPhotos(useItems.getState().items);
    await addToAlbum([p!], 'x');
    const fresh = () => selectPhotos(useItems.getState().items).find((i) => i.id === p!.id)!;
    expect(fresh().data.albumIds).toContain('x');
    await moveToAlbum([fresh()], 'x', 'y');
    expect(fresh().data.albumIds).toContain('y');
    expect(fresh().data.albumIds).not.toContain('x');
    await removeFromAlbum([fresh()], 'y');
    expect(fresh().data.albumIds).not.toContain('y');
  });
});
