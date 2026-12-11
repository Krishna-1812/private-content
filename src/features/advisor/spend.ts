import { aiSpendParse } from '@/features/ai/api';

import type { Spend } from './calc';
import type { RulesFile } from './types';

export type Currency = Spend['cur'];

export const CURRENCY_SYMBOL: Record<Currency, string> = { INR: '₹', USD: '$', GBP: '£' };

/** A spend the friend can tap without typing (and without AI). */
export interface SpendPreset {
  label: string;
  icon: string;
  spend: Spend;
}

/** Ready-made questions for the friend's home currency. */
export function presets(cur: Currency): SpendPreset[] {
  if (cur === 'USD')
    return [
      { label: 'Groceries $150', icon: 'groceries', spend: { amount: 150, cur, category: 'groceries' } },
      { label: 'Dinner out $80', icon: 'dining', spend: { amount: 80, cur, category: 'dining' } },
      { label: 'Amazon $60', icon: 'online_shopping', spend: { amount: 60, cur, category: 'online_shopping', merchant: 'amazon', channel: 'online' } },
      { label: 'Flight $450', icon: 'flights', spend: { amount: 450, cur, category: 'flights' } },
      { label: 'Gas $50', icon: 'fuel', spend: { amount: 50, cur, category: 'fuel', channel: 'offline' } },
      { label: 'Netflix $18', icon: 'entertainment', spend: { amount: 18, cur, category: 'entertainment', merchant: 'netflix', channel: 'online' } },
    ];
  if (cur === 'GBP')
    return [
      { label: 'Groceries £80', icon: 'groceries', spend: { amount: 80, cur, category: 'groceries' } },
      { label: 'Dinner out £60', icon: 'dining', spend: { amount: 60, cur, category: 'dining' } },
      { label: 'Abroad €200', icon: 'travel', spend: { amount: 170, cur, category: 'general', intl: true } },
    ];
  return [
    { label: 'PVR tickets ₹1,000', icon: 'movies', spend: { amount: 1000, cur, category: 'movies', merchant: 'pvr', channel: 'online' } },
    { label: 'Amazon ₹5,000', icon: 'online_shopping', spend: { amount: 5000, cur, category: 'online_shopping', merchant: 'amazon', channel: 'online' } },
    { label: 'Swiggy ₹600', icon: 'food_delivery', spend: { amount: 600, cur, category: 'food_delivery', merchant: 'swiggy', channel: 'online' } },
    { label: 'Flight ₹12,000', icon: 'flights', spend: { amount: 12000, cur, category: 'flights', channel: 'online' } },
    { label: 'Petrol ₹3,000', icon: 'fuel', spend: { amount: 3000, cur, category: 'fuel', channel: 'offline' } },
    { label: 'Electricity bill ₹2,400', icon: 'utilities', spend: { amount: 2400, cur, category: 'utilities', channel: 'online' } },
  ];
}

/** The categories offered first when picking by hand. */
export const QUICK_CATEGORIES = ['movies', 'dining', 'online_shopping', 'flights', 'fuel', 'utilities', 'groceries'] as const;

export interface ParsedSpend {
  understood: boolean;
  amount: number;
  currency: Currency;
  category: string;
  merchant: string;
  merchantText: string;
  channel: 'online' | 'offline' | 'unknown';
  intl: boolean;
  upi: boolean;
  summary: string;
}

/** Turns the server's reading of a question into a spend (null when it isn't one). */
export function toSpend(p: ParsedSpend, file: Pick<RulesFile, 'categories' | 'merchants'>): Spend | null {
  if (!p.understood || !(p.amount > 0)) return null;
  const category = file.categories.some((c) => c.id === p.category) ? p.category : 'general';
  const merchant = p.merchant !== 'none' && file.merchants.some((m) => m.id === p.merchant) ? p.merchant : null;
  return {
    amount: Math.round(p.amount * 100) / 100,
    cur: p.currency,
    category,
    merchant,
    channel: p.channel === 'unknown' ? null : p.channel,
    intl: p.intl || undefined,
    upi: p.upi || undefined,
  };
}

/** Asks the server's AI to read a question into a spend. Only the question is sent. */
export async function readQuestion(
  question: string,
  cur: Currency,
  file: Pick<RulesFile, 'categories' | 'merchants'>,
  locale?: string,
): Promise<{ spend: Spend | null; parsed: ParsedSpend }> {
  const parsed = await aiSpendParse({ question, currency: cur, locale });
  return { spend: toSpend(parsed, file), parsed };
}

/** Names for the chips above the answer. */
export function spendLabels(spend: Spend, file: Pick<RulesFile, 'categories' | 'merchants'>) {
  return {
    category: file.categories.find((c) => c.id === spend.category)?.label ?? spend.category,
    merchant: spend.merchant ? (file.merchants.find((m) => m.id === spend.merchant)?.label ?? null) : null,
  };
}
