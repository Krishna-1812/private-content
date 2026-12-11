import { webVibration, type Beat } from './hapticPatterns';
import { makeHaptics } from './hapticsCore';

export { getHapticLevel, setHapticLevel, subscribeHapticLevel } from './hapticsCore';
export type { HapticLevel, HapticName } from './hapticPatterns';

/**
 * Haptics for the web app. Android browsers have the Vibration API. iPhone
 * Safari has none, but toggling a hidden system switch (`<input switch>`, iOS
 * 18+) makes the phone tick, so that stands in for each beat. Either way it
 * only works from inside a tap, which is when most of these are called.
 * Never throws.
 */
type Nav = Navigator & { vibrate?: (pattern: number | number[]) => boolean };

const hasDom = typeof document !== 'undefined' && typeof navigator !== 'undefined';
const nav = hasDom ? (navigator as Nav) : null;
const canVibrate = !!nav && typeof nav.vibrate === 'function';
const isIOS =
  !!nav &&
  (/iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1));

let label: HTMLLabelElement | null = null;

/** One system "tick" on iPhone: click a hidden switch's label. */
function iosTick() {
  try {
    if (!label) {
      label = document.createElement('label');
      label.setAttribute('aria-hidden', 'true');
      label.style.display = 'none';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.setAttribute('switch', '');
      input.tabIndex = -1;
      label.appendChild(input);
      document.body.appendChild(label);
    }
    label.click();
  } catch {
    // No haptics here; nothing to do.
  }
}

export const haptics = makeHaptics((beats: readonly Beat[]) => {
  if (!hasDom) return;
  if (canVibrate) {
    nav!.vibrate!(webVibration(beats));
    return;
  }
  if (isIOS) {
    // Further ticks fire outside the tap, so Safari may skip them; the first always lands.
    for (const beat of beats) {
      if (beat.at === 0) iosTick();
      else setTimeout(iosTick, beat.at);
    }
  }
});
