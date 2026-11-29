import { randomBytes } from '@/features/security/crypto/random';

import { adminFingerprint, createAdminKeys, openAdminKey, openAdminSlot, sealAdminSlot } from '../keys';

const FAST = { alg: 'scrypt' as const, logN: 4, r: 8, p: 1 };

describe('cloud copy keys', () => {
  it('only the admin password opens the admin key, and only the admin key opens admin slots', async () => {
    const admin = await createAdminKeys('a long admin password', FAST);
    const vaultKey = randomBytes(32);
    const slot = sealAdminSlot(admin.publicKey, vaultKey, 'v1');

    const opened = await openAdminKey('a long admin password', admin.kdf, admin.wrappedPrivateKey);
    expect(opened.authKey).toEqual(admin.authKey);
    expect(openAdminSlot(opened.secretKey, slot, 'v1')).toEqual(vaultKey);
    await expect(openAdminKey('not the password', admin.kdf, admin.wrappedPrivateKey)).rejects.toThrow();

    const other = await createAdminKeys('another admin password', FAST);
    expect(() => openAdminSlot(other.secretKey, slot, 'v1')).toThrow();
    expect(adminFingerprint(admin.publicKey)).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
  });
});
