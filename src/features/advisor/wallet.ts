import { findCatalogCard } from '@/features/cards/catalog';
import { cardArtFor } from '@/features/cards/cardArt';
import { cardTitle, selectCards, type CardItem } from '@/features/cards/model';
import type { VaultItem } from '@/features/vault/repository';

import type { CardRules, RulesFile } from './types';

/**
 * A saved card as the advisor sees it:
 * - `ready`: we know which card it is and have its rules;
 * - `pick`: the friend hasn't said which card it is yet ("Which card is it?");
 * - `unknown`: we know the card but haven't researched its rules.
 */
export interface WalletCard {
  item: CardItem;
  title: string;
  /** The real card's name, e.g. "HDFC Bank Millennia". */
  model: string | null;
  catalogId: string | null;
  rules: CardRules | null;
  status: 'ready' | 'pick' | 'unknown';
  art: string | null;
  /** Other saved cards that are the same real card (counted, compared once). */
  copies: number;
}

export function walletCards(items: VaultItem[], file: Pick<RulesFile, 'cards'>, fallbackTitle: string): WalletCard[] {
  const byId = new Map(file.cards.map((c) => [c.id, c]));
  const out: WalletCard[] = [];
  const seen = new Map<string, WalletCard>();
  for (const item of selectCards(items)) {
    const variant = item.data.variant || null;
    const found = findCatalogCard(variant);
    if (variant && found) {
      const same = seen.get(variant);
      if (same) {
        same.copies += 1;
        continue;
      }
    }
    const rules = (variant && byId.get(variant)) || null;
    const card: WalletCard = {
      item,
      title: cardTitle(item.data, fallbackTitle),
      model: found ? `${found.bank.short ?? found.bank.name} ${found.card.name}` : null,
      catalogId: found ? variant : null,
      rules,
      status: !found ? 'pick' : rules ? 'ready' : 'unknown',
      art: cardArtFor(item.data),
      copies: 1,
    };
    if (found && variant) seen.set(variant, card);
    out.push(card);
  }
  return out;
}

/** The currency most of the friend's comparable cards are billed in (INR when unsure). */
export function homeCurrency(cards: WalletCard[]): CardRules['cur'] {
  const n: Record<string, number> = {};
  for (const c of cards) if (c.rules) n[c.rules.cur] = (n[c.rules.cur] ?? 0) + 1;
  const [best] = Object.entries(n).sort((a, b) => b[1] - a[1]);
  return (best?.[0] as CardRules['cur'] | undefined) ?? 'INR';
}
