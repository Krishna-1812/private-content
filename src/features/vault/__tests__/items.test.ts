import { createMemoryVaultDb } from '@/features/security/adapters/vaultDb';
import { deriveSubkeys, generateVaultKey } from '@/features/security/crypto/vaultKeys';
import { useSession } from '@/features/security/session';
import type { VaultSession } from '@/features/security/vaultService';

import { useItems, wireItemsToSession } from '../items';

const mockDb = createMemoryVaultDb();

jest.mock('@/features/security/session', () => {
  const actual = jest.requireActual('@/features/security/session');
  return { ...actual, getVault: async () => ({ db: mockDb, service: {} }) };
});

const sessionFor = (key: Uint8Array): VaultSession => {
  const vaultKey = new Uint8Array(key);
  return { vaultId: 'v1', vaultKey, keys: deriveSubkeys(vaultKey), header: {} as VaultSession['header'] };
};

const settle = () => new Promise((r) => setTimeout(r, 0));

describe('decrypted item cache', () => {
  const masterKey = generateVaultKey();

  beforeAll(() => {
    useSession.setState({ status: 'locked', session: null, pendingRecovery: null });
    wireItemsToSession();
  });

  it('loads on unlock, drops everything on lock, reloads on the next unlock', async () => {
    useSession.getState().unlock(sessionFor(masterKey));
    await settle();
    expect(useItems.getState().status).toBe('ready');

    await useItems.getState().put({ type: 'card', data: { number: '4242424242424242' } });
    expect(useItems.getState().items).toHaveLength(1);

    useSession.getState().lock();
    expect(useItems.getState().status).toBe('idle');
    expect(useItems.getState().items).toEqual([]);

    useSession.getState().unlock(sessionFor(masterKey));
    await settle();
    await settle();
    expect(useItems.getState().items.map((i) => (i.data as { number: string }).number)).toEqual([
      '4242424242424242',
    ]);
  });

  it('refuses to write while the vault is locked', async () => {
    useSession.getState().lock();
    await expect(useItems.getState().put({ type: 'card', data: {} })).rejects.toThrow('locked');
  });
});
