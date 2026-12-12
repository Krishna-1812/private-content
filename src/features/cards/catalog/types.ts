/**
 * The card catalogue: real cards people can pick on "Which card is it?".
 * Each card's picture is the bank's own published card image, served by the
 * My Wallet server at /card-art/<id>.jpg (see docs/CARD_ART.md).
 */
export type Paint =
  | string
  /** Linear gradient: colours spread along `angle` degrees (0 = left → right, 90 = top → bottom). */
  | { lin: string[]; angle?: number }
  /** Radial gradient from the centre of the shape outwards. */
  | { rad: string[] };

/** The colours of a card, for its back and anywhere the picture is too small to show. */
export interface CardDesign {
  bg: Paint;
  /** Text colour on those colours. */
  ink: string;
  /** Labels and quiet text; defaults to `ink` at 75%. */
  sub?: string;
  /** A bank's second colour, drawn as one soft solid shape (bank-coloured finishes). */
  accent?: string;
}

export type CardKindHint = 'credit' | 'debit' | 'charge' | 'prepaid';

export interface CatalogCard {
  /** Stable id, e.g. "idfc-hello-cashback"; also the picture's file name. */
  id: string;
  /** Name as people say it, e.g. "Hello Cashback". */
  name: string;
  kind: CardKindHint;
  /** Usual network(s); the first is suggested when the number doesn't say. */
  networks?: string[];
  /** The picture's colours, left and right (measured from the image). */
  colors: [string, string];
  /** Text colour that reads on those colours. */
  ink: string;
}

export interface CatalogBank {
  id: string;
  /** Shown in the picker. */
  name: string;
  /** Short name, when the full one is long. */
  short?: string;
  region: 'IN' | 'US' | 'UK' | 'EU' | 'AE' | 'GLOBAL';
  cards: CatalogCard[];
}
