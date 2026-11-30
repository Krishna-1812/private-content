import type { CardDesign, Layer, Paint } from './types';

/**
 * Building blocks for the look-alike designs, on a 340 × 214 canvas.
 * Each returns layers; a design stacks a few of them.
 */
export const W = 340;
export const H = 214;

const round = (n: number) => Math.round(n * 10) / 10;

/** A soft radial glow. */
export const glow = (cx: number, cy: number, rx: number, ry: number, color: string, o = 1): Layer => ({
  t: 'ellipse',
  cx,
  cy,
  rx,
  ry,
  fill: { rad: [color, `${color}00`] },
  o,
});

/** A gloss band across the card. */
export const sheen = (o = 0.18): Layer => ({
  t: 'path',
  d: `M0 ${H * 0.55} L${W * 0.55} 0 L${W * 0.75} 0 L0 ${H * 0.95} Z`,
  fill: { lin: ['#FFFFFF00', '#FFFFFF', '#FFFFFF00'], angle: 45 },
  o,
});

/** Big, quiet card-name lettering. */
export const word = (
  text: string,
  x: number,
  y: number,
  size: number,
  fill: Paint,
  extra: Partial<Extract<Layer, { t: 'text' }>> = {},
): Layer => ({ t: 'text', text, x, y, size, fill, weight: 'bold', ...extra });

/** Letters set along a circular arc (degrees, 0 = up, clockwise). */
export function arcText(
  text: string,
  cx: number,
  cy: number,
  r: number,
  from: number,
  to: number,
  size: number,
  fill: Paint,
): Layer[] {
  const chars = [...text];
  return chars.map((ch, i) => {
    const a = from + ((to - from) * (chars.length === 1 ? 0.5 : i / (chars.length - 1)));
    const rad = (a * Math.PI) / 180;
    return {
      t: 'text',
      text: ch,
      x: round(cx + r * Math.sin(rad)),
      y: round(cy - r * Math.cos(rad)),
      size,
      fill,
      weight: 'heavy',
      rot: a,
      anchor: 'middle',
    } as Layer;
  });
}

/** Concentric rings. */
export const rings = (cx: number, cy: number, r0: number, step: number, n: number, color: string, o = 0.25): Layer[] =>
  Array.from({ length: n }, (_, i) => ({ t: 'circle', cx, cy, r: r0 + i * step, stroke: color, sw: 1, o }) as Layer);

/** Nested diamonds pointing out from the centre (chevron lattice). */
export function diamonds(cx: number, cy: number, color: string, o = 0.55, scale = 1): Layer[] {
  const out: Layer[] = [];
  for (let i = 0; i < 4; i++) {
    const s = (22 + i * 16) * scale;
    out.push({
      t: 'path',
      d: `M${cx - s} ${cy} L${cx} ${cy - s * 0.62} L${cx + s} ${cy} L${cx} ${cy + s * 0.62} Z`,
      stroke: color,
      sw: 6 * scale,
      o: o * (1 - i * 0.15),
    });
  }
  return out;
}

/** Faceted gemstone in the right half (ICICI-style). */
export function gem(colors: [string, string, string], cx = 250, cy = 105, r = 120): Layer[] {
  const [a, b, c] = colors;
  const p = (ang: number, k = 1) => {
    const rad = (ang * Math.PI) / 180;
    return `${round(cx + r * k * Math.cos(rad))} ${round(cy + r * k * Math.sin(rad))}`;
  };
  return [
    { t: 'path', d: `M${p(200)} L${p(250)} L${p(300)} L${cx} ${cy} Z`, fill: b },
    { t: 'path', d: `M${p(300)} L${p(350)} L${p(30)} L${cx} ${cy} Z`, fill: a },
    { t: 'path', d: `M${p(30)} L${p(90)} L${p(150)} L${cx} ${cy} Z`, fill: c },
    { t: 'path', d: `M${p(150)} L${p(200)} L${cx} ${cy} Z`, fill: a, o: 0.8 },
    { t: 'path', d: `M${p(250, 0.55)} L${p(330, 0.55)} L${p(60, 0.55)} L${p(160, 0.55)} Z`, fill: { lin: ['#FFFFFF55', '#FFFFFF00'], angle: 60 } },
  ];
}

/** A glossy sphere (orb). */
export const orb = (cx: number, cy: number, r: number, light: string, dark: string): Layer[] => [
  { t: 'circle', cx, cy, r, fill: { lin: [light, dark], angle: 120 } },
  glow(cx - r * 0.35, cy - r * 0.35, r * 0.6, r * 0.5, '#FFFFFF', 0.35),
];

/** Flowing ribbons: each colour a wide S-curve band. */
export function ribbons(colors: string[], y0 = 150, amp = 60, width = 14, o = 0.95): Layer[] {
  return colors.map((color, i) => {
    const y = y0 + i * (width - 3);
    return {
      t: 'path',
      d: `M-10 ${y} C 80 ${y - amp}, 150 ${y + amp}, 220 ${y - amp * 0.4} S 330 ${y - amp}, 360 ${y - amp * 0.2}`,
      stroke: color,
      sw: width,
      o,
      cap: 'round',
    } as Layer;
  });
}

/** Light streaks sweeping across (Kotak League-style). */
export const streaks = (color: string, n = 6, o = 0.35): Layer[] =>
  Array.from({ length: n }, (_, i) => ({
    t: 'path',
    d: `M${-20 + i * 8} ${170 - i * 6} C 100 ${120 - i * 14}, 220 ${80 + i * 4}, 370 ${30 + i * 10}`,
    stroke: color,
    sw: 1.2,
    o: o * (1 - i * 0.1),
  }) as Layer);

/** A grid of dots. */
export function dotGrid(color: string, o = 0.3, gap = 12, r = 1.1, from = 0): Layer[] {
  const out: Layer[] = [];
  for (let x = from + gap / 2; x < W; x += gap)
    for (let y = gap / 2; y < H; y += gap) out.push({ t: 'circle', cx: round(x), cy: round(y), r, fill: color, o });
  return out;
}

/** Diagonal pinstripes. */
export function pinstripes(color: string, o = 0.12, gap = 7, sw = 1): Layer[] {
  const out: Layer[] = [];
  for (let x = -H; x < W; x += gap) out.push({ t: 'path', d: `M${x} ${H} L${x + H} 0`, stroke: color, sw, o });
  return out;
}

/** Hexagon lattice. */
export function hexes(color: string, o = 0.25, size = 14): Layer[] {
  const out: Layer[] = [];
  const w = size * Math.sqrt(3);
  for (let row = 0, y = 0; y < H + size; row++, y += size * 1.5)
    for (let x = row % 2 ? w / 2 : 0; x < W + w; x += w) {
      const pts = Array.from({ length: 6 }, (_, k) => {
        const a = ((60 * k - 30) * Math.PI) / 180;
        return `${round(x + size * Math.cos(a))} ${round(y + size * Math.sin(a))}`;
      });
      out.push({ t: 'path', d: `M${pts.join(' L')} Z`, stroke: color, sw: 1, o });
    }
  return out;
}

/** A mandala: petals around a centre. */
export function mandala(cx: number, cy: number, r: number, color: string, petals = 16, o = 0.8): Layer[] {
  const out: Layer[] = [...rings(cx, cy, r * 0.25, r * 0.18, 3, color, o * 0.6)];
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    const tip = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const l = [cx + r * 0.55 * Math.cos(a - 0.18), cy + r * 0.55 * Math.sin(a - 0.18)];
    const rr = [cx + r * 0.55 * Math.cos(a + 0.18), cy + r * 0.55 * Math.sin(a + 0.18)];
    out.push({
      t: 'path',
      d: `M${round(cx + r * 0.3 * Math.cos(a))} ${round(cy + r * 0.3 * Math.sin(a))} Q${round(l[0]!)} ${round(l[1]!)} ${round(tip[0]!)} ${round(tip[1]!)} Q${round(rr[0]!)} ${round(rr[1]!)} ${round(cx + r * 0.3 * Math.cos(a))} ${round(cy + r * 0.3 * Math.sin(a))} Z`,
      stroke: color,
      sw: 1.2,
      o,
    });
  }
  return out;
}

/** A thin inset border (heritage cards). */
export const border = (color: string, inset = 9, o = 0.8): Layer => ({
  t: 'rect',
  x: inset,
  y: inset,
  w: W - inset * 2,
  h: H - inset * 2,
  rx: 14,
  fill: 'none',
  stroke: color,
  sw: 1.2,
  o,
});

/** A vertical band at the left edge. */
export const band = (x: number, w: number, fill: Paint, o = 1): Layer => ({ t: 'rect', x, y: 0, w, h: H, fill, o });

/** A diagonal split: the lower-right part in `fill`. */
export const split = (fill: Paint, at = 0.55, o = 1): Layer => ({
  t: 'path',
  d: `M${W * at} 0 L${W} 0 L${W} ${H} L${W * (at - 0.25)} ${H} Z`,
  fill,
  o,
});

/** Converging dotted runway lines. */
export function runway(color: string, o = 0.7): Layer[] {
  const out: Layer[] = [];
  for (const side of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      out.push({ t: 'circle', cx: round(170 + side * (14 + t * 110)), cy: round(80 + t * 125), r: 1.2 + t * 1.8, fill: color, o: o * (0.4 + t * 0.6) });
    }
  return out;
}

/** Rolling hills / horizon silhouettes. */
export const hills = (colors: string[], base = 150): Layer[] =>
  colors.map((c, i) => ({
    t: 'path',
    d: `M0 ${base + i * 14} C 70 ${base - 24 + i * 10}, 140 ${base + 18 + i * 12}, 210 ${base - 6 + i * 14} S 320 ${base - 26 + i * 8}, 340 ${base + i * 12} L340 214 L0 214 Z`,
    fill: c,
  }) as Layer);

/** Mosaic tiles in a grid. */
export function tiles(colors: string[], cols = 4, rows = 3): Layer[] {
  const out: Layer[] = [];
  const w = W / cols;
  const h = H / rows;
  let k = 0;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) out.push({ t: 'rect', x: round(c * w), y: round(r * h), w: round(w + 0.5), h: round(h + 0.5), fill: colors[k++ % colors.length]! });
  return out;
}

/** Big flowing S curve (Standard Chartered-style). */
export const sCurve = (fill: Paint, o = 0.5): Layer => ({
  t: 'path',
  d: 'M190 -10 C 300 20, 300 90, 210 110 C 120 130, 120 200, 230 230 L 280 230 C 170 200, 170 140, 260 120 C 350 100, 350 20, 240 -10 Z',
  fill,
  o,
});

/** Makes a plain, solid card in one colour. */
export const plain = (bg: string, ink: string, extra: Partial<CardDesign> = {}): CardDesign => ({
  bg,
  ink,
  showName: true,
  ...extra,
});
