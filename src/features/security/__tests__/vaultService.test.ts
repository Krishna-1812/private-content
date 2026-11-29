import { createRepository } from '@/features/vault/repository';

import { KV_KEYS, createMemorySecureKV } from '../adapters/secureKV';
import { createMemoryVaultDb } from '../adapters/vaultDb';
import { b64, bytesEqual, utf8 } from '../crypto/bytes';
import type { ScryptParams } from '../crypto/kdf';
import { generateRecoveryPhrase, secretToPhrase } from '../crypto/recovery';
import { VaultService } from '../vaultService';

const FAST: ScryptParams = { alg: 'scrypt', logN: 8, r: 8, p: 1 };

function makeService() {
  let clock = 1_700_000_000_000;
  const kv = createMemorySecureKV();
  const db = createMemoryVaultDb();
  const service = new VaultService(kv, db, { kdf: FAST, now: () => clock });
  return { kv, db, service, advance: (ms: number) => (clock += ms) };
}

async function setupVault(enableBiometrics = false) {
  const ctx = makeService();
  const words = generateRecoveryPhrase();
  const session = await ctx.service.createVault({ pin: '482916', recoveryWords: words, enableBiometrics });
  return { ...ctx, words, session };
}

describe('VaultService', () => {
  it('starts in needsSetup and clears stale Keychain items from a previous install', async () => {
    const { kv, service } = makeService();
    await kv.set(KV_KEYS.deviceSecret, 'stale');
    expect(await service.getStatus()).toBe('needsSetup');
    expect(await kv.get(KV_KEYS.deviceSecret)).toBeNull();
  });

  it('is locked after setup and unlocks with the PIN', async () => {
    const { service, session } = await setupVault();
    expect(await service.getStatus()).toBe('locked');
    const r = await service.unlockWithPin('482916');
    expect(r.ok).toBe(true);
    if (r.ok) expect(bytesEqual(r.session.vaultKey, session.vaultKey)).toBe(true);
  });

  it('counts wrong PINs and locks out after five', async () => {
    const { service, advance } = await setupVault();
    for (let i = 0; i < 4; i++) {
      const r = await service.unlockWithPin('000001');
      expect(r.ok).toBe(false);
    }
    const fifth = await service.unlockWithPin('000001');
    expect(fifth.ok === false && fifth.reason).toBe('wrongPin');
    // Even the right PIN is refused during the lockout…
    const blocked = await service.unlockWithPin('482916');
    expect(blocked.ok === false && blocked.reason).toBe('lockedOut');
    // …and accepted once it's over, which also resets the counter.
    advance(30_001);
    expect((await service.unlockWithPin('482916')).ok).toBe(true);
    expect((await service.getLockout()).failures).toBe(0);
  });

  it('asks for the Recovery Kit when the device secret is gone (new phone)', async () => {
    const { service, kv, words } = await setupVault();
    await kv.remove(KV_KEYS.deviceSecret);
    const r = await service.unlockWithPin('482916');
    expect(r.ok === false && r.reason).toBe('deviceChanged');

    const recovered = await service.unlockWithRecovery(words);
    expect(recovered).not.toBeNull();
    const rebound = await service.changePin(recovered!, '730154');
    expect(rebound.vaultId).toBe(recovered!.vaultId);
    expect((await service.unlockWithPin('730154')).ok).toBe(true);
  });

  it('rejects a wrong recovery phrase', async () => {
    const { service } = await setupVault();
    expect(await service.unlockWithRecovery(generateRecoveryPhrase())).toBeNull();
  });

  it('changes the PIN', async () => {
    const { service, session } = await setupVault();
    await service.changePin(session, '730154');
    expect((await service.unlockWithPin('482916')).ok).toBe(false);
    expect((await service.unlockWithPin('730154')).ok).toBe(true);
  });

  it('unlocks with biometrics when enabled, and not when disabled', async () => {
    const { service, session } = await setupVault(true);
    expect((await service.getPrefs()).biometricsEnabled).toBe(true);
    const s = await service.unlockWithBiometrics('Unlock My Wallet');
    expect(s && bytesEqual(s.vaultKey, session.vaultKey)).toBe(true);

    await service.setBiometrics(session, false);
    expect(await service.unlockWithBiometrics('Unlock My Wallet')).toBeNull();
  });

  it('turns biometrics off if the Keychain item was invalidated', async () => {
    const { service, kv } = await setupVault(true);
    await kv.remove(KV_KEYS.biometricVaultKey); // simulates "new face enrolled"
    expect(await service.unlockWithBiometrics('Unlock My Wallet')).toBeNull();
    expect((await service.getPrefs()).biometricsEnabled).toBe(false);
  });

  it('stores the Recovery Kit encrypted and can rotate it', async () => {
    const { service, session, words, db } = await setupVault();
    expect(await service.getRecoveryPhrase(session)).toEqual(words);
    const raw = await db.getMeta(session.vaultId, 'recovery-phrase');
    expect(utf8.decode(raw!)).not.toContain(words[0]);

    const { session: next, words: fresh } = await service.rotateRecoveryKit(session);
    expect(fresh).not.toEqual(words);
    expect(await service.getRecoveryPhrase(next)).toEqual(fresh);
    expect(await service.unlockWithRecovery(words)).toBeNull();
    expect(await service.unlockWithRecovery(fresh)).not.toBeNull();
  });

  it('persists security preferences', async () => {
    const { service } = await setupVault();
    await service.setPrefs({ autoLockMs: 60_000 });
    expect((await service.getPrefs()).autoLockMs).toBe(60_000);
  });
});

describe('Encrypted repository', () => {
  it('round-trips items and leaves no plaintext anywhere in storage', async () => {
    const { db, kv, session, service } = await setupVault(true);
    const repo = createRepository(db, session);
    const secretNumber = '4111111111111111';
    await repo.put({ type: 'card', data: { holder: 'Anaya Sharma', number: secretNumber, cvv: '737' } });
    await repo.put({ type: 'note', data: { body: 'locker code 2468' } });

    const items = await repo.list();
    expect(items.map((i) => i.type).sort()).toEqual(['card', 'note']);
    expect((items.find((i) => i.type === 'card')!.data as { number: string }).number).toBe(secretNumber);

    // Scan every byte stored in the database and the Keychain.
    const dbBytes = (await db.rawDump!()).map((b) => Buffer.from(b).toString('latin1')).join('\n');
    for (const needle of [secretNumber, 'Anaya', '737', 'locker code', '"card"', '482916']) {
      expect(dbBytes).not.toContain(needle);
    }
    // The vault key never appears in the database (only in the biometric Keychain item).
    expect(dbBytes).not.toContain(Buffer.from(session.vaultKey).toString('latin1'));
    expect(kv.dump()[KV_KEYS.biometricVaultKey]).toBe(b64.encode(session.vaultKey));

    // A second unlock sees the same data.
    const again = await service.unlockWithPin('482916');
    expect(again.ok && (await createRepository(db, again.session).list()).length).toBe(2);
  });

  it('updates and removes items', async () => {
    const { db, session } = await setupVault();
    const repo = createRepository(db, session);
    const item = await repo.put({ type: 'note', data: { body: 'v1' } });
    await repo.put({ ...item, data: { body: 'v2' } });
    let items = await repo.list();
    expect(items).toHaveLength(1);
    expect((items[0]!.data as { body: string }).body).toBe('v2');
    await repo.remove(item.id);
    items = await repo.list();
    expect(items).toHaveLength(0);
  });

  it('ignores rows that fail authentication instead of crashing', async () => {
    const { db, session } = await setupVault();
    const repo = createRepository(db, session);
    const item = await repo.put({ type: 'note', data: { body: 'hi' } });
    const [row] = await db.listItems(session.vaultId);
    row!.blob[row!.blob.length - 1]! ^= 0xff;
    await db.putItem(session.vaultId, row!);
    expect(await repo.list()).toEqual([]);
    expect(item.id).toBeTruthy();
  });
});

describe('Google account recovery (no Recovery Kit)', () => {
  it('a vault made at sign-up opens with its account key', async () => {
    const ctx = makeService();
    const account = secretToPhrase(new Uint8Array(16).fill(7));
    const session = await ctx.service.createVault({
      pin: '482916',
      recoveryWords: account,
      enableBiometrics: false,
      fromAccount: true,
    });
    expect(await ctx.service.recoversWithAccount(session)).toBe(true);
    expect(session.header.recoveryVia).toBe('account');
    const opened = await ctx.service.unlockWithRecovery(account);
    expect(opened && bytesEqual(opened.vaultKey, session.vaultKey)).toBe(true);
  });

  it('an older vault switches from its 12 words to the account, and the words stop working', async () => {
    const { service, session, words } = await setupVault();
    expect(await service.recoversWithAccount(session)).toBe(false);
    const account = secretToPhrase(new Uint8Array(16).fill(9));
    const next = await service.useAccountRecovery(session, account);
    expect(await service.recoversWithAccount(next)).toBe(true);
    expect((await service.getPrimaryHeader())?.recoveryVia).toBe('account');
    expect(await service.unlockWithRecovery(words)).toBeNull();
    const opened = await service.unlockWithRecovery(account);
    expect(opened && bytesEqual(opened.vaultKey, session.vaultKey)).toBe(true);
    // The PIN still works too.
    const pin = await service.unlockWithPin('482916');
    expect(pin.ok).toBe(true);
  });
});
