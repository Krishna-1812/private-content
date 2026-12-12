import { CATALOG, designFor, designSwatch, findCatalogCard } from './catalog';
import type { CardDesign, CatalogBank, CatalogCard } from './catalog/types';
import type { CardData, CardKind } from './model';

/**
 * A bank's own colours, for a card whose exact design isn't in the catalogue:
 * a solid finish in the bank's main colour with one accent shape, so an SBI
 * debit card reads as SBI instead of a plain default. No logos, no gradients.
 */
export interface BankBrand {
  /** The catalogue bank id where there is one (so its cards can be suggested). */
  id: string;
  /** What the issuer field gets when the bank is picked. */
  name: string;
  match: RegExp;
  bg: string;
  accent: string;
  /** Catalogue banks whose cards belong to this brand (defaults to `[id]`). */
  catalog?: string[];
}

// Order matters: "State Bank of India" must be SBI before "Bank of India" is tried.
export const BRANDS: BankBrand[] = [
  { id: 'sbi', name: 'SBI', match: /\bsbi\b|state bank/, bg: '#22409A', accent: '#00B5EF' },
  { id: 'hdfc', name: 'HDFC Bank', match: /hdfc/, bg: '#004C8F', accent: '#ED232A' },
  { id: 'icici', name: 'ICICI Bank', match: /icici/, bg: '#9E2A2F', accent: '#F37E20' },
  { id: 'axis', name: 'Axis Bank', match: /\baxis\b/, bg: '#861F41', accent: '#D46A92' },
  { id: 'kotak', name: 'Kotak Mahindra Bank', match: /kotak/, bg: '#0A2F6B', accent: '#ED1C24' },
  { id: 'idfc', name: 'IDFC FIRST Bank', match: /idfc/, bg: '#8E1B23', accent: '#D8B26E' },
  {
    id: 'au',
    name: 'AU Small Finance Bank',
    match: /\bau\b|au small|aubank/,
    bg: '#4E2A84',
    accent: '#F37021',
  },
  { id: 'yes', name: 'YES BANK', match: /\byes\b/, bg: '#0B3D8C', accent: '#E31E24' },
  { id: 'indusind', name: 'IndusInd Bank', match: /indus ?ind/, bg: '#7E2129', accent: '#D3A15A' },
  { id: 'rbl', name: 'RBL Bank', match: /\brbl\b|ratnakar/, bg: '#1B2F6B', accent: '#F28B1E' },
  { id: 'bob', name: 'Bank of Baroda', match: /\bbob\b|baroda|bobcard/, bg: '#D4522A', accent: '#FFB081' },
  {
    id: 'sc-in',
    name: 'Standard Chartered',
    match: /standard chartered|\bscb?\b/,
    bg: '#0B5394',
    accent: '#3DB54A',
  },
  {
    id: 'amex-in',
    name: 'American Express',
    match: /amex|american express/,
    bg: '#1F5FA8',
    accent: '#8DBCE8',
    catalog: ['amex-in', 'amex-us'],
  },
  { id: 'federal', name: 'Federal Bank', match: /federal/, bg: '#123F7A', accent: '#F2A900' },
  { id: 'onecard', name: 'OneCard', match: /one ?card/, bg: '#1A1A1A', accent: '#8E8E8E' },
  {
    id: 'pnb',
    name: 'Punjab National Bank',
    match: /\bpnb\b|punjab national/,
    bg: '#8A1538',
    accent: '#F6B70E',
  },
  { id: 'canara', name: 'Canara Bank', match: /canara/, bg: '#0A5EA8', accent: '#FFCB05' },
  { id: 'union', name: 'Union Bank of India', match: /union bank/, bg: '#15427E', accent: '#E12B2F' },
  { id: 'boi', name: 'Bank of India', match: /bank of india|\bboi\b/, bg: '#0E3C78', accent: '#F07A22' },
  { id: 'indian-bank', name: 'Indian Bank', match: /\bindian bank\b/, bg: '#1B3F7C', accent: '#F2A31B' },
  { id: 'idbi', name: 'IDBI Bank', match: /idbi/, bg: '#00695C', accent: '#F47B20' },
  { id: 'dbs', name: 'DBS Bank', match: /\bdbs\b/, bg: '#B0102B', accent: '#FF6B6B' },
  { id: 'chase', name: 'Chase', match: /chase/, bg: '#124A8C', accent: '#5FA8E8' },
  { id: 'citi', name: 'Citi', match: /\bciti/, bg: '#0A3E78', accent: '#E31B23' },
  { id: 'capital-one', name: 'Capital One', match: /capital ?one/, bg: '#0C3B5E', accent: '#D22E1E' },
  { id: 'discover', name: 'Discover', match: /discover/, bg: '#1E1E1E', accent: '#F58220' },
  {
    id: 'bofa',
    name: 'Bank of America',
    match: /bank of america|\bbofa\b/,
    bg: '#012169',
    accent: '#E31837',
  },
  { id: 'wells-fargo', name: 'Wells Fargo', match: /wells fargo/, bg: '#A61B1B', accent: '#FFCD41' },
  { id: 'barclays', name: 'Barclays', match: /barclays/, bg: '#00395D', accent: '#00AEEF' },
  { id: 'hsbc', name: 'HSBC', match: /hsbc/, bg: '#A8111A', accent: '#FFFFFF' },
  { id: 'revolut', name: 'Revolut', match: /revolut/, bg: '#191C1F', accent: '#7C84FF' },
  { id: 'wise', name: 'Wise', match: /\bwise\b/, bg: '#163300', accent: '#9FE870' },
  { id: 'monzo', name: 'Monzo', match: /monzo/, bg: '#14233C', accent: '#FF4F40' },
  { id: 'n26', name: 'N26', match: /\bn26\b/, bg: '#1F3B3B', accent: '#36A18B' },
  {
    id: 'emirates-nbd',
    name: 'Emirates NBD',
    match: /emirates nbd|\benbd\b/,
    bg: '#0C2340',
    accent: '#F28C00',
  },
];

const fold = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** The bank a card's issuer text names, if we know its colours. */
export function brandFor(issuer: string | null | undefined): BankBrand | null {
  const s = fold(issuer ?? '');
  if (!s) return null;
  return BRANDS.find((b) => b.match.test(s)) ?? null;
}

/** The bank behind a card: its picked catalogue card's bank, else its issuer text. */
export function brandOfCard(card: Pick<CardData, 'variant' | 'issuer'>): BankBrand | null {
  const bankId = findCatalogCard(card.variant)?.bank.id;
  return (
    (bankId ? BRANDS.find((b) => b.id === bankId || b.catalog?.includes(bankId)) : null) ??
    brandFor(card.issuer)
  );
}

const isLight = (hex: string) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 160;
};

export function brandDesign(brand: BankBrand): CardDesign {
  return { bg: brand.bg, accent: brand.accent, ink: isLight(brand.bg) ? '#1A1916' : '#FFFFFF' };
}

type Look = Pick<CardData, 'variant' | 'issuer' | 'ownFinish'>;

/**
 * How a card is coloured: the picked catalogue card's colours, else (unless
 * the person chose a finish themselves) its bank's colours, else null (the
 * card's own finish).
 */
export function cardDesign(card: Look): CardDesign | null {
  const picked = designFor(card.variant);
  if (picked) return picked;
  if (card.ownFinish) return null;
  const brand = brandFor(card.issuer);
  return brand ? brandDesign(brand) : null;
}

/** Two colours that sum up a card for small tiles, or null for its own finish. */
export function cardSwatch(card: Look): [string, string] | null {
  const picked = designSwatch(card.variant);
  if (picked) return picked;
  if (card.ownFinish) return null;
  const brand = brandFor(card.issuer);
  return brand ? [brand.bg, brand.bg] : null;
}

/** Which catalogue cards fit a kind of card: credit shows credit and charge cards. */
export function fitsKind(card: CatalogCard, kind: CardKind): boolean {
  if (kind === 'credit') return card.kind === 'credit' || card.kind === 'charge';
  if (kind === 'debit') return card.kind === 'debit';
  if (kind === 'prepaid' || kind === 'forex') return card.kind === 'prepaid' || card.kind === 'debit';
  return true;
}

/** The catalogue cards a bank offers of one kind, for one-tap suggestions. */
export function suggestionsFor(
  brand: BankBrand | null,
  kind: CardKind,
): { bank: CatalogBank; card: CatalogCard }[] {
  if (!brand) return [];
  const ids = brand.catalog ?? [brand.id];
  const out: { bank: CatalogBank; card: CatalogCard }[] = [];
  for (const bank of CATALOG)
    if (ids.includes(bank.id))
      for (const card of bank.cards) if (fitsKind(card, kind)) out.push({ bank, card });
  return out;
}

/** Banks with pictures for a kind of card, India first, for "Which bank?" chips. */
export function banksWithCards(kind: CardKind): BankBrand[] {
  return BRANDS.filter((b) => suggestionsFor(b, kind).length > 0);
}

/** A short key for a card's colours in search and reminder rows: catalogue id, "brand:<id>" or theme. */
export function cardTintKey(card: Pick<CardData, 'variant' | 'issuer' | 'ownFinish' | 'theme'>): string {
  if (card.variant) return card.variant;
  const brand = card.ownFinish ? null : brandFor(card.issuer);
  return brand ? `brand:${brand.id}` : card.theme;
}

/** The colours behind a tint key from `cardTintKey`, or null for a theme name. */
export function tintKeyColors(key: string | undefined): [string, string] | null {
  if (key?.startsWith('brand:')) {
    const brand = BRANDS.find((b) => b.id === key.slice(6));
    return brand ? [brand.bg, brand.bg] : null;
  }
  return designSwatch(key);
}

/**
 * A card with a catalogue card picked (or cleared with null): its kind
 * follows the picked card, and its issuer becomes the bank's name unless the
 * person typed another one. The picture is fetched separately.
 */
export function withVariant(card: CardData, id: string | null): CardData {
  const found = findCatalogCard(id);
  if (!found) return { ...card, variant: '', art: undefined };
  const before = findCatalogCard(card.variant)?.bank;
  const sameBank = !card.issuer || card.issuer === before?.name || card.issuer === before?.short;
  return {
    ...card,
    variant: found.card.id,
    art: card.variant === found.card.id ? card.art : undefined,
    issuer: sameBank ? found.bank.name : card.issuer,
    kind: found.card.kind === 'charge' ? 'credit' : found.card.kind,
  };
}
