// RBL Bank. Checked 2026-12-11 against each card's page on rbl.bank.in (rendered), the product
// T&C PDFs on webassets.rbl.bank.in (including the exclusions that apply from 1 December 2026)
// and RBL's own value calculators, which give the rupee value RBL uses for each card's points.

const CHECKED = '2026-12-11';
const page = (title, slug) => ({
  title,
  url: `https://www.rbl.bank.in/personal-banking/cards/credit-cards/${slug}`,
});
const doc = (title, path) => ({ title, url: `https://webassets.rbl.bank.in/document/${path}` });
const calc = (title, slug) => ({
  title: `${title} value calculator (RBL)`,
  url: `https://webassets.rbl.bank.in/value-calculator/${slug}/index.html`,
});
const points = (usual) => ({
  kind: 'points',
  name: 'Reward Points',
  usual,
  usualHow: `flights, hotels and vouchers on RBL Rewards (₹${usual.toFixed(2)} a point, the value RBL’s own calculator uses; ₹99 + GST per redemption day)`,
});
/** Excluded from points from 1 Dec 2026 (fuel & auto, insurance, railways, education, wallets, government, quasi-cash). */
const RBL_NONE = ['fuel', 'insurance', 'rail', 'education', 'wallet', 'government'];
const FUEL = (cap) => ({ pct: 1, min: 500, max: 4000, capPerMonth: cap });

export default [
  {
    id: 'rbl-world-safari',
    checked: CHECKED,
    sources: [
      page('World Safari Credit Card', 'world-safari-credit-card'),
      doc('World Safari T&C', 'pdfs/terms-world-safari-card.pdf'),
      calc('World Safari', 'world-safari-credit-card'),
    ],
    cur: 'INR',
    unit: { ...points(0.3), name: 'Travel Points' },
    base: { pts: 2, per: 100 },
    blocks: true,
    rules: [
      {
        id: 'travel',
        label: '5 points per ₹100 on travel (airlines, hotels, transport), in India or abroad',
        on: { categories: ['flights', 'hotels', 'travel', 'cabs', 'bus', 'transit'] },
        rate: { pts: 5, per: 100 },
        force: true,
      },
      {
        id: 'intl',
        label: 'No points on other international spends',
        on: { intl: true },
        rate: { pts: 0, per: 100 },
        force: true,
      },
    ],
    none: ['fuel', 'insurance', 'rail', 'wallet', 'utilities', 'rent'],
    fuel: FUEL(250),
    forex: 0,
    fee: { joining: 3000, annual: 3000, waiver: 'No spend waiver; a ₹3,000 MakeMyTrip voucher when you join' },
    milestones: [
      '10,000 points on ₹2.5 lakh spend in a card year',
      '15,000 more points on ₹5 lakh',
      '₹10,000 voucher (Taj, Amazon, Croma, MakeMyTrip, Myntra) on ₹7.5 lakh',
    ],
    perks: [
      '0% foreign currency mark-up',
      '2 domestic lounge visits a quarter after ₹35,000 spend the quarter before',
      'Priority Pass with 2 international lounge visits a year',
    ],
    notes: [
      'Travel means airline, hotel and transport merchant codes. Utilities and rent earn no points (World Safari T&C 3.4d).',
    ],
  },
  {
    id: 'rbl-platinum-maxima-plus',
    checked: CHECKED,
    sources: [
      page('Platinum Maxima Plus Credit Card', 'platinum-maxima-plus-credit-card'),
      doc('Platinum Maxima Plus T&C', 'credit-cards/terms-conditions-platinum-maxima-plus.pdf'),
      calc('Platinum Maxima Plus', 'platinum-maxima-plus-credit-card'),
    ],
    cur: 'INR',
    unit: points(0.28),
    base: { pts: 2, per: 100 },
    blocks: true,
    rules: [
      {
        id: '5x',
        label: '10 points per ₹100 on dining, entertainment, groceries and international spends',
        on: { categories: ['dining', 'food_delivery', 'movies', 'entertainment', 'groceries'] },
        rate: { pts: 8, per: 100 },
        bonus: true,
        group: 'accelerated',
      },
      {
        id: '5x-intl',
        label: '10 points per ₹100 on international spends',
        on: { intl: true },
        rate: { pts: 8, per: 100 },
        bonus: true,
        group: 'accelerated',
      },
    ],
    groups: {
      accelerated: {
        max: 800,
        unit: 'pts',
        per: 'month',
        what: 'bonus',
        label: '10X categories capped at 1,000 points a month',
      },
    },
    none: RBL_NONE,
    forex: 3.5,
    offers: [
      {
        id: 'bms',
        label: 'One free movie ticket (up to ₹200) a month on BookMyShow',
        on: { categories: ['movies'], merchants: ['bookmyshow'] },
        kind: 'bogo',
        value: 200,
        limit: { count: 1, per: 'month' },
        how: 'Book 2 or more tickets on BookMyShow; primary card only',
      },
    ],
    fee: { joining: 2500, annual: 2500, waiver: 'No spend waiver; 10,000 welcome points when the fee is paid' },
    milestones: ['10,000 points each at ₹2 lakh, ₹3.5 lakh and ₹5 lakh spent in a card year'],
    perks: ['2 domestic lounge visits a quarter after ₹35,000 spend the quarter before'],
    notes: [
      'RBL caps the 10X categories at 1,000 points a month; this assumes spends beyond that still earn the base 2 points.',
      'Utility bills (MCC 4900) and rent (6513) earn only the base rate.',
    ],
  },
  {
    id: 'rbl-shoprite',
    checked: CHECKED,
    sources: [
      page('ShopRite Credit Card', 'shoprite-credit-card'),
      doc('ShopRite T&C', 'credit-cards/tnc-shoprite-credit-card.pdf'),
      calc('ShopRite', 'shoprite-credit-card'),
    ],
    cur: 'INR',
    unit: points(0.25),
    base: { pts: 1, per: 100 },
    blocks: true,
    rules: [
      {
        id: 'grocery',
        label: '20 points per ₹100 on groceries (5% back)',
        on: { categories: ['groceries'] },
        rate: { pts: 19, per: 100 },
        bonus: true,
        cap: { max: 950, unit: 'pts', per: 'month', what: 'bonus' },
        note: 'Grocery points stop at 1,000 a calendar month; after that groceries earn 1 point per ₹100.',
      },
    ],
    none: RBL_NONE,
    fuel: FUEL(100),
    forex: 3.5,
    offers: [
      {
        id: 'bms',
        label: '10% off movie tickets on BookMyShow (up to ₹100)',
        on: { categories: ['movies'], merchants: ['bookmyshow'] },
        kind: 'pct',
        value: 10,
        max: 100,
        limit: { count: 15, per: 'year' },
        how: 'Pick the RBL Bank 10% offer on BookMyShow',
      },
    ],
    fee: { joining: 500, annual: 500, waiver: 'Waived on ₹1.5 lakh spend in a card year' },
    notes: ['2,000 welcome points when the fee is paid.'],
  },
  {
    id: 'rbl-cookies',
    checked: CHECKED,
    sources: [
      page('Cookies Credit Card', 'cookies-credit-card'),
      doc('Cookies T&C', 'credit-cards/terms-conditions-cookies.pdf'),
      calc('Cookies', 'cookies-credit-card'),
    ],
    cur: 'INR',
    unit: points(0.2),
    base: { pts: 1, per: 100 },
    blocks: true,
    rules: [
      {
        id: 'online',
        label: '5 points per ₹100 online',
        on: { channel: 'online' },
        rate: { pts: 5, per: 100 },
      },
    ],
    none: RBL_NONE,
    fuel: FUEL(150),
    forex: 3.5,
    offers: [
      ...[
        ['zomato', 'Zomato'],
        ['uber', 'Uber'],
        ['myntra', 'Myntra'],
      ].map(([m, name]) => ({
        id: `cb-${m}`,
        label: `10% cashback on ${name} (up to ₹300 a month)`,
        on: { merchants: [m] },
        kind: 'pct',
        value: 10,
        max: 300,
        min: 101,
        how: `Pay on ${name} with the card; credited within 60 days`,
        needs: 'Up to ₹300 a calendar month per brand, ₹900 in all',
      })),
      {
        id: 'bms',
        label: '10% off on BookMyShow (up to ₹300 a month)',
        on: { categories: ['movies'], merchants: ['bookmyshow'] },
        kind: 'pct',
        value: 10,
        max: 300,
        how: 'Book on the BookMyShow app or website',
        needs: 'Up to ₹300 a calendar month',
      },
    ],
    fee: { joining: 100, annual: 1200, waiver: '₹100 + GST a month; next month free after ₹5,000 spend in a month' },
    milestones: ['₹1,000 voucher on ₹2 lakh spend in a card year, ₹5,000 voucher on ₹5 lakh'],
    notes: ['₹1,000 welcome voucher for full-fee cardholders.'],
  },
];
