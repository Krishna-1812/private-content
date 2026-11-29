/**
 * Where the last tap landed, so overlays (dialogs, sheets, menus) can grow
 * out of the element that opened them — liquid_glass_widgets' `morphFrom`.
 * Every PressableScale records its frame on press-in.
 */
export interface Anchor {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

let last: (Anchor & { at: number }) | null = null;

export function setPressAnchor(anchor: Anchor) {
  last = { ...anchor, at: Date.now() };
}

/** The frame of the element tapped within the last couple of seconds, if any. */
export function recentPressAnchor(maxAgeMs = 2500): Anchor | null {
  return last && Date.now() - last.at < maxAgeMs ? last : null;
}
