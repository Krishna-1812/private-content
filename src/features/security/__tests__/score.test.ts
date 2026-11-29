import { scoreBand, securityChecks, securityScore, sortChecks, type SecurityInputs } from '../score';

const base: SecurityInputs = {
  accountLinked: true,
  biometricsEnabled: false,
  biometricsUnavailable: false,
  autoLockMs: 300_000,
  passwordScore: 40,
  expiredCount: 2,
  intruderSelfie: false,
  hasDecoy: false,
  wipeAfter: 0,
  lastBackupAt: 0,
  now: 1_800_000_000_000,
};

describe('security score', () => {
  it('starts with the PIN and the Google account done', () => {
    const checks = securityChecks(base);
    expect(checks.filter((c) => c.done).map((c) => c.id)).toEqual(['pin', 'account']);
    expect(securityChecks({ ...base, accountLinked: false }).find((c) => c.id === 'account')!.done).toBe(false);
    expect(securityScore(checks)).toBe(17); // 20 of 115 points
    expect(scoreBand(20)).toBe('weak');
  });

  it('reaches 100 when everything is done', () => {
    const checks = securityChecks({
      ...base,
      biometricsEnabled: true,
      autoLockMs: 0,
      passwordScore: 92,
      expiredCount: 0,
      intruderSelfie: true,
      hasDecoy: true,
      wipeAfter: 10,
      lastBackupAt: 1_800_000_000_000 - 86_400_000,
    });
    expect(checks.every((c) => c.done)).toBe(true);
    expect(securityScore(checks)).toBe(100);
    expect(scoreBand(100)).toBe('strong');
  });

  it('treats no passwords and a 1-minute auto-lock as fine', () => {
    const checks = securityChecks({ ...base, passwordScore: null, autoLockMs: 60_000 });
    const byId = Object.fromEntries(checks.map((c) => [c.id, c.done]));
    expect(byId.passwords).toBe(true);
    expect(byId.autoLock).toBe(true);
  });

  it('skips biometrics on phones that can’t use them', () => {
    const checks = securityChecks({ ...base, biometricsUnavailable: true });
    expect(checks.some((c) => c.id === 'biometrics')).toBe(false);
    // 20 of 100 points.
    expect(securityScore(checks)).toBe(20);
  });

  it('counts a backup as recent for 30 days', () => {
    const done = (days: number) =>
      securityChecks({ ...base, lastBackupAt: base.now! - days * 86_400_000 }).find((c) => c.id === 'backup')!
        .done;
    expect(done(29)).toBe(true);
    expect(done(31)).toBe(false);
  });

  it('lists unfinished, heaviest checks first', () => {
    const sorted = sortChecks(securityChecks(base));
    expect(sorted[0]!.done).toBe(false);
    expect(sorted[0]!.weight).toBe(15);
    expect(sorted.at(-1)!.done).toBe(true);
  });
});
