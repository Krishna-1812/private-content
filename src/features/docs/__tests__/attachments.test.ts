import { jsCipher, setChunkCipher } from '@/features/media/cipher';
import { decryptFromStore } from '@/features/media/fileCrypto';
import { createMemoryMediaStore } from '@/features/media/mediaStore';
import { createMemoryVaultDb } from '@/features/security/adapters/vaultDb';
import { b64, utf8 } from '@/features/security/crypto/bytes';
import { deriveSubkeys, generateVaultKey } from '@/features/security/crypto/vaultKeys';
import { useSession } from '@/features/security/session';
import type { VaultSession } from '@/features/security/vaultService';
import { useItems, wireItemsToSession } from '@/features/vault/items';

import { attachmentFiles, encryptAttachment } from '../attachments';
import { collectOrphanFiles, deleteDoc, saveDoc } from '../library';
import { emptyDoc, selectDocs } from '../model';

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
    openSource: async (uri: string) => bytesReader(mockFiles.get(uri)!),
    deletePlaintext: (uri: string) => mockFiles.delete(uri),
    sweepPlaintextCaches: () => {},
  };
});
jest.mock('@/features/photos/renditions', () => {
  const actual = jest.requireActual('@/features/photos/renditions');
  class FakeImage {
    width = 3000;
    height = 2000;
    static async load() {
      return new FakeImage();
    }
    async render(size: { width: number; height: number }, _q: number, base64 = false) {
      const uri = `tmp-${size.width}`;
      const bytes = new TextEncoder().encode(`RENDER-${size.width}`);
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

const session = (): VaultSession => {
  const vaultKey = generateVaultKey();
  return { vaultId: 'v1', vaultKey, keys: deriveSubkeys(vaultKey), header: {} as VaultSession['header'] };
};
const settle = () => new Promise((r) => setTimeout(r, 0));

beforeAll(async () => {
  setChunkCipher(jsCipher);
  wireItemsToSession();
  useSession.getState().unlock(session());
  await settle();
});

it('encrypts scans and PDFs, and cleans up when documents change', async () => {
  const scan = await encryptAttachment(
    { kind: 'image', base64: Buffer.from('PASSPORT-SCAN-BYTES').toString('base64') },
    'front',
  );
  mockFiles.set('picked.pdf', utf8.encode('%PDF-1.7 SECRET POLICY'));
  const pdf = await encryptAttachment({ kind: 'pdf', uri: 'picked.pdf', name: 'policy.pdf' }, 'page');

  expect(scan).toMatchObject({ kind: 'image', side: 'front', original: { width: 3000, height: 2000 } });
  expect(pdf).toMatchObject({ kind: 'pdf', display: null, thumb: null, name: 'policy.pdf' });
  expect(mockFiles.size).toBe(0); // the picked PDF copy and renders are gone
  for (const raw of mockStore.rawDump!()) {
    const text = Buffer.from(raw).toString('latin1');
    expect(text).not.toContain('PASSPORT-SCAN');
    expect(text).not.toContain('SECRET POLICY');
  }
  const back = await decryptFromStore({
    store: mockStore,
    name: pdf.original.file,
    fileId: pdf.original.file,
    key: b64.decode(pdf.key),
  });
  expect(Buffer.from(back).toString()).toBe('%PDF-1.7 SECRET POLICY');

  const doc = await saveDoc({
    ...emptyDoc('passport'),
    fields: { number: 'k1234567' },
    attachments: [scan, pdf],
  });
  expect(selectDocs(useItems.getState().items)[0]!.data.fields.number).toBe('K1234567');

  // Removing the PDF from the document erases its file.
  const files = () => mockStore.list();
  await saveDoc({ ...doc.data, attachments: [scan] }, doc);
  expect((await files()).sort()).toEqual(attachmentFiles(scan).sort());

  // An attachment added but never saved is collected as an orphan on the next unlock.
  const stray = await encryptAttachment(
    { kind: 'image', base64: Buffer.from('x').toString('base64') },
    'back',
  );
  expect(await collectOrphanFiles()).toBe(attachmentFiles(stray).length);

  await deleteDoc(selectDocs(useItems.getState().items)[0]!);
  expect(await files()).toEqual([]);
});
