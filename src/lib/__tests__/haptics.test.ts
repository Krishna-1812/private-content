import {
  ANDROID_MIN_API,
  androidHapticFor,
  parseLevel,
  PATTERNS,
  patternFor,
  webVibration,
  type Beat,
  type HapticName,
} from '../hapticPatterns';

jest.mock('../hapticsPref', () => {
  let stored: string | null = null;
  return {
    readHapticLevel: () => (stored === 'off' || stored === 'soft' ? stored : 'full'),
    writeHapticLevel: (l: string) => {
      stored = l;
    },
  };
});

// eslint-disable-next-line import/first
import { getHapticLevel, makeHaptics, setHapticLevel } from '../hapticsCore';

describe('haptic patterns', () => {
  it('starts every pattern at 0 with beats in order', () => {
    for (const beats of Object.values(PATTERNS)) {
      expect(beats[0]?.at).toBe(0);
      beats.forEach((b, i) => i > 0 && expect(b.at).toBeGreaterThan(beats[i - 1]!.at));
    }
  });

  it('plays nothing when off and one lighter beat when soft', () => {
    expect(patternFor('unlock', 'off')).toEqual([]);
    expect(patternFor('unlock', 'full')).toHaveLength(3);
    const soft = patternFor('lock', 'soft');
    expect(soft).toHaveLength(1);
    expect(soft[0]!.kind).toBe('light'); // rigid → light
    expect(patternFor('error', 'soft')[0]!.kind).toBe('warning');
    expect(patternFor('success', 'soft')[0]!.kind).toBe('light');
    expect(patternFor('select', 'soft')[0]!.kind).toBe('selection');
  });

  it('uses Android constants only where the API level has them', () => {
    const toggle = PATTERNS.toggleOn[0]!;
    expect(androidHapticFor(toggle, 33)).toBeUndefined();
    expect(androidHapticFor(toggle, 34)).toBe('Toggle_On');
    expect(androidHapticFor(PATTERNS.tap[0]!, 26)).toBe('Virtual_Key');
    for (const beats of Object.values(PATTERNS)) {
      for (const b of beats) if (b.android) expect(ANDROID_MIN_API[b.android]).toBeGreaterThan(0);
    }
  });

  it('turns beats into a Vibration API pattern', () => {
    expect(webVibration([])).toBe(0);
    expect(webVibration(PATTERNS.tap)).toBe(8);
    // copy: 9 on, gap to 70, 6 on
    expect(webVibration(PATTERNS.copy)).toEqual([9, 61, 6]);
    // copy after a button's tick: stand-in tick, then the clack at 70ms
    expect(webVibration(PATTERNS.copy.slice(1))).toEqual([10, 60, 6]);
  });

  it('reads unknown stored values as full', () => {
    expect(parseLevel('soft')).toBe('soft');
    expect(parseLevel('loud')).toBe('full');
    expect(parseLevel(null)).toBe('full');
  });
});

describe('haptics core', () => {
  const played: { name: HapticName; beats: readonly Beat[] }[] = [];
  const h = makeHaptics((beats, name) => played.push({ name, beats }));
  let now = 1_000_000;
  beforeEach(() => {
    played.length = 0;
    now += 10_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    setHapticLevel('full');
  });
  afterEach(() => jest.restoreAllMocks());

  it('follows the level setting', () => {
    h.lock();
    setHapticLevel('soft');
    now += 1000;
    h.lock();
    setHapticLevel('off');
    now += 1000;
    h.lock();
    expect(getHapticLevel()).toBe('off');
    expect(played.map((p) => p.beats.length)).toEqual([2, 1]);
  });

  it('lets one result through at a time', () => {
    h.error();
    now += 100;
    h.success();
    now += 500;
    h.success();
    expect(played.map((p) => p.name)).toEqual(['error', 'success']);
  });

  it('drops the same tick twice in one frame but not different ticks', () => {
    h.detent();
    h.detent();
    h.tap();
    now += 50;
    h.detent();
    expect(played.map((p) => p.name)).toEqual(['detent', 'tap', 'detent']);
  });

  it('previews a level without changing the setting', () => {
    setHapticLevel('off');
    h.preview('press', 'soft');
    expect(played).toHaveLength(1);
    expect(getHapticLevel()).toBe('off');
  });
});

describe('big moments', () => {
  it('lets a copy stand alone instead of being followed by its toast', () => {
    const played: HapticName[] = [];
    const h = makeHaptics((_b, name) => played.push(name));
    let now = 5_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    setHapticLevel('full');
    h.copy();
    now += 30;
    h.success();
    now += 1000;
    h.success();
    expect(played).toEqual(['copy', 'success']);
    jest.restoreAllMocks();
  });
});

describe('button tick then pattern', () => {
  it('uses the tap as the first beat of a pattern that follows at once', () => {
    const played: { name: HapticName; n: number }[] = [];
    const h = makeHaptics((b, name) => played.push({ name, n: b.length }));
    let now = 9_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    setHapticLevel('full');
    h.press();
    now += 5;
    h.copy();
    now += 2000;
    h.copy();
    expect(played).toEqual([
      { name: 'press', n: 1 },
      { name: 'copy', n: 1 },
      { name: 'copy', n: 2 },
    ]);
    jest.restoreAllMocks();
  });
});
