/**
 * Look-alike card designs. Each one is drawn by the app on a 340 × 214 canvas
 * (an ID-1 card at 1×): its colours, finish and motif follow the real card,
 * but no bank's logo or artwork is copied. The bank's name is plain text.
 */
export type Paint =
  | string
  /** Linear gradient: colours spread along `angle` degrees (0 = left → right, 90 = top → bottom). */
  | { lin: string[]; angle?: number }
  /** Radial gradient from the centre of the shape outwards. */
  | { rad: string[] };

export type Layer =
  | {
      t: 'rect';
      x: number;
      y: number;
      w: number;
      h: number;
      rx?: number;
      fill: Paint;
      stroke?: Paint;
      sw?: number;
      o?: number;
    }
  | { t: 'circle'; cx: number; cy: number; r: number; fill?: Paint; stroke?: Paint; sw?: number; o?: number }
  | { t: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill: Paint; o?: number }
  | { t: 'path'; d: string; fill?: Paint; stroke?: Paint; sw?: number; o?: number; cap?: 'round' }
  | {
      t: 'text';
      text: string;
      x: number;
      y: number;
      size: number;
      fill: Paint;
      weight?: 'regular' | 'bold' | 'heavy';
      italic?: boolean;
      ls?: number;
      rot?: number;
      o?: number;
      anchor?: 'start' | 'middle' | 'end';
    };

export interface CardDesign {
  /** Card background. */
  bg: Paint;
  /** Text colour on the card. */
  ink: string;
  /** Labels and quiet text; defaults to `ink` at 75%. */
  sub?: string;
  /** Motif drawn over the background, under the text. */
  layers?: Layer[];
  /** Surface: brushed metal lines, a glossy sheen, or plain print. */
  finish?: 'brushed' | 'gloss' | 'matte';
  chip?: 'gold' | 'silver';
  /** Show the card's name in the top-right corner (off when the motif already shows it). */
  showName?: boolean;
}

export type CardKindHint = 'credit' | 'debit' | 'charge' | 'prepaid';

export interface CatalogCard {
  /** Stable id, e.g. "idfc-hello-cashback". */
  id: string;
  /** Name as people say it, e.g. "Hello Cashback". */
  name: string;
  kind: CardKindHint;
  /** Usual network(s); the first is suggested when the number doesn't say. */
  networks?: string[];
  design: CardDesign;
}

export interface CatalogBank {
  id: string;
  /** Shown in the picker and written on the card. */
  name: string;
  /** Short name for the card face, when the full one is long. */
  short?: string;
  region: 'IN' | 'US' | 'UK' | 'EU' | 'AE' | 'GLOBAL';
  cards: CatalogCard[];
}
