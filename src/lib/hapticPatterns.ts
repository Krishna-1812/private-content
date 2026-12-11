/**
 * My Wallet's haptic language: crisp and Apple-like. Taps and drags get a
 * light, precise tick; only the big moments (unlock, lock, copy, delete,
 * results) get a pattern of their own. Pure data, so it runs anywhere.
 */

export type HapticLevel = 'off' | 'soft' | 'full';

export const HAPTIC_LEVELS: readonly HapticLevel[] = ['off', 'soft', 'full'];

/** One hit of the Taptic Engine. */
export type BeatKind =
  | 'soft'
  | 'light'
  | 'medium'
  | 'rigid'
  | 'heavy'
  | 'selection'
  | 'success'
  | 'warning'
  | 'error';

/** Android's own haptic constants (expo-haptics `AndroidHaptics` keys) and the API level each needs. */
export const ANDROID_MIN_API = {
  Clock_Tick: 21,
  Virtual_Key: 21,
  Long_Press: 21,
  Keyboard_Tap: 21,
  Context_Click: 23,
  Text_Handle_Move: 27,
  Confirm: 30,
  Reject: 30,
  Gesture_Start: 30,
  Gesture_End: 30,
  Toggle_On: 34,
  Toggle_Off: 34,
  Drag_Start: 34,
  Segment_Tick: 34,
} as const;
export type AndroidHapticName = keyof typeof ANDROID_MIN_API;

export interface Beat {
  /** Milliseconds after the first beat. */
  at: number;
  kind: BeatKind;
  /** The Android system haptic to use instead, where the phone has it. */
  android?: AndroidHapticName;
  /** Vibration length on the web (Android browsers), in ms. */
  web: number;
}

export type HapticName =
  | 'tap'
  | 'press'
  | 'select'
  | 'detent'
  | 'key'
  | 'toggleOn'
  | 'toggleOff'
  | 'longPress'
  | 'dragStart'
  | 'dragEnd'
  | 'reveal'
  | 'copy'
  | 'delete'
  | 'unlock'
  | 'lock'
  | 'success'
  | 'warning'
  | 'error'
  | 'celebrate';

const b = (at: number, kind: BeatKind, web: number, android?: AndroidHapticName): Beat => ({
  at,
  kind,
  web,
  android,
});

export const PATTERNS: Record<HapticName, readonly Beat[]> = {
  /** Any tap on a surface. */
  tap: [b(0, 'light', 8, 'Virtual_Key')],
  /** A primary button: a firmer press. */
  press: [b(0, 'medium', 12, 'Context_Click')],
  /** Choosing one of several: tabs, chips, segments. */
  select: [b(0, 'selection', 5, 'Clock_Tick')],
  /** A drag snapping into place: the tab lens, a slider step, a card in the stack. */
  detent: [b(0, 'rigid', 6, 'Segment_Tick')],
  /** A PIN key. */
  key: [b(0, 'light', 7, 'Keyboard_Tap')],
  toggleOn: [b(0, 'rigid', 9, 'Toggle_On')],
  toggleOff: [b(0, 'soft', 7, 'Toggle_Off')],
  /** A long press opening a menu or lifting a photo. */
  longPress: [b(0, 'medium', 16, 'Long_Press')],
  dragStart: [b(0, 'light', 8, 'Drag_Start')],
  dragEnd: [b(0, 'soft', 6, 'Gesture_End')],
  /** Showing a hidden number or password: a soft lift. */
  reveal: [b(0, 'soft', 9, 'Context_Click')],
  /** Copied: a crisp click and a lighter clack. */
  copy: [b(0, 'rigid', 9, 'Confirm'), b(70, 'light', 6)],
  /** Something deleted or moved to Trash: a firm double. */
  delete: [b(0, 'rigid', 12, 'Reject'), b(80, 'heavy', 20)],
  /** The vault opening: rising taps into a success. */
  unlock: [b(0, 'light', 8), b(70, 'medium', 10), b(150, 'success', 16, 'Confirm')],
  /** The vault closing: a latch, then the door. */
  lock: [b(0, 'rigid', 10, 'Context_Click'), b(60, 'heavy', 22, 'Long_Press')],
  success: [b(0, 'success', 16, 'Confirm')],
  warning: [b(0, 'warning', 20)],
  error: [b(0, 'error', 30, 'Reject'), b(110, 'rigid', 14, 'Reject')],
  /** A celebration: success, then a light sparkle trail. */
  celebrate: [b(0, 'success', 16, 'Confirm'), b(200, 'light', 6), b(320, 'soft', 5)],
};

/**
 * The big moments: only one of these at a time, so a copy isn't followed by
 * its toast's success, or a failed save by its field error.
 */
export const RESULTS: ReadonlySet<HapticName> = new Set([
  'success',
  'warning',
  'error',
  'celebrate',
  'unlock',
  'lock',
  'copy',
  'delete',
]);

/** A step lighter, for the Soft level. */
const SOFTER: Record<BeatKind, BeatKind> = {
  heavy: 'medium',
  medium: 'light',
  rigid: 'light',
  light: 'soft',
  soft: 'soft',
  selection: 'selection',
  success: 'light',
  warning: 'light',
  error: 'warning',
};

/**
 * The beats to play for a haptic at a level. Soft plays one beat, a step
 * lighter (errors still read as a warning); Off plays none.
 */
export function patternFor(name: HapticName, level: HapticLevel): readonly Beat[] {
  const full = PATTERNS[name];
  if (level === 'off') return [];
  if (level === 'full') return full;
  const first = full[0];
  if (!first) return [];
  return [
    {
      at: 0,
      kind: SOFTER[first.kind],
      web: Math.max(4, Math.round(first.web * 0.6)),
      // Android's own constants are already gentle; keep the quietest ones.
      android:
        first.android === 'Clock_Tick' || first.android === 'Segment_Tick' || first.android === 'Keyboard_Tap'
          ? first.android
          : undefined,
    },
  ];
}

/** The Android constant to use for a beat on this API level, if any. */
export function androidHapticFor(beat: Beat, apiLevel: number): AndroidHapticName | undefined {
  if (!beat.android) return undefined;
  return apiLevel >= ANDROID_MIN_API[beat.android] ? beat.android : undefined;
}

/**
 * A Vibration API pattern (on, off, on…) for the web. A pattern that starts
 * late follows a button's tick, which a new vibration would cut short, so it
 * opens with a short stand-in for that tick.
 */
export function webVibration(beats: readonly Beat[]): number | number[] {
  if (beats.length === 0) return 0;
  const start = beats[0]!.at;
  if (beats.length === 1 && start === 0) return beats[0]!.web;
  const out: number[] = [];
  let t = 0;
  if (start > 0) {
    const lead = Math.min(10, start);
    out.push(lead);
    t = lead;
  }
  beats.forEach((beat) => {
    if (out.length > 0) out.push(Math.max(0, beat.at - t));
    out.push(beat.web);
    t = beat.at + beat.web;
  });
  return out;
}

export function parseLevel(v: unknown): HapticLevel {
  return v === 'off' || v === 'soft' ? v : 'full';
}
