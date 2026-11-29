import { jsCipher, setChunkCipher } from '@/features/media/cipher';
import { bytesReader, decryptFromStore, encryptToStore } from '@/features/media/fileCrypto';
import { createMemoryMediaStore, type MediaStore } from '@/features/media/mediaStore';
import { createMemorySecureKV } from '@/features/security/adapters/secureKV';
import { createMemoryVaultDb } from '@/features/security/adapters/vaultDb';
import { concatBytes, utf8 } from '@/features/security/crypto/bytes';
import type { ScryptParams } from '@/features/security/crypto/kdf';
import { randomBytes } from '@/features/security/crypto/random';
import { generateRecoveryPhrase } from '@/features/security/crypto/recovery';
import { DecryptionError } from '@/features/security/crypto/aead';
import { VaultService, type VaultSession } from '@/features/security/vaultService';
import { createRepository } from '@/features/vault/repository';

import {
  WrongRecoveryKitError,
  importBackup,
  inspectBackup,
  openBackup,
  verifyBackup,
  writeBackup,
} from '../backup';
import { BackupFormatError, bytesSource, encodePreamble, readPreamble } from '../format';

beforeAll(() => setChunkCipher(jsCipher));

const FAST: ScryptParams = { alg: 'scrypt', logN: 8, r: 8, p: 1 };
const CHUNK = 1000; // small, so everything spans many chunks

async function vault(words = generateRecoveryPhrase()) {
  const kv = createMemorySecureKV();
  const db = createMemoryVaultDb();
  const service = new VaultService(kv, db, { kdf: FAST });
  const session = await service.createVault({ pin: '482916', recoveryWords: words, enableBiometrics: false });
  return { kv, db, service, session, words };
}

async function makeBackup(
  v: Awaited<ReturnType<typeof vault>>,
  media: MediaStore,
  session: VaultSession = v.session,
) {
  const parts: Uint8Array[] = [];
  const summary = await writeBackup({
    session,
    db: v.db,
    media,
    prefs: { ...(await v.service.getPrefs()), autoLockMs: 60_000, biometricsEnabled: true },
    sink: { write: async (b) => void parts.push(b.slice()) },
    appVersion: '1.0.0',
    now: 1_750_000_000_000,
    chunkSize: CHUNK,
  });
  return { bytes: concatBytes(...parts), summary };
}

async function seed(v: Awaited<ReturnType<typeof vault>>) {
  const repo = createRepository(v.db, v.session);
  await repo.put({ type: 'note', data: { title: 'Goa trip', body: 'Locker code 4471' } });
  await repo.put({ type: 'card', data: { number: '4111111111111111', name: 'Asha Rao' } });
  await v.db.setMeta(v.session.vaultId, 'recents', randomBytes(40));
  await v.service.ensureLogKeys(v.session);
  await v.service.appendLog({ type: 'failedPin', detail: '2' });
  const media = createMemoryMediaStore();
  const photoKey = randomBytes(32);
  const photo = randomBytes(5321);
  await encryptToStore({
    store: media,
    name: 'p1.hsf',
    fileId: 'p1',
    key: photoKey,
    source: bytesReader(photo),
    chunkSize: 700,
  });
  return { media, photo, photoKey };
}

describe('.mywallet backup', () => {
  it('restores everything on a new phone with the Recovery Kit', async () => {
    const v = await vault();
    const { media, photo, photoKey } = await seed(v);
    const { bytes, summary } = await makeBackup(v, media);
    expect(summary).toMatchObject({ items: 2, files: 1 });
    expect((await inspectBackup(bytesSource(bytes))).createdAt).toBe(1_750_000_000_000);

    // A new phone: empty storage.
    const kv2 = createMemorySecureKV();
    const db2 = createMemoryVaultDb();
    const media2 = createMemoryMediaStore();
    const service2 = new VaultService(kv2, db2, { kdf: FAST });
    const opened = await openBackup(bytesSource(bytes), v.words);
    expect(await verifyBackup(opened)).toEqual({ items: 2, files: 1 });
    expect(await db2.listVaults()).toEqual([]); // verifying writes nothing
    const { prefs } = await importBackup(opened, { db: db2, media: async () => media2 });
    expect(prefs.autoLockMs).toBe(60_000);
    expect('biometricsEnabled' in prefs).toBe(false);

    const recovered = await service2.unlockWithRecovery(v.words);
    expect(recovered?.vaultId).toBe(v.session.vaultId);
    const items = await createRepository(db2, recovered!).list();
    expect(items.map((i) => (i.data as { title?: string }).title ?? null)).toContain('Goa trip');
    expect(items).toHaveLength(2);

    // Choose a PIN for this phone, then it opens like any vault.
    await service2.changePin(recovered!, '615203');
    const r = await service2.unlockWithPin('615203');
    expect(r.ok).toBe(true);

    // Files come back byte for byte.
    const back = await decryptFromStore({ store: media2, name: 'p1.hsf', fileId: 'p1', key: photoKey });
    expect(back).toEqual(photo);

    // The old phone's activity log isn't carried over.
    expect(await db2.listMeta(v.session.vaultId, 'log')).toEqual([]);
    expect(await db2.getMeta(v.session.vaultId, 'recents')).not.toBeNull();
  });

  it('never contains readable vault data', async () => {
    const v = await vault();
    const { media } = await seed(v);
    const { bytes } = await makeBackup(v, media);
    const text = Buffer.from(bytes).toString('latin1');
    for (const secret of ['Goa trip', '4111111111111111', 'Asha', 'note', 'card', 'recents', 'p1.hsf'])
      expect(text).not.toContain(secret);
  });

  it('refuses the wrong Recovery Kit', async () => {
    const v = await vault();
    const { media } = await seed(v);
    const { bytes } = await makeBackup(v, media);
    await expect(openBackup(bytesSource(bytes), generateRecoveryPhrase())).rejects.toBeInstanceOf(
      WrongRecoveryKitError,
    );
  });

  it('detects tampering, truncation, reordering and edited details', async () => {
    const v = await vault();
    const { media } = await seed(v);
    const { bytes } = await makeBackup(v, media);
    const { start } = await readPreamble(bytesSource(bytes));
    const sealed = CHUNK + 28;
    const fails = async (b: Uint8Array) => {
      const opened = await openBackup(bytesSource(b), v.words);
      await expect(verifyBackup(opened)).rejects.toThrow();
    };

    const flipped = bytes.slice();
    flipped[start + sealed + 40]! ^= 1;
    await fails(flipped);

    await fails(bytes.slice(0, bytes.length - 5)); // cut short
    await fails(bytes.slice(0, start + sealed * 2)); // whole chunks missing at the end

    const swapped = bytes.slice();
    swapped.set(bytes.subarray(start + sealed, start + sealed * 2), start);
    swapped.set(bytes.subarray(start, start + sealed), start + sealed);
    await fails(swapped);

    const dropped = concatBytes(bytes.subarray(0, start + sealed), bytes.subarray(start + sealed * 2));
    await fails(dropped);

    // Editing the readable preamble (e.g. the date) breaks every chunk.
    const { preamble } = await readPreamble(bytesSource(bytes));
    const edited = concatBytes(
      encodePreamble({ ...preamble, createdAt: preamble.createdAt + 1 }),
      bytes.subarray(start),
    );
    const opened = await openBackup(bytesSource(edited), v.words);
    await expect(verifyBackup(opened)).rejects.toBeInstanceOf(DecryptionError);
  });

  it('rejects files that are not My Wallet backups', async () => {
    await expect(inspectBackup(bytesSource(utf8.encode('hello world, not a backup')))).rejects.toBeInstanceOf(
      BackupFormatError,
    );
    await expect(inspectBackup(bytesSource(new Uint8Array(3)))).rejects.toBeInstanceOf(BackupFormatError);
  });

  it('restores a decoy-vault backup as an ordinary vault', async () => {
    const v = await vault();
    await v.service.createDecoy(v.session, '735190');
    const decoy = await v.service.unlockWithPin('735190');
    if (!decoy.ok) throw new Error();
    expect(decoy.session.decoy).toBe(true);
    const { bytes } = await makeBackup(v, createMemoryMediaStore(), decoy.session);
    const db2 = createMemoryVaultDb();
    const words = (await v.service.getRecoveryPhrase(decoy.session))!;
    const opened = await openBackup(bytesSource(bytes), words);
    const { header } = await importBackup(opened, { db: db2, media: async () => createMemoryMediaStore() });
    expect(header.role).toBeUndefined();
  });
});
