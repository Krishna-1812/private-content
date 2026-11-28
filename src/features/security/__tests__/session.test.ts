import { generateVaultKey, deriveSubkeys } from '../crypto/vaultKeys';
import { useSession } from '../session';
import type { VaultSession } from '../vaultService';

function fakeSession(): VaultSession {
  const vaultKey = generateVaultKey();
  return {
    vaultId: 'v',
    vaultKey,
    keys: deriveSubkeys(vaultKey),
    header: {} as VaultSession['header'],
  };
}

describe('session store', () => {
  beforeEach(() => useSession.setState({ status: 'locked', session: null, pendingRecovery: null }));

  it('keeps keys intact when a recovery session becomes the active session (regression)', () => {
    const recovered = fakeSession();
    const rePinned = { ...recovered, header: { ...recovered.header } }; // shares key buffers
    useSession.getState().setPendingRecovery(recovered);
    useSession.getState().unlock(rePinned);
    expect(useSession.getState().status).toBe('unlocked');
    expect(rePinned.vaultKey.some((b) => b !== 0)).toBe(true);
    expect(rePinned.keys.meta.some((b) => b !== 0)).toBe(true);
  });

  it('wipes key material from memory on lock', () => {
    const s = fakeSession();
    useSession.getState().unlock(s);
    const epoch = useSession.getState().lockEpoch;
    useSession.getState().lock();
    expect(useSession.getState().status).toBe('locked');
    expect(useSession.getState().session).toBeNull();
    expect(useSession.getState().lockEpoch).toBe(epoch + 1);
    expect(s.vaultKey.every((b) => b === 0)).toBe(true);
    expect(s.keys.records.every((b) => b === 0)).toBe(true);
  });

  it('wipes an abandoned recovery session on lock', () => {
    const pending = fakeSession();
    useSession.getState().setPendingRecovery(pending);
    useSession.getState().lock();
    expect(pending.vaultKey.every((b) => b === 0)).toBe(true);
  });
});
