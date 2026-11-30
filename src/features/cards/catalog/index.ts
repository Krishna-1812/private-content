import { GLOBAL } from './global';
import { INDIA } from './india';
import type { CardDesign, CatalogBank, CatalogCard } from './types';

export type { CardDesign, CatalogBank, CatalogCard } from './types';

/** Every bank with look-alike card designs: India first, then the rest of the world. */
export const CATALOG: CatalogBank[] = [...INDIA, ...GLOBAL];

const BY_ID = new Map<string, { bank: CatalogBank; card: CatalogCard }>();
for (const bank of CATALOG) for (const card of bank.cards) BY_ID.set(card.id, { bank, card });

/** The catalogue card a saved card points to (by id), if it still exists. */
export function findCatalogCard(id: string | null | undefined) {
  return id ? (BY_ID.get(id) ?? null) : null;
}

export const findBank = (id: string | null | undefined) => CATALOG.find((b) => b.id === id) ?? null;

const fold = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Banks and cards matching every word of the query (bank name, short name or card name). */
export function searchCatalog(query: string): { bank: CatalogBank; card: CatalogCard }[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const out: { bank: CatalogBank; card: CatalogCard }[] = [];
  for (const bank of CATALOG)
    for (const card of bank.cards) {
      const hay = fold(`${bank.name} ${bank.short ?? ''} ${card.name} ${card.kind}`);
      if (words.every((w) => hay.includes(w))) out.push({ bank, card });
    }
  return out;
}

/** Two solid colours that sum up a design, for small tiles and the home fan. */
export function designSwatch(design: CardDesign): [string, string] {
  const solid = (p: CardDesign['bg']): string[] =>
    typeof p === 'string' ? [p] : 'lin' in p ? p.lin : p.rad;
  const c = solid(design.bg).map((x) => x.slice(0, 7));
  return [c[0]!, c[c.length - 1]!];
}

/** The look-alike design for a saved card, if one was chosen. */
export const designFor = (variant: string | null | undefined) => findCatalogCard(variant)?.card.design ?? null;
