import { createPersistentMediaStore } from '@/features/media/mediaStore';
import { createPersistentSecureKV } from '@/features/security/adapters/secureKV';
import { createPersistentVaultDb, type StoredItem } from '@/features/security/adapters/vaultDb';
import { memoryBackend } from '@/lib/webStorage';

/** The web app's storage must survive a reload: reopen over the same backends. */
describe('web app storage', () => {
  const stores = () => ({
    vaults: memoryBackend<string>(),
    meta: memoryBackend<Uint8Array>(),
    items: memoryBackend<StoredItem>(),
  });

  it('keeps vaults, meta and items across reopen, and deletes them with the vault', async () => {
    const backends = stores();
    const db = await createPersistentVaultDb(backends);
    await db.saveVault('v1', 'header-1');
    await db.setMeta('v1', 'log|001', new Uint8Array([1, 2]));
    await db.setMeta('v1', 'log|002', new Uint8Array([3]));
    await db.putItem('v1', { id: 'a', blob: new Uint8Array([9]), createdAt: 1, updatedAt: 1 });
    await db.saveVault('v2', 'header-2');
    await db.putItem('v2', { id: 'b', blob: new Uint8Array([8]), createdAt: 2, updatedAt: 2 });

    const again = await createPersistentVaultDb(backends);
    expect(await again.listVaults()).toEqual([
      { id: 'v1', header: 'header-1' },
      { id: 'v2', header: 'header-2' },
    ]);
    expect(await again.listMeta('v1', 'log|')).toEqual(['log|001', 'log|002']);
    expect((await again.listItems('v1')).map((i) => i.id)).toEqual(['a']);

    await again.deleteVault('v1');
    const third = await createPersistentVaultDb(backends);
    expect((await third.listVaults()).map((v) => v.id)).toEqual(['v2']);
    expect(await third.listMeta('v1', '')).toEqual([]);
    expect([...backends.items.map.keys()]).toEqual(['v2|b']);
  });

  it('keeps small secrets across reopen', async () => {
    const backend = memoryBackend<string>();
    const kv = createPersistentSecureKV(backend);
    await kv.set('k', 'v');
    await kv.setBiometric('b', 'w');
    const again = createPersistentSecureKV(backend);
    expect(await again.get('k')).toBe('v');
    expect(await again.getBiometric('b', 'prompt')).toBe('w');
    await again.remove('k');
    expect(await createPersistentSecureKV(backend).get('k')).toBeNull();
  });

  it('keeps each vault’s media separate and clears only its own', async () => {
    const backend = memoryBackend<Uint8Array>();
    const a = createPersistentMediaStore('va', backend);
    const b = createPersistentMediaStore('vb', backend);
    const w = await a.create('one.bin');
    await w.write(new Uint8Array([1, 2, 3]));
    await w.write(new Uint8Array([4]));
    expect(await w.commit()).toBe(4);
    const wb = await b.create('two.bin');
    await wb.write(new Uint8Array([7]));
    await wb.commit();

    const reopened = createPersistentMediaStore('va', backend);
    expect(await reopened.list()).toEqual(['one.bin']);
    const r = await reopened.open('one.bin');
    expect([...(await r.read(1, 2))]).toEqual([2, 3]);
    expect(await reopened.usage()).toBe(4);
    await reopened.clear();
    expect(await reopened.list()).toEqual([]);
    expect(await b.list()).toEqual(['two.bin']);
    await expect(reopened.open('one.bin')).rejects.toThrow('not found');
  });
});
