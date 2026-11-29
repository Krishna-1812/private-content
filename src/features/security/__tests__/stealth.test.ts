import { createRepository } from '@/features/vault/repository';

import { KV_KEYS, createMemorySecureKV } from '../adapters/secureKV';
import { createMemoryVaultDb } from '../adapters/vaultDb';
import { utf8 } from '../crypto/bytes';
import type { ScryptParams } from '../crypto/kdf';
import { generateRecoveryPhrase } from '../crypto/recovery';
import { generateBoxKeyPair, openSealedBox, sealToPublicKey } from '../crypto/sealedBox';
import { PinInUseError, VaultService, endSession } from '../vaultService';

const FAST: ScryptParams = { alg: 'scrypt', logN: 8, r: 8, p: 1 };

async function setup() {
  let clock = 1_700_000_000_000;
  const kv = createMemorySecureKV();
  const db = createMemoryVaultDb();
  const service = new VaultService(kv, db, { kdf: FAST, now: () => clock });
  const session = await service.createVault({
    pin: '482916',
    recoveryWords: generateRecoveryPhrase(),
    enableBiometrics: false,
  });
  return { kv, db, service, session, advance: (ms: number) => (clock += ms) };
}

describe('sealed box', () => {
  it('opens only with the matching secret key and context', () => {
    const a = generateBoxKeyPair();
    const b = generateBoxKeyPair();
    const box = sealToPublicKey(a.publicKey, utf8.encode('3 wrong PINs'), 'log|v1');
    expect(utf8.decode(openSealedBox(a.secretKey, box, 'log|v1'))).toBe('3 wrong PINs');
    expect(() => openSealedBox(b.secretKey, box, 'log|v1')).toThrow();
    expect(() => openSealedBox(a.secretKey, box, 'log|v2')).toThrow();
  });
});

describe('decoy vault', () => {
  it('opens a separate, empty vault with the decoy PIN', async () => {
    const { db, service, session } = await setup();
    await createRepository(db, session).put({ type: 'note', data: { title: 'real secret' } });
    await service.createDecoy(session, '111222');
    expect(await service.hasDecoy()).toBe(true);

    const real = await service.unlockWithPin('482916');
    const fake = await service.unlockWithPin('111222');
    expect(real.ok && !real.session.decoy).toBe(true);
    expect(fake.ok && fake.session.decoy).toBe(true);
    if (!fake.ok || !real.ok) return;
    expect(fake.session.vaultId).not.toBe(real.session.vaultId);
    expect(await createRepository(db, fake.session).list()).toEqual([]);
    expect(await createRepository(db, real.session).list()).toHaveLength(1);
    // The decoy has its own Recovery Kit to show.
    expect(await service.getRecoveryPhrase(fake.session)).toHaveLength(12);
  });

  it('refuses a decoy PIN equal to the real one, and PIN changes that would collide', async () => {
    const { service, session } = await setup();
    await expect(service.createDecoy(session, '482916')).rejects.toThrow(PinInUseError);
    await service.createDecoy(session, '111222');
    await expect(service.changePin(session, '111222')).rejects.toThrow(PinInUseError);
    const fake = await service.unlockWithPin('111222');
    if (!fake.ok) throw new Error('decoy should open');
    await expect(service.changePin(fake.session, '482916')).rejects.toThrow(PinInUseError);
    // Changing either PIN keeps both vaults reachable.
    await service.changePin(fake.session, '333444');
    expect((await service.unlockWithPin('333444')).ok).toBe(true);
    expect((await service.unlockWithPin('482916')).ok).toBe(true);
  });

  it("can't change Face ID from the decoy", async () => {
    const { kv, service, session } = await setup();
    await service.setBiometrics(session, true);
    await service.createDecoy(session, '111222');
    const fake = await service.unlockWithPin('111222');
    if (!fake.ok) throw new Error();
    await service.setBiometrics(fake.session, false);
    expect((await service.getPrefs()).biometricsEnabled).toBe(true);
    expect(await kv.getBiometric(KV_KEYS.biometricVaultKey, 'x')).toBeTruthy();
  });

  it('can be removed', async () => {
    const { service, session } = await setup();
    await service.createDecoy(session, '111222');
    expect(await service.removeDecoy()).toBeTruthy();
    expect(await service.hasDecoy()).toBe(false);
    expect((await service.unlockWithPin('111222')).ok).toBe(false);
  });
});

describe('erase after wrong PINs', () => {
  it('wipes every vault and key at the limit', async () => {
    const { kv, db, service, advance } = await setup();
    await service.setPrefs({ wipeAfter: 10 });
    let last;
    for (let i = 0; i < 10; i++) {
      advance(2 * 3600_000); // wait out each lockout
      last = await service.unlockWithPin('000000');
    }
    expect(last).toEqual({ ok: false, reason: 'wiped' });
    expect(await db.listVaults()).toEqual([]);
    expect(await kv.get(KV_KEYS.deviceSecret)).toBeNull();
    expect(await service.getStatus()).toBe('needsSetup');
  });

  it('reports earlier failures on the next good unlock', async () => {
    const { service } = await setup();
    await service.unlockWithPin('000000');
    await service.unlockWithPin('000001');
    const r = await service.unlockWithPin('482916');
    expect(r.ok && r.failedBefore).toBe(2);
  });
});

describe('activity log', () => {
  it('records events while locked that only the real vault can read', async () => {
    const { db, service, session } = await setup();
    expect(await service.appendLog({ type: 'failedPin' })).toBe(false); // not set up yet
    await service.ensureLogKeys(session);
    endSession(session);

    // Locked: write a failed attempt and an intruder photo.
    const photo = await service.storeIntruderPhoto(utf8.encode('JPEG-BYTES'));
    expect(await service.appendLog({ type: 'failedPin', detail: '1', photo: photo! })).toBe(true);
    for (const raw of await db.rawDump!())
      expect(Buffer.from(raw).toString('latin1')).not.toContain('failedPin');

    const r = await service.unlockWithPin('482916');
    if (!r.ok) throw new Error();
    const log = await service.readLog(r.session);
    expect(log.map((e) => e.type)).toEqual(['failedPin']);
    expect(utf8.decode((await service.readIntruderPhoto(r.session, log[0]!.photo!))!)).toBe('JPEG-BYTES');

    await service.createDecoy(r.session, '111222');
    const fake = await service.unlockWithPin('111222');
    if (!fake.ok) throw new Error();
    expect(await service.readLog(fake.session)).toEqual([]);

    await service.deleteLogEntry(r.session, log[0]!);
    expect(await service.readLog(r.session)).toEqual([]);
  });

  it('drops intruder photos that no entry refers to', async () => {
    const { db, service, session } = await setup();
    await service.ensureLogKeys(session);
    const kept = await service.storeIntruderPhoto(utf8.encode('A'));
    await service.appendLog({ type: 'failedPin', photo: kept! });
    await service.storeIntruderPhoto(utf8.encode('B')); // its log entry never landed
    expect(await db.listMeta(session.vaultId, 'intruder:')).toHaveLength(2);
    await service.readLog(session);
    expect(await db.listMeta(session.vaultId, 'intruder:')).toEqual([`intruder:${kept}`]);
  });

  it('returns the replaced decoy so its files can be cleared', async () => {
    const { service, session } = await setup();
    expect(await service.createDecoy(session, '111222')).toBeNull();
    const first = (await service.unlockWithPin('111222')) as { ok: true; session: { vaultId: string } };
    expect(await service.createDecoy(session, '333444')).toBe(first.session.vaultId);
  });
});
