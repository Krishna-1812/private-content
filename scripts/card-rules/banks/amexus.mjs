// American Express (US). Checked 2026-12-11 against each card's page and its Rates & Fees /
// offer terms on americanexpress.com, and Amex's rewards-info category definitions.
// Point values from Amex's "How much are Membership Rewards points worth?" page:
// 0.6¢ a point to cover charges on the statement, 1¢ a point on flights booked through Amex Travel.
import { AGGREGATORS, NOT_SUPERMARKETS, ONLINE_RETAIL, STREAMING } from '../us-common.mjs';

const CHECKED = '2026-12-11';
const card = (title, path) => ({ title, url: `https://www.americanexpress.com/us/credit-cards/card/${path}/` });
const terms = (title, path) => ({
  title: `${title} rates, fees and offer terms`,
  url: `https://www.americanexpress.com/en-us/credit-cards/apply/terms/personal/${path}`,
});
const VALUES = {
  title: 'How much are Membership Rewards points worth? (Amex)',
  url: 'https://www.americanexpress.com/en-us/credit-cards/credit-intel/american-express-points-value/',
};
const CATEGORIES = { title: 'Amex rewards categories (rewards-info)', url: 'https://www.americanexpress.com/us/rewards-info/retail.html' };

const MR = {
  kind: 'points',
  name: 'Membership Rewards points',
  usual: 0.006,
  usualHow: 'covering charges on your statement (0.6¢ a point)',
  best: 0.01,
  bestHow: 'flights booked through Amex Travel with Pay with Points (1¢ a point)',
};
const REWARD_DOLLARS = {
  kind: 'cashback',
  name: 'cash back',
  usual: 1,
  usualHow: 'Reward Dollars as a statement credit',
};
const US = { intl: false };

export default [
  {
    id: 'amex-platinum',
    checked: CHECKED,
    sources: [card('The Platinum Card', 'platinum'), terms('Platinum Card', 'platinum-card/'), VALUES],
    cur: 'USD',
    unit: MR,
    base: { pts: 1, per: 1 },
    rules: [
      {
        id: 'flights-amex',
        label: '5X on flights booked through Amex Travel',
        on: { categories: ['flights'], via: 'amex_travel' },
        rate: { pts: 5, per: 1 },
        group: 'flights',
      },
      {
        id: 'flights-direct',
        label: '5X on flights booked direct with the airline',
        on: { categories: ['flights'], notMerchants: AGGREGATORS },
        rate: { pts: 5, per: 1 },
        group: 'flights',
      },
      {
        id: 'hotels',
        label: '5X on prepaid hotels booked through Amex Travel',
        on: { categories: ['hotels'], via: 'amex_travel' },
        rate: { pts: 5, per: 1 },
      },
    ],
    groups: {
      flights: { label: '5X flights: on up to $500,000 a year', max: 2000000, unit: 'pts', per: 'year', what: 'bonus' },
    },
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 895 },
    perks: [
      '$600 a year in hotel credits (Fine Hotels + Resorts or The Hotel Collection through Amex Travel)',
      '$400 a year at U.S. Resy restaurants ($100 a quarter, enrol first)',
      '$200 airline fee credit, $200 Uber Cash, $300 digital entertainment credit',
      'Centurion Lounges, Priority Pass and the Global Lounge Collection',
    ],
    notes: ['Hotels booked anywhere other than Amex Travel, or paid at the hotel, earn 1X.'],
  },
  {
    id: 'amex-gold',
    checked: CHECKED,
    sources: [card('American Express Gold Card', 'gold-card'), terms('Gold Card', 'gold-card/'), VALUES, CATEGORIES],
    cur: 'USD',
    unit: MR,
    base: { pts: 1, per: 1 },
    rules: [
      {
        id: 'restaurants',
        label: '4X at restaurants worldwide (incl. U.S. takeout and delivery)',
        on: { categories: ['dining', 'food_delivery'] },
        rate: { pts: 4, per: 1 },
        cap: { max: 150000, unit: 'pts', per: 'year', what: 'bonus' },
        note: 'On the first $50,000 a year, then 1X. Bars, bakeries and restaurants inside hotels or venues don’t count.',
      },
      {
        id: 'supermarkets',
        label: '4X at U.S. supermarkets',
        on: { categories: ['groceries'], notMerchants: NOT_SUPERMARKETS, ...US },
        rate: { pts: 4, per: 1 },
        cap: { max: 75000, unit: 'pts', per: 'year', what: 'bonus' },
        note: 'On the first $25,000 a year, then 1X. Superstores, warehouse clubs and convenience stores don’t count.',
      },
      {
        id: 'hotels',
        label: '5X on prepaid hotels booked through Amex Travel',
        on: { categories: ['hotels'], via: 'amex_travel' },
        rate: { pts: 5, per: 1 },
      },
      {
        id: 'flights-amex',
        label: '3X on flights booked through Amex Travel',
        on: { categories: ['flights'], via: 'amex_travel' },
        rate: { pts: 3, per: 1 },
      },
      {
        id: 'flights-direct',
        label: '3X on flights booked direct with the airline',
        on: { categories: ['flights'], notMerchants: AGGREGATORS },
        rate: { pts: 3, per: 1 },
      },
      {
        id: 'amex-travel',
        label: '2X on prepaid car rentals and cruises through Amex Travel',
        on: { categories: ['travel'], via: 'amex_travel' },
        rate: { pts: 2, per: 1 },
      },
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 325 },
    perks: [
      '$120 dining credit ($10 a month at Grubhub, Five Guys, The Cheesecake Factory and others)',
      '$120 Uber Cash ($10 a month)',
      '$100 a year at U.S. Resy restaurants, $84 a year at Dunkin’',
    ],
  },
  {
    id: 'amex-green',
    checked: CHECKED,
    open: false,
    sources: [
      {
        title: 'American Express Green Card review (NerdWallet), Amex’s card page having been withdrawn',
        url: 'https://www.nerdwallet.com/credit-cards/reviews/american-express-green',
      },
      VALUES,
    ],
    cur: 'USD',
    unit: MR,
    base: { pts: 1, per: 1 },
    rules: [
      {
        id: '3x',
        label: '3X at restaurants, on travel and on transit',
        on: { categories: ['dining', 'food_delivery', 'flights', 'hotels', 'travel', 'transit', 'cabs', 'rail', 'bus'] },
        rate: { pts: 3, per: 1 },
      },
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 150 },
    notes: [
      'Closed to new applicants since July 2026 (renamed Classic Green). Amex no longer publishes its terms, so these are the last published rates; check your own card’s benefits page.',
    ],
  },
  {
    id: 'amex-blue-cash-preferred',
    checked: CHECKED,
    sources: [
      card('Blue Cash Preferred', 'blue-cash-preferred'),
      terms('Blue Cash Preferred', 'blue-cash-preferred-credit-card/25200-10-0'),
      CATEGORIES,
    ],
    cur: 'USD',
    unit: REWARD_DOLLARS,
    base: { pct: 1 },
    rules: [
      {
        id: 'supermarkets',
        label: '6% at U.S. supermarkets',
        on: { categories: ['groceries'], notMerchants: NOT_SUPERMARKETS, ...US },
        rate: { pct: 6 },
        cap: { max: 300, unit: 'money', per: 'year', what: 'bonus' },
        note: 'On the first $6,000 a year, then 1%. Superstores, warehouse clubs, convenience stores and meal kits don’t count.',
      },
      {
        id: 'streaming',
        label: '6% on select U.S. streaming subscriptions',
        on: { merchants: STREAMING },
        rate: { pct: 6 },
      },
      {
        id: 'transit',
        label: '3% on transit: trains, taxis, rideshare, buses, tolls and parking',
        on: { categories: ['transit', 'cabs', 'rail', 'bus'] },
        rate: { pct: 3 },
      },
      {
        id: 'gas',
        label: '3% at U.S. gas stations',
        on: { categories: ['fuel'], notMerchants: NOT_SUPERMARKETS, ...US },
        rate: { pct: 3 },
      },
    ],
    none: [],
    forex: 2.7,
    fee: { joining: 0, annual: 95, waiver: '$0 for the first year' },
    perks: ['$120 a year on Disney+, Hulu or ESPN streaming ($10 a month)'],
  },
  {
    id: 'amex-blue-cash-everyday',
    checked: CHECKED,
    sources: [
      card('Blue Cash Everyday', 'blue-cash-everyday'),
      terms('Blue Cash Everyday', 'blue-cash-everyday-credit-card/25200-10-0'),
      CATEGORIES,
    ],
    cur: 'USD',
    unit: REWARD_DOLLARS,
    base: { pct: 1 },
    rules: [
      {
        id: 'supermarkets',
        label: '3% at U.S. supermarkets',
        on: { categories: ['groceries'], notMerchants: NOT_SUPERMARKETS, ...US },
        rate: { pct: 3 },
        cap: { max: 120, unit: 'money', per: 'year', what: 'bonus' },
        note: 'On the first $6,000 a year, then 1%.',
      },
      {
        id: 'online-retail',
        label: '3% on U.S. online retail',
        on: { categories: ONLINE_RETAIL, channel: 'online', ...US },
        rate: { pct: 3 },
        cap: { max: 120, unit: 'money', per: 'year', what: 'bonus' },
        note: 'Physical goods paid for online, on the first $6,000 a year, then 1%. Travel, restaurants and services don’t count.',
      },
      {
        id: 'gas',
        label: '3% at U.S. gas stations',
        on: { categories: ['fuel'], notMerchants: NOT_SUPERMARKETS, ...US },
        rate: { pct: 3 },
        cap: { max: 120, unit: 'money', per: 'year', what: 'bonus' },
        note: 'On the first $6,000 a year, then 1%.',
      },
    ],
    none: [],
    forex: 2.7,
    fee: { joining: 0, annual: 0 },
    perks: ['$84 a year on Disney+, Hulu or ESPN streaming ($7 a month)'],
  },
];
