import { DecryptionError, open, openString, seal, sealString } from '../crypto/aead';
import { b64, bytesEqual, utf8 } from '../crypto/bytes';
import type { ScryptParams } from '../crypto/kdf';
import {
  generateRecoveryPhrase,
  isValidPhrase,
  normalizePhrase,
  phraseToQrPayload,
  qrPayloadToPhrase,
  randomWords,
  suggestWords,
} from '../crypto/recovery';
import { randomBytes, randomInt } from '../crypto/random';
import {
  createVaultHeader,
  deriveSubkeys,
  generateDeviceSecret,
  generateVaultKey,
  isVaultHeader,
  unwrapWithPin,
  unwrapWithRecovery,
  wrapWithPin,
} from '../crypto/vaultKeys';

// Cheap KDF params keep the suite fast; production uses N=2^14.
const FAST: ScryptParams = { alg: 'scrypt', logN: 8, r: 8, p: 1 };

describe('AES-256-GCM sealed boxes', () => {
  const key = randomBytes(32);

  it('round-trips data', () => {
    const sealed = sealString(key, 'card 4291 8821 3307 5512', 'item:1');
    expect(openString(key, sealed, 'item:1')).toBe('card 4291 8821 3307 5512');
  });

  it('never repeats a nonce (same plaintext → different ciphertext)', () => {
    const a = seal(key, utf8.encode('same'), 'x');
    const b = seal(key, utf8.encode('same'), 'x');
    expect(bytesEqual(a, b)).toBe(false);
  });

  it('rejects the wrong key', () => {
    const sealed = seal(key, utf8.encode('secret'), 'x');
    expect(() => open(randomBytes(32), sealed, 'x')).toThrow(DecryptionError);
  });

  it('rejects ciphertext moved to another slot (AAD binding)', () => {
    const sealed = seal(key, utf8.encode('secret'), 'item:1');
    expect(() => open(key, sealed, 'item:2')).toThrow(DecryptionError);
  });

  it('detects tampering', () => {
    const sealed = seal(key, utf8.encode('secret'), 'x');
    sealed[sealed.length - 1]! ^= 1;
    expect(() => open(key, sealed, 'x')).toThrow(DecryptionError);
  });

  it('rejects non-256-bit keys', () => {
    expect(() => seal(randomBytes(16), utf8.encode('x'), 'x')).toThrow();
  });
});

describe('Recovery phrase', () => {
  it('generates 12 valid, checksummed words', () => {
    const words = generateRecoveryPhrase();
    expect(words).toHaveLength(12);
    expect(isValidPhrase(words)).toBe(true);
  });

  it('catches a single-word typo via the checksum (almost always)', () => {
    const words = generateRecoveryPhrase();
    // Swapping two words breaks the checksum with probability ≈ 15/16; try a few.
    let caught = 0;
    for (let i = 0; i < 11; i++) {
      const w = [...words];
      [w[i], w[i + 1]] = [w[i + 1]!, w[i]!];
      if (w.join() !== words.join() && !isValidPhrase(w)) caught++;
    }
    expect(caught).toBeGreaterThan(5);
  });

  it('normalises messy user input', () => {
    expect(normalizePhrase('  Apple, BANANA\n\tcherry ')).toEqual(['apple', 'banana', 'cherry']);
  });

  it('suggests words by prefix', () => {
    expect(suggestWords('aban')).toContain('abandon');
    expect(suggestWords('')).toEqual([]);
  });

  it('produces distractors that exclude the real words', () => {
    const words = generateRecoveryPhrase();
    const d = randomWords(30, words);
    expect(d).toHaveLength(30);
    expect(d.some((w) => words.includes(w))).toBe(false);
  });

  it('round-trips through the QR payload', () => {
    const words = generateRecoveryPhrase();
    expect(qrPayloadToPhrase(phraseToQrPayload(words))).toEqual(words);
    expect(qrPayloadToPhrase('https://evil.example')).toBeNull();
  });
});

describe('Vault key hierarchy', () => {
  const vaultId = 'vault-test';

  async function setup() {
    const vaultKey = generateVaultKey();
    const deviceSecret = generateDeviceSecret();
    const recoveryWords = generateRecoveryPhrase();
    const header = await createVaultHeader({
      vaultId,
      vaultKey,
      pin: '482916',
      deviceSecret,
      recoveryWords,
      kdf: FAST,
    });
    return { vaultKey, deviceSecret, recoveryWords, header };
  }

  it('unlocks with the right PIN + device secret', async () => {
    const { vaultKey, deviceSecret, header } = await setup();
    const vk = await unwrapWithPin(header, '482916', deviceSecret);
    expect(vk && bytesEqual(vk, vaultKey)).toBe(true);
  });

  it('refuses a wrong PIN', async () => {
    const { deviceSecret, header } = await setup();
    expect(await unwrapWithPin(header, '482917', deviceSecret)).toBeNull();
  });

  it('refuses the right PIN on another device (different device secret)', async () => {
    const { header } = await setup();
    expect(await unwrapWithPin(header, '482916', generateDeviceSecret())).toBeNull();
  });

  it('unlocks with the Recovery Kit, even on a new device', async () => {
    const { vaultKey, recoveryWords, header } = await setup();
    const vk = unwrapWithRecovery(header, recoveryWords);
    expect(vk && bytesEqual(vk, vaultKey)).toBe(true);
  });

  it('refuses a wrong or malformed recovery phrase', async () => {
    const { header } = await setup();
    expect(unwrapWithRecovery(header, generateRecoveryPhrase())).toBeNull();
    expect(unwrapWithRecovery(header, ['not', 'a', 'phrase'])).toBeNull();
  });

  it('re-wraps for a new PIN (change PIN)', async () => {
    const { vaultKey, deviceSecret, header } = await setup();
    const next = { ...header, pin: await wrapWithPin(vaultKey, vaultId, '730154', deviceSecret, FAST) };
    expect(await unwrapWithPin(next, '482916', deviceSecret)).toBeNull();
    const vk = await unwrapWithPin(next, '730154', deviceSecret);
    expect(vk && bytesEqual(vk, vaultKey)).toBe(true);
  });

  it('binds the wrapped key to its vault id', async () => {
    const { deviceSecret, header } = await setup();
    expect(await unwrapWithPin({ ...header, vaultId: 'other' }, '482916', deviceSecret)).toBeNull();
  });

  it('header contains no key material in the clear', async () => {
    const { vaultKey, deviceSecret, header } = await setup();
    const json = JSON.stringify(header);
    expect(json).not.toContain(b64.encode(vaultKey));
    expect(json).not.toContain(b64.encode(deviceSecret));
    expect(json).not.toContain('482916');
    expect(isVaultHeader(JSON.parse(json))).toBe(true);
  });

  it('derives distinct purpose-specific sub-keys', () => {
    const { records, meta } = deriveSubkeys(generateVaultKey());
    expect(records).toHaveLength(32);
    expect(bytesEqual(records, meta)).toBe(false);
  });

  it('works with production KDF parameters', async () => {
    const vaultKey = generateVaultKey();
    const deviceSecret = generateDeviceSecret();
    const header = await createVaultHeader({
      vaultId,
      vaultKey,
      pin: '192837',
      deviceSecret,
      recoveryWords: generateRecoveryPhrase(),
    });
    expect(header.kdf.logN).toBe(14);
    const vk = await unwrapWithPin(header, '192837', deviceSecret);
    expect(vk && bytesEqual(vk, vaultKey)).toBe(true);
  });
});

describe('randomInt', () => {
  it('stays in range', () => {
    for (let i = 0; i < 200; i++) {
      const n = randomInt(7);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(7);
    }
  });
});
