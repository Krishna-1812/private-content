/**
 * Reanimated plays entering animations on the web as CSS animations and leaves
 * them on the element when they end. A browser restarts a CSS animation when
 * its element is shown again, so every screen replayed its entrance whenever
 * you came back to it. Once an animation set on the element itself has ended,
 * clear it: the element already rests where the animation left it.
 */
let done = false;

export function settleAnimations() {
  if (done || typeof document === 'undefined') return;
  done = true;
  document.addEventListener(
    'animationend',
    (e) => {
      const el = e.target;
      if (!(el instanceof HTMLElement) || el.style.animationName !== e.animationName) return;
      el.style.animationName = '';
      el.style.animationDelay = '';
      el.style.animationFillMode = '';
    },
    true,
  );
}
