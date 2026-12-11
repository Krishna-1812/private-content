import type { Cap, CardRules, Match, Offer, Rate, Rule, RulesFile } from './types';

/** One spend, as understood from the question (or picked by hand). */
export interface Spend {
  amount: number;
  cur: 'INR' | 'USD' | 'GBP';
  category: string;
  merchant?: string | null;
  channel?: 'online' | 'offline' | null;
  /** Paying by UPI (RuPay credit cards). */
  upi?: boolean;
  /** A foreign-currency spend. */
  intl?: boolean;
}

/** How a card would be used for the spend: directly, via a portal, or at another seller. */
export interface Route {
  merchant: string | null;
  via: string | null;
}

export interface Outcome {
  cardId: string;
  route: Route;
  /** Reward units earned (points, coins or cashback in money). */
  units: number;
  unitName: string;
  /** Rewards in money at the usual / best redemption value. */
  rewards: number;
  rewardsBest: number;
  /** Instant discounts and offers. */
  discount: number;
  /** Fuel surcharge waived. */
  waiver: number;
  /** Foreign currency markup paid. */
  markup: number;
  /** Net benefit, usual / best. */
  total: number;
  totalBest: number;
  /** Net benefit as % of the spend. */
  pct: number;
  /** The rule used, if any (else the base rate). */
  rule: { id: string; label: string; note?: string } | null;
  offer: { id: string; label: string; how?: string } | null;
  /** Plain-language working, in order. */
  steps: string[];
  /** Caps that could change the answer, e.g. "SmartBuy bonus capped at 15,000 points a month". */
  caps: string[];
  /** Why the card earns nothing, if so. */
  excluded: string | null;
}

export interface CardAdvice {
  cardId: string;
  /** False when the card can't be compared (e.g. billed in another currency). */
  comparable: boolean;
  reason?: string;
  best: Outcome | null;
  /** Other ways to use the same card, best first (portals, other sellers). */
  others: Outcome[];
}

const money = (n: number) => Math.round(n * 100) / 100;

function units(rate: Rate, amount: number, blocks: boolean | undefined): number {
  if ('pct' in rate) return (amount * rate.pct) / 100;
  const raw = blocks ? Math.floor(amount / rate.per) * rate.pts : (amount * rate.pts) / rate.per;
  return blocks ? raw : Math.floor(raw);
}

/** A cap expressed in reward units. */
function capUnits(cap: Cap, card: CardRules): number {
  if (cap.unit === 'pts') return cap.max;
  // Money caps: cashback units are money; for points, convert at the usual value.
  return card.unit.kind === 'cashback' ? cap.max : cap.max / (card.unit.usual || 1);
}

export function matches(on: Match, spend: Spend, route: Route): boolean {
  const merchant = route.merchant;
  if (on.via && on.via !== route.via) return false;
  if (on.categories?.length && !on.categories.includes(spend.category)) return false;
  if (on.merchants?.length && !(merchant && on.merchants.includes(merchant))) return false;
  if (on.notMerchants?.length && (route.via || (merchant && on.notMerchants.includes(merchant)))) return false;
  if (on.channel && spend.channel && on.channel !== spend.channel) return false;
  if (on.channel && !spend.channel && !route.via) return false;
  if (on.intl !== undefined && !!on.intl !== !!spend.intl) return false;
  if (on.upi !== undefined && !!on.upi !== !!spend.upi) return false;
  return true;
}

const PERIOD_WORD: Record<string, string> = {
  txn: 'per transaction',
  day: 'a day',
  month: 'a month',
  statement: 'a statement',
  quarter: 'a quarter',
  year: 'a year',
};

function capLabel(cap: Cap, card: CardRules) {
  const amount =
    cap.unit === 'money'
      ? `${sym(card.cur)}${cash(cap.max, card.cur)}`
      : `${count(cap.max, card.cur)} ${card.unit.name}`;
  return `${amount} ${PERIOD_WORD[cap.per] ?? ''}`.trim();
}

function fmtUnits(n: number, card: CardRules) {
  if (card.unit.kind === 'cashback') return `${sym(card.cur)}${cash(n, card.cur)}`;
  return `${count(Math.floor(n), card.cur)} ${card.unit.name}`;
}
const sym = (cur: string) => (cur === 'INR' ? '₹' : cur === 'USD' ? '$' : '£');
/** A money amount for the working: Indian grouping for rupees, cents shown when there are any. */
/** A per-unit value: whole numbers as they are, otherwise at least two decimals (0.2 → "0.20"). */
const rateOf = (v: number) =>
  Number.isInteger(v) ? String(v) : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export const cash = (n: number, cur: string) => {
  const v = money(n);
  const frac = Number.isInteger(v) ? 0 : 2;
  return v.toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US', {
    minimumFractionDigits: frac,
    maximumFractionDigits: 2,
  });
};
export const count = (n: number, cur: string) => n.toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US');

function offerDiscount(o: Offer, amount: number): number {
  if (o.min && amount < o.min) return 0;
  let d = 0;
  if (o.kind === 'pct') d = (amount * o.value) / 100;
  else if (o.kind === 'flat') d = o.value;
  // Buy one get one: the second ticket is free, up to `value`; assumes two equal tickets.
  else d = Math.min(amount / 2, o.value);
  if (o.max !== undefined) d = Math.min(d, o.max);
  return money(Math.min(d, amount));
}

/** Works out one card on one route. */
export function evaluate(card: CardRules, spend: Spend, route: Route): Outcome {
  const steps: string[] = [];
  const caps: string[] = [];
  const s = sym(card.cur);

  // Offers first: they lower what's charged.
  let offer: Offer | null = null;
  let discount = 0;
  for (const o of card.offers ?? []) {
    if (!matches(o.on, spend, route)) continue;
    const d = offerDiscount(o, spend.amount);
    if (d > discount) {
      discount = d;
      offer = o;
    }
  }
  if (offer) {
    steps.push(`${offer.label}: ${s}${cash(discount, card.cur)} off`);
    if (offer.needs) caps.push(`Offer terms: ${offer.needs}`);
    if (offer.limit) caps.push(`Offer usable ${offer.limit.count}× ${PERIOD_WORD[offer.limit.per]}`);
  }
  const charged = money(spend.amount - discount);

  // UPI on RuPay cards only earns through the card's UPI rules, when it has any.
  const upiRules = spend.upi ? card.rules.filter((r) => r.on.upi) : [];
  const candidates =
    spend.upi && upiRules.length ? upiRules : card.rules.filter((r) => !r.on.upi || spend.upi);

  const excludedCat = card.none.includes(spend.category);
  // On an excluded category, only rules that name it (or a merchant) earn; a plain
  // "online" or "international" rule doesn't bring points back.
  const today = new Date().toISOString().slice(0, 10);
  const reaches = (r: Rule) =>
    !(r.until && today > r.until) &&
    !(r.from && today < r.from) &&
    (!excludedCat || !!r.on.categories?.includes(spend.category) || !!r.on.merchants?.length);
  const baseUnits = excludedCat ? 0 : units(card.base, charged, card.blocks);

  let best: { rule: Rule | null; units: number; capped: string | null; on?: Rule | null } = {
    rule: null,
    units: baseUnits,
    capped: null,
  };

  // Base-rate caps (e.g. groceries 2,000 points a month).
  if (!excludedCat && !(spend.upi && upiRules.length)) {
    for (const b of card.baseCaps ?? []) {
      if (!matches(b.on, spend, route)) continue;
      const cu = capUnits(b.cap, card);
      if (best.units > cu) best = { ...best, units: cu, capped: b.label };
      else caps.push(b.label);
    }
  } else if (spend.upi && upiRules.length) {
    best = { rule: null, units: 0, capped: null };
  }

  // A forced rule (e.g. 1 point per ₹100 on utilities) replaces the base and the other rules.
  const forced = candidates.filter(
    (r) => r.force && reaches(r) && matches(r.on, spend, route) && !(r.min && charged < r.min),
  );
  if (forced.length) best = { rule: null, units: -1, capped: null };
  // Rules that replace the rate go first; bonus rules then stack on the best of those
  // (e.g. 10X on travel + 20% bonus for booking in the bank's app).
  const pool = (forced.length ? forced : candidates).filter(
    (r) => reaches(r) && matches(r.on, spend, route) && !(r.min && charged < r.min),
  );
  const ordered = [...pool.filter((r) => !r.bonus), ...pool.filter((r) => r.bonus)];
  let stackOn: { rule: Rule | null; units: number } | null = null;
  for (const r of ordered) {
    if (r.bonus && !stackOn) stackOn = { rule: best.rule, units: Math.max(0, best.units) };
    let u = units(r.rate, charged, card.blocks);
    let capped: string | null = null;
    const under = r.bonus ? stackOn!.units : 0;
    const base = r.bonus ? under : excludedCat ? 0 : baseUnits;
    let total = r.bonus ? under + u : u;
    const applyCap = (cap: Cap & { what?: 'bonus' | 'total' }, label: string) => {
      const cu = capUnits(cap, card);
      if ((cap.what ?? 'total') === 'bonus') {
        const bonus = total - (r.bonus ? under : base);
        if (bonus > cu) {
          total = total - bonus + cu;
          capped = label;
        } else caps.push(label);
      } else if (total > cu) {
        total = cu;
        capped = label;
      } else caps.push(label);
    };
    if (r.cap) applyCap(r.cap, `${r.label}: capped at ${capLabel(r.cap, card)}`);
    if (r.group && card.groups?.[r.group]) {
      const g = card.groups[r.group]!;
      applyCap(g, g.label);
    }
    u = total;
    if (u > best.units) best = { rule: r, units: u, capped, on: r.bonus ? stackOn!.rule : null };
  }

  let earned = Math.max(0, best.units);
  if (card.statementCap && earned > card.statementCap) {
    earned = card.statementCap;
    best.capped = `At most ${count(card.statementCap, card.cur)} ${card.unit.name} a statement`;
  }

  // Steps for the rewards.
  if (excludedCat && !best.rule) {
    steps.push(`No ${card.unit.name} on ${spend.category.replace(/_/g, ' ')}`);
  } else if (best.rule) {
    const label = best.on ? `${best.on.label} + ${best.rule.label}` : best.rule.label;
    steps.push(`${label} → ${fmtUnits(earned, card)}`);
  } else {
    const b = card.base;
    const rateText = 'pct' in b ? `${b.pct}%` : `${b.pts} per ${s}${b.per}`;
    steps.push(`Base rate ${rateText} → ${fmtUnits(earned, card)}`);
  }
  if (best.capped) steps.push(`Limited by: ${best.capped}`);

  const usual = card.unit.kind === 'cashback' ? 1 : card.unit.usual;
  const bestVal = card.unit.kind === 'cashback' ? 1 : (card.unit.best ?? card.unit.usual);
  const rewards = money(earned * usual);
  const rewardsBest = money(earned * bestVal);
  if (card.unit.kind !== 'cashback' && earned > 0) {
    steps.push(
      `${fmtUnits(earned, card)} at ${s}${rateOf(usual)} each, as ${card.unit.usualHow} = ${s}${cash(rewards, card.cur)}`,
    );
  }

  // Fuel surcharge waiver.
  let waiver = 0;
  const fuelHere =
    !card.fuel?.merchants?.length || (!!route.merchant && card.fuel.merchants.includes(route.merchant));
  if (
    card.fuel &&
    fuelHere &&
    spend.category === 'fuel' &&
    spend.amount >= card.fuel.min &&
    spend.amount <= card.fuel.max
  ) {
    waiver = money((spend.amount * card.fuel.pct) / 100);
    if (card.fuel.capPerMonth !== undefined) waiver = Math.min(waiver, card.fuel.capPerMonth);
    steps.push(`Fuel surcharge waived: ${s}${cash(waiver, card.cur)}`);
  }

  // Foreign currency markup.
  let markup = 0;
  if (spend.intl && card.forex) {
    markup = money((spend.amount * card.forex) / 100);
    steps.push(`Foreign currency markup ${card.forex}%: −${s}${cash(markup, card.cur)}`);
  }

  const total = money(rewards + discount + waiver - markup);
  const totalBest = money(rewardsBest + discount + waiver - markup);
  return {
    cardId: card.id,
    route,
    units: earned,
    unitName: card.unit.name,
    rewards,
    rewardsBest,
    discount,
    waiver,
    markup,
    total,
    totalBest,
    pct: spend.amount > 0 ? Math.round((total / spend.amount) * 1000) / 10 : 0,
    rule: best.rule ? { id: best.rule.id, label: best.rule.label, note: best.rule.note } : null,
    offer: offer ? { id: offer.id, label: offer.label, how: offer.how } : null,
    steps,
    caps: [...new Set(caps)],
    excluded: excludedCat && !best.rule && !offer ? `No ${card.unit.name} on this kind of spend` : null,
  };
}

/** Every way the card could be used for this spend. */
export function routes(card: CardRules, spend: Spend, file: Pick<RulesFile, 'alternatives'>): Route[] {
  const merchant = spend.merchant ?? null;
  const out: Route[] = [{ merchant, via: null }];
  for (const alt of (merchant && file.alternatives[merchant]) || []) out.push({ merchant: alt, via: null });
  const vias = new Set(card.rules.map((r) => r.on.via).filter((v): v is string => !!v));
  for (const v of card.offers ?? []) if (v.on.via) vias.add(v.on.via);
  for (const via of vias) out.push({ merchant, via });
  return out;
}

/** Ranks the given cards for a spend. */
export function advise(
  spend: Spend,
  cards: CardRules[],
  file: Pick<RulesFile, 'alternatives'>,
): CardAdvice[] {
  const advice: CardAdvice[] = cards.map((card) => {
    if (card.cur !== spend.cur) {
      return { cardId: card.id, comparable: false, reason: `Billed in ${card.cur}`, best: null, others: [] };
    }
    const outs = routes(card, spend, file)
      .map((r) => evaluate(card, spend, r))
      // A portal or other seller only counts when it beats paying directly.
      .filter((o, i, all) => i === 0 || o.total > all[0]!.total);
    outs.sort((a, b) => b.total - a.total || b.totalBest - a.totalBest);
    const [best, ...others] = outs;
    return { cardId: card.id, comparable: true, best: best ?? null, others };
  });
  return advice.sort((a, b) => {
    if (a.comparable !== b.comparable) return a.comparable ? -1 : 1;
    return (b.best?.total ?? 0) - (a.best?.total ?? 0) || (b.best?.totalBest ?? 0) - (a.best?.totalBest ?? 0);
  });
}
