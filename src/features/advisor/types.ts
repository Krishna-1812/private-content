/**
 * The card rules the advisor computes with. They come from the server
 * (/card-rules.json, built from scripts/card-rules) and are cached on the phone.
 * Amounts are in the card's own currency (INR for Indian cards).
 */
export type Period = 'txn' | 'day' | 'month' | 'statement' | 'quarter' | 'year';

/** Earning: `pts` units for every `per` spent (points blocks), or a percentage. */
export type Rate = { pts: number; per: number } | { pct: number };

export interface Cap {
  max: number;
  /** "pts" caps the units earned; "money" caps their value / the cashback amount. */
  unit: 'pts' | 'money';
  per: Period;
}

export interface Match {
  categories?: string[];
  merchants?: string[];
  /** Not when bought from these sellers (e.g. travel aggregators), nor through any portal. */
  notMerchants?: string[];
  channel?: 'online' | 'offline';
  /** Only when bought through this portal/app (an id from the taxonomy's portals). */
  via?: string;
  /** Only on foreign-currency spends. */
  intl?: boolean;
  /** Only when paid by UPI (RuPay credit cards). */
  upi?: boolean;
}

export interface Rule {
  id: string;
  /** What it is, e.g. "10X on hotels via SmartBuy". */
  label: string;
  on: Match;
  /** The rate on this spend, including the base (unless `bonus`). */
  rate: Rate;
  /** `rate` comes on top of the base rate instead of replacing it. */
  bonus?: boolean;
  /** Caps the extra over the base (`what: 'bonus'`, the usual way) or everything this rule earns. */
  cap?: Cap & { what?: 'bonus' | 'total' };
  /** A shared cap (see `groups`). */
  group?: string;
  /** Smallest transaction that qualifies. */
  min?: number;
  /** Last day it applies (YYYY-MM-DD), e.g. a quarterly 5% category. */
  until?: string;
  /** First day the rule applies (YYYY-MM-DD), e.g. next quarter's bonus categories. */
  from?: string;
  /** Always applies when it matches, even if it earns less than the base (e.g. 1 point on utilities). */
  force?: boolean;
  note?: string;
}

export interface Offer {
  id: string;
  label: string;
  on: Match;
  kind: 'pct' | 'flat' | 'bogo';
  /** Percentage off (`pct`), or the most a free ticket is worth (`bogo`). */
  value: number;
  /** Most off per use. */
  max?: number;
  /** How often it can be used, e.g. twice a month. */
  limit?: { count: number; per: Period };
  min?: number;
  /** How to get it, e.g. "Book on BookMyShow". */
  how?: string;
  /** A condition to qualify, e.g. "₹25,000 spent in the previous quarter". */
  needs?: string;
}

export interface CardRules {
  id: string;
  /** When the rules were last checked against the sources (YYYY-MM-DD). */
  checked: string;
  sources: { title: string; url: string }[];
  /** The card's own currency. */
  cur: 'INR' | 'USD' | 'GBP';
  unit: {
    kind: 'points' | 'cashback' | 'miles' | 'coins';
    /** e.g. "Reward Points", "NeuCoins", "cashback". */
    name: string;
    /** What one unit is worth the way most people redeem it. */
    usual: number;
    usualHow: string;
    /** Best realistic value (travel, transfers), if higher. */
    best?: number;
    bestHow?: string;
  };
  base: Rate;
  /** Points earned per whole block of `per` in each transaction (most Indian cards). */
  blocks?: boolean;
  rules: Rule[];
  /** Spends that earn nothing. */
  none: string[];
  /** Caps on what certain categories earn at the base rate. */
  baseCaps?: { on: Match; cap: Cap; label: string }[];
  /** Shared caps; `what: 'bonus'` caps only the extra over the base (e.g. SmartBuy). */
  groups?: Record<string, Cap & { label: string; what?: 'bonus' | 'total' }>;
  /** Most units in a statement cycle, whatever the spend. */
  statementCap?: number;
  offers?: Offer[];
  fuel?: { pct: number; min: number; max: number; capPerMonth?: number; merchants?: string[] };
  /** Foreign currency markup, %. */
  forex?: number;
  fee?: { joining: number; annual: number; waiver?: string };
  perks?: string[];
  milestones?: string[];
  notes?: string[];
  /** False when the bank no longer issues it. */
  open?: boolean;
}

export interface RulesFile {
  /** The newest "checked" date of any card. */
  version: string;
  /** When the rules last changed (ISO time, UTC); newer wins on the phone. */
  built: string;
  /** Content hash of everything below. */
  hash?: string;
  /** Other ways to buy the same thing, e.g. PVR tickets on BookMyShow. */
  alternatives: Record<string, string[]>;
  categories: { id: string; label: string }[];
  merchants: { id: string; label: string; cat: string; aka: string[] }[];
  portals: { id: string; label: string; site: string }[];
  cards: CardRules[];
}
