import { cloudBaseUrl } from '@/features/cloud/api';

import { BANKS } from './data';
import type { CardDesign, CatalogBank, CatalogCard } from './types';

export type { CardDesign, CatalogBank, CatalogCard } from './types';

/** Every bank with real card pictures: India first, then the rest of the world. */
export const CATALOG: CatalogBank[] = BANKS;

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

/** The colours of a chosen card (its back, small tiles and the Home fan), if one was chosen. */
export function designFor(variant: string | null | undefined): CardDesign | null {
  const card = findCatalogCard(variant)?.card;
  return card ? { bg: { lin: card.colors, angle: 0 }, ink: card.ink } : null;
}

/** Two solid colours that sum up a card, for small tiles and the home fan. */
export const designSwatch = (variant: string | null | undefined): [string, string] | null =>
  findCatalogCard(variant)?.card.colors ?? null;

/**
 * Where the card's picture is served: the My Wallet server (same origin on
 * the web). `thumb` is a 320 px version for the picker. Null with no server.
 */
export function cardArtUrl(id: string, thumb = false): string | null {
  const base = cloudBaseUrl();
  if (base === null || !BY_ID.has(id)) return null;
  return `${base}/card-art/${thumb ? 'thumb/' : ''}${id}.jpg`;
}
