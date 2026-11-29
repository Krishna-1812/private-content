import { randomBytes } from '@/features/security/crypto/random';

import {
  adminFingerprint,
  createAdminKeys,
  deriveAccountKeys,
  openAdminKey,
  openAdminSlot,
  openCloudSlot,
  sealAdminSlot,
  sealCloudSlot,
} from '../keys';

const FAST = { alg: 'scrypt' as const, logN: 4, r: 8, p: 1 };

describe('cloud copy keys', () => {
  it('derives the same keys for the same account, case-insensitively, and keeps auth and wrap apart', async () => {
    const a = await deriveAccountKeys('Asha', 'correct horse battery', FAST);
    const b = await deriveAccountKeys(' asha ', 'correct horse battery', FAST);
    const c = await deriveAccountKeys('asha', 'wrong password!!', FAST);
    expect(a.authKey).toEqual(b.authKey);
    expect(a.wrapKey).toEqual(b.wrapKey);
    expect(a.authKey).not.toEqual(a.wrapKey);
    expect(c.authKey).not.toEqual(a.authKey);
  });

  it('the cloud slot opens only with the friend’s password key and the right vault', async () => {
    const vaultKey = randomBytes(32);
    const { wrapKey } = await deriveAccountKeys('asha', 'correct horse battery', FAST);
    const slot = sealCloudSlot(wrapKey, vaultKey, 'v1');
    expect(openCloudSlot(wrapKey, slot, 'v1')).toEqual(vaultKey);
    const wrong = await deriveAccountKeys('asha', 'wrong password!!', FAST);
    expect(() => openCloudSlot(wrong.wrapKey, slot, 'v1')).toThrow();
    expect(() => openCloudSlot(wrapKey, slot, 'v2')).toThrow();
  });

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
