import {
  patternFor,
  PATTERNS,
  RESULTS,
  type Beat,
  type HapticLevel,
  type HapticName,
} from './hapticPatterns';
import { readHapticLevel, writeHapticLevel } from './hapticsPref';

export type HapticsApi = Record<HapticName, () => void> & {
  /** Play a haptic by name. */
  play: (name: HapticName) => void;
  /** Play a haptic at a given level now, whatever the setting (for the Settings preview). */
  preview: (name: HapticName, level: HapticLevel) => void;
};

let level: HapticLevel = readHapticLevel();
const listeners = new Set<(l: HapticLevel) => void>();

export const getHapticLevel = () => level;

export function setHapticLevel(next: HapticLevel) {
  level = next;
  writeHapticLevel(next);
  listeners.forEach((fn) => fn(next));
}

export function subscribeHapticLevel(fn: (l: HapticLevel) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Builds the app's `haptics` object around a platform player. It applies the
 * Off / Soft / Full setting, lets only one result pattern through at a time,
 * and drops a repeat of the same tick within a few milliseconds (a drag that
 * crosses two detents in one frame).
 */
export function makeHaptics(player: (beats: readonly Beat[], name: HapticName) => void): HapticsApi {
  let lastResult = 0;
  let lastName: HapticName | null = null;
  let lastAt = 0;
  let lastTickAt = 0;

  const run = (name: HapticName, at: HapticLevel) => {
    let beats = patternFor(name, at);
    if (beats.length === 0) return;
    const now = Date.now();
    if (RESULTS.has(name)) {
      if (now - lastResult < 400) return;
      lastResult = now;
      // The button's own tick just landed (e.g. "Copy"): let it be the first
      // beat of the pattern rather than hitting twice at once.
      if (now - lastTickAt < 50 && beats.length > 1) beats = beats.slice(1);
    } else if (name === lastName && now - lastAt < 24) {
      return;
    } else {
      lastTickAt = now;
    }
    lastName = name;
    lastAt = now;
    try {
      player(beats, name);
    } catch {
      // Haptics are a nicety; never let them break a tap.
    }
  };

  const api = {
    play: (name: HapticName) => run(name, level),
    preview: (name: HapticName, at: HapticLevel) => run(name, at),
  } as HapticsApi;
  (Object.keys(PATTERNS) as HapticName[]).forEach((name) => {
    api[name] = () => run(name, level);
  });
  return api;
}
