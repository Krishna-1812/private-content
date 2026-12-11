// Chase (US). Checked 2026-12-11 against each card's page on creditcards.chase.com (rendered) and
// the Freedom Unlimited pricing and terms. Amounts in USD.
import { AGGREGATORS, NOT_SUPERMARKETS, STREAMING } from '../us-common.mjs';

const CHECKED = '2026-12-11';
const page = (title, path) => ({ title, url: `https://creditcards.chase.com/${path}` });
const UR = (best, bestHow) => ({
  kind: 'points',
  name: 'Ultimate Rewards points',
  usual: 0.01,
  usualHow: 'cash back or statement credit (1¢ a point)',
  ...(best ? { best, bestHow } : {}),
});
const CASH = {
  kind: 'cashback',
  name: 'cash back',
  usual: 1,
  usualHow: 'statement credit or deposit (no minimum)',
};
const TRAVEL = ['flights', 'hotels', 'travel'];
const chaseTravel = (pts, label) => ({
  id: 'chase-travel',
  label,
  on: { categories: TRAVEL, via: 'chase_travel' },
  rate: pts.pct !== undefined ? pts : { pts, per: 1 },
});

export default [
  {
    id: 'chase-sapphire-reserve',
    checked: CHECKED,
    sources: [page('Chase Sapphire Reserve', 'rewards-credit-cards/sapphire/reserve')],
    cur: 'USD',
    unit: UR(0.02, 'Points Boost: up to 2¢ a point on select flights and hotels through Chase Travel'),
    base: { pts: 1, per: 1 },
    rules: [
      chaseTravel(8, '8x on Chase Travel, including The Edit'),
      {
        id: 'direct',
        label: '4x on flights and hotels booked direct',
        on: { categories: ['flights', 'hotels'], notMerchants: AGGREGATORS },
        rate: { pts: 4, per: 1 },
      },
      { id: 'dining', label: '3x on dining', on: { categories: ['dining', 'food_delivery'] }, rate: { pts: 3, per: 1 } },
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 795 },
    perks: [
      '$300 annual travel credit (those purchases earn no points)',
      'Up to $500 a year for stays booked through The Edit',
      'Chase Sapphire Lounges and Priority Pass',
    ],
    notes: ['5x on Lyft (through 30 Sep 2027) and 10x on eligible Peloton equipment over $150.'],
  },
  {
    id: 'chase-sapphire-preferred',
    checked: CHECKED,
    sources: [page('Chase Sapphire Preferred', 'rewards-credit-cards/sapphire/preferred')],
    cur: 'USD',
    unit: UR(),
    base: { pts: 1, per: 1 },
    rules: [
      chaseTravel(5, '5x on Chase Travel'),
      {
        id: '3x',
        label: '3x on dining, and on gas and EV charging',
        on: { categories: ['dining', 'food_delivery', 'fuel'] },
        rate: { pts: 3, per: 1 },
      },
      {
        id: 'streaming',
        label: '3x on top streaming services',
        on: { merchants: STREAMING },
        rate: { pts: 3, per: 1 },
      },
      {
        id: 'online-grocery',
        label: '3x on online groceries (not Target, Walmart or wholesale clubs)',
        on: { categories: ['groceries'], channel: 'online', notMerchants: NOT_SUPERMARKETS },
        rate: { pts: 3, per: 1 },
      },
      { id: 'travel', label: '2x on other travel', on: { categories: [...TRAVEL, 'cabs', 'transit', 'rail', 'bus'] }, rate: { pts: 2, per: 1 } },
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 95 },
    perks: ['$100 a year for hotels booked through Chase Travel', 'DashPass membership'],
    notes: ['“Streaming” means the major services (Netflix, Hulu, Disney+ and the like); other entertainment earns 1x.', '5x on Lyft through 30 Sep 2027.'],
  },
  {
    id: 'chase-freedom-unlimited',
    checked: CHECKED,
    sources: [
      page('Chase Freedom Unlimited', 'cash-back-credit-cards/freedom/unlimited'),
      {
        title: 'Freedom Unlimited pricing and terms',
        url: 'https://sites.chase.com/services/creatives/pricingandterms.html/content/dam/pricingandterms/LGC61498.html',
      },
    ],
    cur: 'USD',
    unit: CASH,
    base: { pct: 1.5 },
    rules: [
      chaseTravel({ pct: 5 }, '5% on Chase Travel'),
      { id: 'dining-drug', label: '3% on dining and drugstores', on: { categories: ['dining', 'food_delivery', 'health'] }, rate: { pct: 3 } },
    ],
    none: [],
    forex: 3,
    fee: { joining: 0, annual: 0 },
  },
  {
    id: 'chase-freedom-flex',
    checked: CHECKED,
    sources: [page('Chase Freedom Flex', 'cash-back-credit-cards/freedom/flex')],
    cur: 'USD',
    unit: CASH,
    base: { pct: 1 },
    rules: [
      chaseTravel({ pct: 5 }, '5% on Chase Travel'),
      { id: 'dining-drug', label: '3% on dining and drugstores', on: { categories: ['dining', 'food_delivery', 'health'] }, rate: { pct: 3 } },
      {
        id: 'q4-2026',
        label: '5% on groceries and dining (Oct–Dec 2026, once activated)',
        on: { categories: ['groceries', 'dining', 'food_delivery'], notMerchants: NOT_SUPERMARKETS },
        rate: { pct: 5 },
        cap: { max: 60, unit: 'money', per: 'quarter', what: 'bonus' },
        until: '2026-12-31',
        note: 'Activate the quarter first. 5% on the first $1,500 of combined purchases; Walmart, Target and warehouse clubs don’t count as grocery stores.',
      },
      {
        id: 'q1-2027',
        label: '5% on top streaming services (Jan–Mar 2027, once activated)',
        on: { merchants: STREAMING },
        rate: { pct: 5 },
        cap: { max: 60, unit: 'money', per: 'quarter', what: 'bonus' },
        from: '2027-01-01',
        until: '2027-03-31',
        note: 'Activate the quarter first. 5% on the first $1,500 of combined purchases.',
      },
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 0 },
  },
  {
    id: 'chase-prime-visa',
    checked: CHECKED,
    sources: [page('Prime Visa', 'cash-back-credit-cards/amazon')],
    cur: 'USD',
    unit: CASH,
    base: { pct: 1 },
    rules: [
      {
        id: 'amazon',
        label: '5% at Amazon, Prime Video and Whole Foods',
        on: { merchants: ['amazon', 'whole_foods', 'prime_video'] },
        rate: { pct: 5 },
      },
      chaseTravel({ pct: 5 }, '5% on Chase Travel'),
      {
        id: '2x',
        label: '2% at gas stations, restaurants and on local transit and rideshare',
        on: { categories: ['fuel', 'dining', 'food_delivery', 'transit', 'cabs'] },
        rate: { pct: 2 },
      },
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 0, waiver: 'Needs an Amazon Prime membership; without it, 3% instead of 5%' },
  },
];
