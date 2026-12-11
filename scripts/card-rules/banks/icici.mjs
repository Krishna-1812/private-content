// ICICI Bank. Checked 2026-12-11 against icici.bank.in product pages (rendered),
// the credit card MITC (reward capping, exclusions) and the Times Black T&C.

const B = 'https://www.icici.bank.in/personal-banking/cards/credit-card';
const MITC = {
  title: 'ICICI credit card MITC (reward capping & exclusions)',
  url: 'https://www.icici.bank.in/content/dam/icicibank/india/managed-assets/revamp-page-images/docs/pdf/mitc_cc.pdf',
};
const CHECKED = '2026-12-11';

/** No points on cash, rent, wallet reloads or fuel (MITC §4). Government counts as utilities. */
const NONE = ['rent', 'wallet', 'fuel'];

/** 1 point per ₹100 on utilities, government and insurance (in place of the base rate). */
const UTIL = {
  id: 'utility-insurance',
  label: '1 point per ₹100 on utilities, government & insurance',
  on: { categories: ['utilities', 'government', 'insurance'] },
  rate: { pts: 1, per: 100 },
  force: true,
};

/**
 * ICICI caps the *spend* that earns points each statement (MITC, from 15 Nov 2024 and 1 Feb 2026);
 * here they are turned into point caps at the card's rate.
 */
function spendCaps({ utility, insurance, grocery, transport }, rate) {
  const at = (spend, r) => Math.floor((spend * r) / 100);
  const fmt = (n) => `₹${n.toLocaleString('en-IN')}`;
  return [
    { on: { categories: ['utilities', 'government'] }, cap: { max: at(utility, 1), unit: 'pts', per: 'statement' }, label: `Points on up to ${fmt(utility)} of utility spends a statement` },
    { on: { categories: ['insurance'] }, cap: { max: at(insurance, 1), unit: 'pts', per: 'statement' }, label: `Points on up to ${fmt(insurance)} of insurance a statement` },
    { on: { categories: ['groceries', 'departmental'] }, cap: { max: at(grocery, rate), unit: 'pts', per: 'statement' }, label: `Points on up to ${fmt(grocery)} of grocery & department-store spends a statement` },
    { on: { categories: ['cabs', 'transit', 'rail', 'bus'] }, cap: { max: at(transport, rate), unit: 'pts', per: 'statement' }, label: `Points on up to ${fmt(transport)} of transport spends a statement` },
  ];
}

const POINT_025 = {
  kind: 'points',
  name: 'Reward Points',
  usual: 0.25,
  usualHow: 'ICICI rewards catalogue (about ₹0.25 a point; ICICI does not publish a fixed rate for this card)',
};

const inox = (id, pct, max, count) => ({
  id: `inox-${id}`,
  label: `${pct}% off movie tickets at INOX (up to ₹${max}, ${count}× a month)`,
  on: { categories: ['movies'], merchants: ['pvr'] },
  kind: 'pct',
  value: pct,
  max,
  limit: { count, per: 'month' },
  how: 'Pay at INOX (PVR INOX) with the card',
});
const bms = (id, kind, value, max, count) => ({
  id: `bms-${id}`,
  label:
    kind === 'bogo'
      ? `Buy one get one on BookMyShow (up to ₹${max} off, ${count}× a month)`
      : `${value}% off movie tickets on BookMyShow (up to ₹${max}, ${count}× a month)`,
  on: { merchants: ['bookmyshow'] },
  kind,
  value: kind === 'bogo' ? max : value,
  max,
  limit: { count, per: 'month' },
  how: 'Book on BookMyShow',
  needs: '₹25,000 spent on the card in the previous quarter',
});

export default [
  {
    id: 'icici-sapphiro',
    checked: CHECKED,
    sources: [{ title: 'ICICI Sapphiro product page', url: `${B}/sapphiro-card` }, MITC],
    cur: 'INR',
    unit: POINT_025,
    base: { pts: 2, per: 100 },
    blocks: true,
    rules: [{ id: 'intl', label: '4 points per ₹100 on international spends', on: { intl: true }, rate: { pts: 4, per: 100 } }, UTIL],
    none: NONE,
    baseCaps: spendCaps({ utility: 80000, insurance: 80000, grocery: 40000, transport: 20000 }, 2),
    offers: [bms('sapphiro', 'bogo', 0, 500, 2)],
    fuel: { pct: 1, min: 0, max: 4000 },
    fee: { joining: 6500, annual: 3500, waiver: 'Spend ₹6 lakh in a year' },
    perks: [
      '2 international lounge visits a year',
      '4 domestic lounge visits a quarter after ₹75,000 spend in the previous quarter',
      'A golf round or lesson for every ₹50,000 spent in a month (up to 4)',
    ],
    milestones: ['4,000 points at ₹4 lakh yearly spend, 2,000 more for each extra ₹1 lakh (up to 20,000)'],
  },
  {
    id: 'icici-rubyx',
    checked: CHECKED,
    sources: [{ title: 'ICICI Rubyx product page', url: `${B}/rubyx-credit-card` }, MITC],
    cur: 'INR',
    unit: POINT_025,
    base: { pts: 2, per: 100 },
    blocks: true,
    rules: [{ id: 'intl', label: '4 points per ₹100 on international spends', on: { intl: true }, rate: { pts: 4, per: 100 } }, UTIL],
    none: NONE,
    baseCaps: spendCaps({ utility: 80000, insurance: 80000, grocery: 40000, transport: 20000 }, 2),
    offers: [inox('rubyx', 25, 150, 2), bms('rubyx', 'pct', 25, 150, 2)],
    fuel: { pct: 1, min: 400, max: 4000 },
    fee: { joining: 3000, annual: 2000, waiver: 'Spend ₹3 lakh in a year' },
    perks: ['2 domestic lounge visits a quarter after ₹75,000 spend in the previous quarter', '8 railway lounge visits a year'],
    milestones: ['3,000 points at ₹3 lakh yearly spend, 1,500 more for each extra ₹1 lakh (up to 15,000)'],
  },
  {
    id: 'icici-coral',
    checked: CHECKED,
    sources: [{ title: 'ICICI Coral product page', url: `${B}/coral-credit-card` }, MITC],
    cur: 'INR',
    unit: POINT_025,
    base: { pts: 2, per: 100 },
    blocks: true,
    rules: [UTIL],
    none: NONE,
    baseCaps: spendCaps({ utility: 40000, insurance: 40000, grocery: 20000, transport: 10000 }, 2),
    offers: [inox('coral', 25, 100, 2), bms('coral', 'pct', 25, 100, 2)],
    fuel: { pct: 1, min: 400, max: 4000, merchants: ['hpcl'] },
    fee: { joining: 500, annual: 500, waiver: 'Spend ₹1.5 lakh in a year' },
    perks: ['1 domestic lounge visit a quarter after ₹75,000 spend in the previous quarter', '4 railway lounge visits a year'],
    milestones: ['2,000 points at ₹2 lakh yearly spend, 1,000 more for each extra ₹1 lakh (up to 10,000)'],
  },
  {
    id: 'icici-emeralde',
    checked: CHECKED,
    sources: [{ title: 'ICICI Emeralde Private Metal product page', url: `${B}/emeralde-private-metal-credit-card` }, MITC],
    cur: 'INR',
    unit: {
      kind: 'points',
      name: 'Reward Points',
      usual: 0.4,
      usualHow: 'statement credit (ICICI quotes ₹0.40 for its premium cards)',
      best: 1,
      bestHow: 'select rewards catalogue options (up to ₹1)',
    },
    base: { pts: 6, per: 200 },
    blocks: true,
    rules: [],
    none: ['rent', 'fuel', 'government', 'wallet'],
    baseCaps: [
      { on: { categories: ['groceries'] }, cap: { max: 1000, unit: 'pts', per: 'statement' }, label: 'Grocery points capped at 1,000 a statement' },
      { on: { categories: ['education'] }, cap: { max: 1000, unit: 'pts', per: 'statement' }, label: 'Education points capped at 1,000 a statement' },
      { on: { categories: ['utilities'] }, cap: { max: 1000, unit: 'pts', per: 'statement' }, label: 'Utility points capped at 1,000 a statement' },
      { on: { categories: ['insurance'] }, cap: { max: 5000, unit: 'pts', per: 'statement' }, label: 'Insurance points capped at 5,000 a statement' },
    ],
    fuel: { pct: 1, min: 0, max: 4000 },
    forex: 2,
    fee: { joining: 12499, annual: 12499, waiver: 'Spend ₹10 lakh in a year' },
    perks: ['Unlimited international and domestic lounge access', 'Taj Epicure Plus and EazyDiner Prime memberships', '12,500 points on joining'],
    notes: ['These are the Emeralde Private Metal rules.'],
  },
  {
    id: 'icici-emeralde-skywards',
    checked: CHECKED,
    sources: [{ title: 'Emirates Skywards ICICI Emeralde product page', url: `${B}/emirates-emeralde-credit-card` }, MITC],
    cur: 'INR',
    unit: {
      kind: 'miles',
      name: 'Skywards Miles',
      usual: 0.8,
      usualHow: 'Emirates award flights (typical value; varies by route and date)',
    },
    base: { pts: 2, per: 100 },
    blocks: true,
    rules: [],
    none: ['rent', 'wallet', 'fuel', 'insurance', 'utilities', 'government', 'education'],
    fee: { joining: 10000, annual: 10000 },
    perks: ['Unlimited international and domestic lounge access', 'Emirates Skywards Silver tier'],
    notes: ['Mile value is an estimate.'],
  },
  {
    id: 'icici-times-black',
    checked: CHECKED,
    sources: [
      { title: 'Times Black ICICI product page', url: `${B}/times-black-icici-credit-card` },
      {
        title: 'Times Black ICICI T&C',
        url: 'https://www.icici.bank.in/content/dam/icicibank/india/managed-assets/revamp-page-images/docs/pdf/times-black-icici-credit-card-terms-conditions.pdf',
      },
    ],
    cur: 'INR',
    unit: { kind: 'points', name: 'Reward Points', usual: 0.4, usualHow: 'statement credit (₹0.40 a point)', best: 1, bestHow: 'select rewards (up to ₹1)' },
    base: { pts: 2, per: 100 },
    blocks: true,
    rules: [{ id: 'intl', label: '2.5% back in points on international spends', on: { intl: true }, rate: { pts: 2.5, per: 100 } }],
    none: NONE,
    baseCaps: [{ on: { categories: ['utilities', 'government', 'insurance'] }, cap: { max: 5000, unit: 'pts', per: 'statement' }, label: 'Utility & similar spends capped at 5,000 points a statement' }],
    fuel: { pct: 1, min: 0, max: 4000 },
    forex: 1.49,
    fee: { joining: 20000, annual: 20000, waiver: 'Spend ₹25 lakh in a year' },
    perks: ['Zomato Gold membership', '₹10,000 Tata CLiQ Luxury gift card', 'Low 1.49% forex markup'],
  },
  {
    id: 'icici-amazon-pay',
    checked: CHECKED,
    sources: [{ title: 'Amazon Pay ICICI product page', url: `${B}/amazon-pay-credit-card` }],
    cur: 'INR',
    unit: { kind: 'cashback', name: 'Amazon Pay balance', usual: 1, usualHow: 'Amazon Pay balance (1 point = ₹1)' },
    base: { pct: 1 },
    rules: [
      {
        id: 'amazon',
        label: '5% on Amazon.in (Prime members; 3% without Prime)',
        on: { merchants: ['amazon'] },
        rate: { pct: 5 },
        note: 'Assumes Amazon Prime; without Prime it is 3%.',
      },
      {
        id: 'partners',
        label: '2% at Amazon Pay partner merchants (with "Login and Pay with Amazon")',
        on: { via: 'amazon_app', categories: ['online_shopping', 'food_delivery', 'travel', 'flights', 'hotels', 'entertainment', 'movies', 'cabs'] },
        rate: { pct: 2 },
      },
    ],
    none: [],
    fuel: { pct: 1, min: 400, max: 4000 },
    forex: 1.99,
    fee: { joining: 0, annual: 0, waiver: 'Lifetime free' },
    notes: ['Some categories (e.g. EMI) earn nothing per the card T&C.'],
  },
  {
    id: 'icici-makemytrip',
    checked: CHECKED,
    sources: [{ title: 'MakeMyTrip ICICI Platinum product page', url: `${B}/makemytrip/platinum-credit-card` }, MITC],
    cur: 'INR',
    unit: { kind: 'coins', name: 'myCash', usual: 1, usualHow: 'MakeMyTrip myCash (1 = ₹1 on MakeMyTrip bookings)' },
    base: { pts: 1, per: 200 },
    blocks: true,
    rules: [
      { id: 'hotels', label: '3 myCash per ₹200 on hotels at MakeMyTrip', on: { merchants: ['makemytrip'], categories: ['hotels'] }, rate: { pts: 3, per: 200 } },
      { id: 'flights', label: '2 myCash per ₹200 on flights at MakeMyTrip', on: { merchants: ['makemytrip'], categories: ['flights'] }, rate: { pts: 2, per: 200 } },
    ],
    none: ['rent', 'wallet'],
    baseCaps: [{ on: { categories: ['insurance'] }, cap: { max: 1000, unit: 'pts', per: 'year' }, label: 'Insurance capped at 1,000 points a year' }],
    perks: ['1 domestic lounge visit a quarter after ₹75,000 spend in the previous quarter', 'MakeMyTrip holiday voucher and ₹500 myCash on joining'],
    milestones: ['1,000 myCash at ₹2.5 lakh spend; 1,000 myCash on ₹50,000 spent on MakeMyTrip'],
    notes: ['Fuel earns myCash on this card (an MITC exception).'],
  },
  {
    id: 'icici-makemytrip-signature',
    checked: CHECKED,
    sources: [{ title: 'MakeMyTrip ICICI Signature product page', url: `${B}/makemytrip/signature-credit-card` }, MITC],
    cur: 'INR',
    unit: { kind: 'coins', name: 'myCash', usual: 1, usualHow: 'MakeMyTrip myCash (1 = ₹1 on MakeMyTrip bookings)' },
    base: { pts: 1.25, per: 200 },
    blocks: true,
    rules: [
      { id: 'hotels', label: '4 myCash per ₹200 on hotels at MakeMyTrip', on: { merchants: ['makemytrip'], categories: ['hotels'] }, rate: { pts: 4, per: 200 } },
      { id: 'flights', label: '2 myCash per ₹200 on flights at MakeMyTrip', on: { merchants: ['makemytrip'], categories: ['flights'] }, rate: { pts: 2, per: 200 } },
    ],
    none: ['rent', 'wallet'],
    baseCaps: [{ on: { categories: ['insurance'] }, cap: { max: 1000, unit: 'pts', per: 'year' }, label: 'Insurance capped at 1,000 points a year' }],
    perks: ['1 international lounge visit a year', '2 domestic lounge visits a quarter after ₹75,000 spend in the previous quarter', '1 railway lounge visit a quarter'],
    milestones: ['1,100 myCash at ₹2.5 lakh and 4,000 myCash at ₹5 lakh yearly spend'],
  },
  {
    id: 'icici-platinum',
    checked: CHECKED,
    sources: [{ title: 'ICICI Platinum Chip product page', url: `${B}/platinum-chip-credit-card` }, MITC],
    cur: 'INR',
    unit: POINT_025,
    base: { pts: 2, per: 100 },
    blocks: true,
    rules: [UTIL],
    none: NONE,
    baseCaps: spendCaps({ utility: 40000, insurance: 40000, grocery: 20000, transport: 10000 }, 2),
    fuel: { pct: 1, min: 400, max: 4000, merchants: ['hpcl'] },
    fee: { joining: 0, annual: 0, waiver: 'Lifetime free' },
  },
];
