import { generatorEntropy, memorablePassword, randomPassword } from '../generator';
import {
  checkSeed,
  emptySecret,
  healthScore,
  hostOf,
  normalizeSecret,
  parseCodes,
  passwordInsights,
  secretTitle,
  selectSecrets,
  wifiQrPayload,
  type SecretData,
  type SecretItem,
} from '../model';
import { pwnedCount, pwnedHashParts } from '../pwned';
import { estimateStrength } from '../strength';

const item = (id: string, data: Partial<SecretData>, extra: Partial<SecretItem> = {}): SecretItem => ({
  id,
  type: 'secret',
  createdAt: 1,
  updatedAt: 1,
  ...extra,
  data: { ...emptySecret('login'), ...data },
});

describe('generator', () => {
  it('makes random passwords with every chosen kind of character', () => {
    for (let i = 0; i < 50; i++) {
      const pw = randomPassword({
        length: 16,
        upper: true,
        lower: true,
        digits: true,
        symbols: true,
        avoidAmbiguous: true,
      });
      expect(pw).toHaveLength(16);
      expect(pw).toMatch(/[A-Z]/);
      expect(pw).toMatch(/[a-z]/);
      expect(pw).toMatch(/\d/);
      expect(pw).toMatch(/[^A-Za-z\d]/);
      expect(pw).not.toMatch(/[Il1O0o]/);
    }
    expect(
      randomPassword({
        length: 8,
        upper: false,
        lower: false,
        digits: true,
        symbols: false,
        avoidAmbiguous: false,
      }),
    ).toMatch(/^\d{8}$/);
  });

  it('makes memorable passphrases and reports honest entropy', () => {
    const p = memorablePassword({ words: 4, separator: '-', capitalize: true, addNumber: true });
    expect(p.split('-')).toHaveLength(4);
    expect(p).toMatch(/\d/);
    expect(
      generatorEntropy('memorable', { words: 4, separator: '-', capitalize: true, addNumber: true }),
    ).toBeGreaterThan(44);
    expect(
      Math.round(
        generatorEntropy('random', {
          length: 20,
          upper: true,
          lower: true,
          digits: true,
          symbols: true,
          avoidAmbiguous: false,
        }),
      ),
    ).toBe(126);
  });
});

describe('strength', () => {
  it('spots common passwords even when disguised', () => {
    for (const pw of ['password', 'P@ssw0rd', 'qwerty123', 'iloveyou', 'Krishna2024']) {
      expect(estimateStrength(pw).score).toBeLessThanOrEqual(1);
    }
  });

  it('penalises sequences, repeats and short passwords', () => {
    expect(estimateStrength('abcdefgh').warnings).toContain('sequence');
    expect(estimateStrength('aaaaaaaa').warnings).toContain('repeat');
    expect(estimateStrength('Zt7!').warnings).toContain('short');
    expect(estimateStrength('abcdefghijkl').score).toBeLessThan(estimateStrength('qmzwvkhrtpjx').score);
  });

  it('rates generated passwords strong', () => {
    expect(estimateStrength(randomPassword()).score).toBe(4);
    expect(estimateStrength('Maple-Orbit-Velvet-Hunt7').score).toBeGreaterThanOrEqual(3);
  });
});

describe('breach check (k-anonymity)', () => {
  it('sends only a 5-character prefix and matches the rest on the phone', async () => {
    // SHA-1("password") = 5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8
    expect(pwnedHashParts('password')).toEqual({
      prefix: '5BAA6',
      suffix: '1E4C9B93F3F0682250B6CF8331B7EE68FD8',
    });
    const calls: string[] = [];
    const fake = (async (url: string) => {
      calls.push(url);
      return {
        ok: true,
        text: async () =>
          '0018A45C4D1DEF81644B54AB7F969B88D65:0\r\n1E4C9B93F3F0682250B6CF8331B7EE68FD8:9659365\r\n',
      };
    }) as unknown as typeof fetch;
    expect(await pwnedCount('password', fake)).toBe(9659365);
    expect(await pwnedCount('not-in-list-xyz', fake)).toBe(0);
    expect(calls[0]).toBe('https://api.pwnedpasswords.com/range/5BAA6');
    expect(calls.join()).not.toContain('not-in-list-xyz');
    expect(calls.every((u) => /range\/[0-9A-F]{5}$/.test(u))).toBe(true);
  });
});

describe('secrets', () => {
  it('reads hosts and titles', () => {
    expect(hostOf('https://www.amazon.in/login?x=1')).toBe('amazon.in');
    expect(hostOf('netflix.com')).toBe('netflix.com');
    expect(secretTitle({ ...emptySecret('login'), url: 'https://mail.google.com' })).toBe('Mail');
  });

  it('parses recovery codes and validates seed phrases', () => {
    expect(parseCodes('abcd-efgh\nijkl-mnop, qrst-uvwx').map((c) => c.code)).toEqual([
      'abcd-efgh',
      'ijkl-mnop',
      'qrst-uvwx',
    ]);
    expect(parseCodes('1234 5678\n9012 3456').map((c) => c.code)).toEqual(['1234 5678', '9012 3456']);
    const valid =
      'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about'.split(
        ' ',
      );
    expect(checkSeed(valid).result).toBe('ok');
    expect(checkSeed([...valid.slice(0, 11), 'abandon']).result).toBe('checksum');
    expect(checkSeed(['abandon', 'zzzz']).result).toBe('unknownWord');
    expect(checkSeed(valid.slice(0, 5)).result).toBe('length');
  });

  it('builds a Wi-Fi QR payload with escaping', () => {
    expect(wifiQrPayload({ title: 'Home;Net', password: 'p:w"1', security: 'WPA', hidden: true })).toBe(
      'WIFI:T:WPA;S:Home\\;Net;P:p\\:w\\"1;H:true;;',
    );
    expect(wifiQrPayload({ title: 'Cafe', password: '', security: 'nopass', hidden: false })).toBe(
      'WIFI:T:nopass;S:Cafe;;',
    );
  });

  it('records password changes and keeps a short history', () => {
    const first = normalizeSecret(
      { ...emptySecret('login'), password: 'one', url: 'site.com' },
      undefined,
      100,
    );
    expect(first.url).toBe('https://site.com');
    expect(first.passwordChangedAt).toBe(100);
    const second = normalizeSecret(
      { ...first, password: 'two', breach: { checkedAt: 1, count: 3 } },
      first,
      200,
    );
    expect(second).toMatchObject({
      passwordChangedAt: 200,
      breach: null,
      history: [{ password: 'one', changedAt: 100 }],
    });
    const same = normalizeSecret({ ...second, notes: 'x' }, second, 300);
    expect(same.passwordChangedAt).toBe(200);
  });

  it('finds weak, reused, old and breached passwords', () => {
    const now = Date.UTC(2026, 10, 28);
    const list = selectSecrets([
      item('a', { title: 'A', password: 'password1' }),
      item('b', { title: 'B', password: 'Same-Strong-Pass-99!' }),
      item('c', { title: 'C', password: 'Same-Strong-Pass-99!' }),
      item('d', { title: 'D', password: 'Unique-Long-Pass-4417?', passwordChangedAt: now - 400 * 864e5 }),
      item('e', { title: 'E', password: 'Another-Unique-9921!', breach: { checkedAt: now, count: 12 } }),
      item('f', { title: 'F', password: 'Clean-And-Fresh-5512!', passwordChangedAt: now }),
    ]);
    const ins = passwordInsights(list, now);
    expect(ins.weak.map((s) => s.id)).toEqual(['a']);
    expect(ins.reused.map((g) => g.map((s) => s.id))).toEqual([['b', 'c']]);
    expect(ins.old.map((s) => s.id)).toEqual(['d']);
    expect(ins.breached.map((s) => s.id)).toEqual(['e']);
    expect(healthScore(list, ins)).toBe(Math.round(((6 - 4 - 0.5) / 6) * 100));
  });
});
