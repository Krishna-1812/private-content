import { cash, count, type Outcome, type Spend } from './calc';
import type { CardRules, Rate, RulesFile } from './types';

export const SYMBOL: Record<CardRules['cur'], string> = { INR: '₹', USD: '$', GBP: '£' };

/** Money for the big numbers: whole above 100, cents below. */
export function money(n: number, cur: CardRules['cur']): string {
  const v = Math.abs(n) >= 100 ? Math.round(n) : n;
  return `${n < 0 ? '−' : ''}${SYMBOL[cur]}${cash(Math.abs(v), cur)}`;
}

/** Money exactly, as in the working. */
export const moneyExact = (n: number, cur: CardRules['cur']) => `${SYMBOL[cur]}${cash(n, cur)}`;

export const percent = (n: number) => `${n >= 10 ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100}%`;

/** "5 Reward Points per ₹150" or "5% cashback". */
export function rateText(rate: Rate, card: CardRules): string {
  if ('pct' in rate) return `${rate.pct}% ${card.unit.kind === 'cashback' ? 'back' : card.unit.name}`;
  return `${count(rate.pts, card.cur)} ${card.unit.name} per ${SYMBOL[card.cur]}${count(rate.per, card.cur)}`;
}

/** What the card earns, in its own units: "30 Reward Points" or "₹50 cashback". */
export function unitsText(o: Outcome, card: CardRules): string | null {
  if (o.units <= 0) return null;
  if (card.unit.kind === 'cashback') return `${money(o.units, card.cur)} ${card.unit.name === 'cashback' ? 'cashback' : card.unit.name}`;
  return `${count(Math.round(o.units * 100) / 100, card.cur)} ${card.unit.name}`;
}

const label = (list: { id: string; label: string }[], id: string | null | undefined) =>
  (id && list.find((x) => x.id === id)?.label) || null;

/** How to pay, in a few words: "Book on District", "Pay via SmartBuy" or "Pay at PVR". */
export function routeText(o: Outcome, spend: Spend, file: Pick<RulesFile, 'merchants' | 'portals'>): string {
  const portal = label(file.portals, o.route.via);
  const seller = label(file.merchants, o.route.merchant);
  if (portal) return seller ? `${seller} via ${portal}` : `Pay via ${portal}`;
  if (o.route.merchant && o.route.merchant !== spend.merchant && seller) return `Book on ${seller}`;
  if (seller) return `Pay at ${seller}`;
  return 'Pay directly';
}

/** The short reason under a card's value. */
export function reasonText(o: Outcome, card: CardRules): string {
  const parts = [o.offer?.label, unitsText(o, card)].filter(Boolean) as string[];
  if (o.waiver > 0) parts.push('fuel surcharge waived');
  if (o.markup > 0) parts.push(`${card.forex}% foreign fee`);
  return parts.join(' + ') || o.excluded || 'Nothing back';
}

export function dateText(iso: string | undefined): string {
  if (!iso) return '';
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** A source's site for the footer, e.g. "hdfcbank.com". */
export function siteOf(url: string): string {
  const m = /^https?:\/\/(?:www\.)?([^/]+)/.exec(url);
  return m?.[1] ?? url;
}
