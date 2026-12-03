/**
 * Haptics for the web app. Android browsers have the Vibration API. iPhone
 * Safari has none, but toggling a hidden system switch (`<input switch>`, iOS
 * 18+) makes the phone tick, so that stands in for a light tap. Either way it
 * only works from inside a tap, which is when these are called. Never throws.
 */
type Nav = Navigator & { vibrate?: (pattern: number | number[]) => boolean };

const hasDom = typeof document !== 'undefined' && typeof navigator !== 'undefined';
const nav = hasDom ? (navigator as Nav) : null;
const canVibrate = !!nav && typeof nav.vibrate === 'function';
const isIOS =
  !!nav &&
  (/iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1));

let label: HTMLLabelElement | null = null;

/** One "result" buzz (success, warning, error) at a time: e.g. a failed save and its field error. */
let lastResult = 0;
const fresh = () => {
  const now = Date.now();
  if (now - lastResult < 400) return false;
  lastResult = now;
  return true;
};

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

function buzz(pattern: number | number[], ticks: number) {
  if (!hasDom) return;
  try {
    if (canVibrate) {
      nav!.vibrate!(pattern);
      return;
    }
    if (isIOS) {
      iosTick();
      // Further ticks fire outside the tap, so Safari may skip them; the first always lands.
      for (let i = 1; i < ticks; i++) setTimeout(iosTick, i * 90);
    }
  } catch {
    // Ignore: haptics are a nicety.
  }
}

export const haptics = {
  tap() {
    buzz(8, 1);
  },
  press() {
    buzz(14, 1);
  },
  select() {
    buzz(5, 1);
  },
  success() {
    if (fresh()) buzz([12, 60, 18], 2);
  },
  warning() {
    if (fresh()) buzz([20, 80, 20], 2);
  },
  error() {
    if (fresh()) buzz([30, 60, 30, 60, 30], 3);
  },
};
