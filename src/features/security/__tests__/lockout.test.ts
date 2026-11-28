import {
  attemptsBeforeLockout,
  formatDuration,
  initialLockout,
  lockoutDurationFor,
  registerFailure,
  remainingLockMs,
} from '../lockout';
import { pinProblem } from '../pinRules';

describe('lockout policy', () => {
  it('allows four free attempts', () => {
    for (let f = 0; f <= 4; f++) expect(lockoutDurationFor(f)).toBe(0);
  });

  it('escalates 30s → 1m → 5m → 15m → 1h and caps at 1h', () => {
    expect([5, 6, 7, 8, 9, 10, 25].map(lockoutDurationFor)).toEqual([
      30_000, 60_000, 300_000, 900_000, 3_600_000, 3_600_000, 3_600_000,
    ]);
  });

  it('tracks state across failures', () => {
    let s = initialLockout;
    const now = 1_000_000;
    for (let i = 0; i < 4; i++) s = registerFailure(s, now);
    expect(remainingLockMs(s, now)).toBe(0);
    expect(attemptsBeforeLockout(s)).toBe(1);
    s = registerFailure(s, now);
    expect(remainingLockMs(s, now)).toBe(30_000);
    expect(remainingLockMs(s, now + 30_001)).toBe(0);
  });

  it('formats durations', () => {
    expect(formatDuration(30_000)).toBe('30s');
    expect(formatDuration(90_000)).toBe('1m 30s');
    expect(formatDuration(3_600_000)).toBe('1h');
  });
});

describe('PIN rules', () => {
  it.each([
    ['12345', 'length'],
    ['12a456', 'length'],
    ['000000', 'repeated'],
    ['777777', 'repeated'],
    ['123456', 'sequence'],
    ['654321', 'sequence'],
    ['890123', 'sequence'],
    ['121212', 'common'],
  ])('%s is rejected (%s)', (pin, why) => {
    expect(pinProblem(pin)).toBe(why);
  });

  it('accepts a reasonable PIN', () => {
    expect(pinProblem('482916')).toBeNull();
  });
});
