// Kotak Mahindra Bank. Checked 2026-12-11 against each card's page on kotak.bank.in
// (features, value chart and FAQ tabs). Kotak Private and Wealth Signature are left out:
// Kotak publishes no earn rates for them.

const P = 'https://www.kotak.bank.in/en/personal-banking/cards/credit-cards';
const CHECKED = '2026-12-11';
const page = (title, slug) => ({ title, url: `${P}/${slug}.html` });

/** Kotak's post-June-2025 exclusions on its reward-point cards. */
const NO_RP = ['education', 'wallet', 'fuel', 'rent', 'government', 'insurance'];
const AIR_NONE = ['utilities', 'telecom', 'insurance', 'education', 'government', 'rent', 'fuel', 'wallet'];
const AIR_MILES = {
  kind: 'miles',
  name: 'Air Miles',
  usual: 0.5,
  usualHow: 'instant vouchers on Kotak Unbox (1 Air Mile = ₹0.50)',
  best: 1,
  bestHow: 'flights and hotels on Kotak Unbox (1 Air Mile = ₹1, up to 80% of the booking)',
};
const BLUCHIPS = {
  kind: 'points',
  name: 'IndiGo BluChips',
  usual: 1,
  usualHow: 'IndiGo flights (about ₹1 a BluChip; estimate)',
};
const INDIGO_NOTE =
  'On IndiGo bookings, IndiGo itself also gives every BluChip member 8 BluChips per ₹100, 4 more on its website or app, and up to 4 by tier — whatever card you pay with. Only the card’s own share is counted here.';

export default [
  {
    id: 'kotak-811',
    checked: CHECKED,
    sources: [
      page('Kotak 811 Credit Card', 'kotak-811-credit-card'),
      page('Kotak 811 Credit Card value chart', 'kotak-811-credit-card/value-chart'),
    ],
    cur: 'INR',
    unit: {
      kind: 'points',
      name: 'Reward Points',
      usual: 0.25,
      usualHow: 'vouchers and shopping on Kotak Unbox (Kotak’s value chart: 1 point = ₹0.25)',
    },
    base: { pts: 1, per: 100 },
    blocks: true,
    rules: [
      {
        id: 'online',
        label: '2 points per ₹100 online',
        on: { channel: 'online' },
        rate: { pts: 2, per: 100 },
      },
    ],
    none: NO_RP,
    baseCaps: [
      {
        on: { categories: ['utilities'] },
        cap: { max: 700, unit: 'pts', per: 'statement' },
        label: 'Points only on the first ₹35,000 of utility bills a statement',
      },
    ],
    fuel: { pct: 1, min: 500, max: 4000 },
    fee: { joining: 500, annual: 500, waiver: 'Spend ₹50,000 in the previous card year' },
    milestones: [
      '3 PVR tickets on ₹75,000 spent in a card year',
      '500 points on ₹3,000 spent in the first 30 days',
    ],
    perks: ['Railway surcharge waiver (1.8% on IRCTC, 2.5% at counters), up to ₹500 a year'],
    notes: [
      'Fuel surcharge waiver is capped at ₹3,500 a calendar year.',
      'Utility, education, wallet, government, insurance, gaming, fuel and rent spends don’t count towards the milestone.',
    ],
  },
  {
    id: 'kotak-cashback-plus',
    checked: CHECKED,
    sources: [page('Kotak Cashback+ Credit Card', 'kotak-cashback-plus-credit-card')],
    cur: 'INR',
    unit: {
      kind: 'cashback',
      name: 'cashback',
      usual: 1,
      usualHow: 'against your card bill on Kotak Unbox (1 point = ₹1)',
    },
    base: { pct: 0.5 },
    rules: [
      {
        id: 'online-5',
        label: '5% on online food delivery, groceries and entertainment',
        on: { channel: 'online', categories: ['food_delivery', 'groceries', 'movies', 'entertainment'] },
        rate: { pct: 5 },
        group: 'accelerated',
        note: 'Kotak’s FAQ lists only groceries and food delivery; the card page also lists entertainment.',
      },
      {
        id: 'fuel-3',
        label: '3% on fuel',
        on: { categories: ['fuel'] },
        rate: { pct: 3 },
        group: 'accelerated',
      },
    ],
    none: ['rent', 'utilities', 'insurance', 'education', 'government', 'wallet'],
    groups: {
      accelerated: {
        max: 750,
        unit: 'money',
        per: 'statement',
        label: '5% and 3% cashback together capped at ₹750 a statement',
        what: 'total',
      },
    },
    offers: [
      {
        id: 'pvr-bogo',
        label: 'Buy 1 get 1 on PVR INOX tickets',
        on: { merchants: ['pvr'], channel: 'online' },
        kind: 'bogo',
        value: 250,
        limit: { count: 1, per: 'month' },
        how: 'On the PVR or INOX app/website: Bank Offers → “Enjoy BOGO with Select Kotak Credit Cards”',
        needs: 'Valid till 31 March 2027',
      },
      {
        id: 'bms-20',
        label: '20% off on BookMyShow',
        on: { merchants: ['bookmyshow'] },
        kind: 'pct',
        value: 20,
        max: 150,
        min: 299,
        how: 'Apply the Kotak Cashback+ offer on BookMyShow',
      },
    ],
    fuel: { pct: 1, min: 500, max: 4000 },
    fee: { joining: 750, annual: 750, waiver: 'Spend ₹2 lakh in a card year' },
    notes: [
      'Once the ₹750 cap is hit, accelerated categories earn nothing more that cycle (not even 0.5%).',
      'On the RuPay variant, UPI spends earn 0.5%.',
      'Fuel surcharge waiver is capped at ₹3,500 a card year.',
    ],
  },
  {
    id: 'kotak-pvr-inox',
    checked: CHECKED,
    sources: [page('PVR INOX Kotak Credit Card', 'pvr-inox-kotak-credit-card')],
    cur: 'INR',
    unit: { kind: 'cashback', name: 'discount', usual: 1, usualHow: 'instant discount at PVR INOX' },
    base: { pct: 0 },
    rules: [],
    none: [],
    offers: [
      {
        id: 'pvr-5',
        label: '5% off PVR INOX movie tickets, every time',
        on: { merchants: ['pvr'] },
        kind: 'pct',
        value: 5,
        how: 'Pay with the card at PVR INOX (app, website or counter)',
      },
    ],
    milestones: ['1 PVR INOX ticket (worth up to ₹300) for every ₹10,000 spent in a monthly billing cycle'],
    perks: ['20% off food & drinks at PVR INOX, every time', 'Access to PVR INOX lounges'],
    notes: [
      'The card earns no points; its value is the PVR INOX discounts and free tickets.',
      'Rent, wallet and online gaming spends don’t count towards free tickets.',
    ],
  },
  {
    id: 'kotak-air',
    checked: CHECKED,
    sources: [page('Kotak Air Credit Card', 'kotak-air-credit-card')],
    cur: 'INR',
    unit: AIR_MILES,
    base: { pts: 1, per: 100 },
    blocks: true,
    rules: [
      {
        id: 'unbox-travel',
        label: '3 Air Miles per ₹100 on flights & hotels via Kotak Unbox',
        on: { categories: ['flights', 'hotels'], via: 'kotak_unbox' },
        rate: { pts: 3, per: 100 },
        cap: { max: 5000, unit: 'pts', per: 'statement', what: 'bonus' },
        note: 'Extra miles capped at 5,000 a statement (about ₹2.5 lakh of bookings).',
      },
    ],
    none: AIR_NONE,
    fuel: { pct: 1, min: 500, max: 5000 },
    fee: { joining: 999, annual: 999 },
    milestones: ['1,000 Air Miles on joining and on each renewal'],
    perks: ['4 domestic lounge visits a year (2 a quarter) after ₹60,000 spent in the previous quarter'],
    notes: ['Air Miles last 3 years.', 'Fuel surcharge waiver is capped at ₹3,500 a card year.'],
  },
  {
    id: 'kotak-air-plus',
    checked: CHECKED,
    sources: [page('Kotak Air+ Credit Card', 'kotak-air-plus-credit-card')],
    cur: 'INR',
    unit: AIR_MILES,
    base: { pts: 2, per: 100 },
    blocks: true,
    rules: [
      {
        id: 'unbox-travel',
        label: '5 Air Miles per ₹100 on flights & hotels via Kotak Unbox',
        on: { categories: ['flights', 'hotels'], via: 'kotak_unbox' },
        rate: { pts: 5, per: 100 },
        cap: { max: 15000, unit: 'pts', per: 'statement', what: 'bonus' },
        note: 'Accelerated miles capped at 15,000 a statement; after that, 2 per ₹100.',
      },
      {
        id: 'intl-none',
        label: 'No Air Miles on international spends',
        on: { intl: true },
        rate: { pts: 0, per: 100 },
        force: true,
      },
    ],
    none: AIR_NONE,
    fuel: { pct: 1, min: 400, max: 7500 },
    forex: 2,
    fee: { joining: 3000, annual: 3000 },
    milestones: ['2,500 Air Miles on joining and on each renewal'],
    perks: [
      '2 international lounge visits a year (Priority Pass)',
      '4 domestic lounge visits a year (2 a quarter)',
    ],
    notes: [
      'Kotak’s page doesn’t say whether the 15,000 cap counts all miles or only the extra; it is treated as the extra here.',
      'Fuel surcharge waiver is capped at ₹4,500 a card year.',
    ],
  },
  {
    id: 'kotak-indigo',
    checked: CHECKED,
    sources: [page('IndiGo Kotak Credit Card', 'indigo-credit-card')],
    cur: 'INR',
    unit: BLUCHIPS,
    base: { pts: 1, per: 100 },
    blocks: true,
    rules: [
      {
        id: 'indigo',
        label: '3 BluChips per ₹100 on IndiGo flights',
        on: { merchants: ['indigo'] },
        rate: { pts: 3, per: 100 },
      },
      {
        id: 'dining-ent',
        label: '2 BluChips per ₹100 on dining & entertainment',
        on: { categories: ['dining', 'movies', 'entertainment'] },
        rate: { pts: 2, per: 100 },
      },
    ],
    none: ['fuel', 'rent', 'wallet'],
    milestones: [
      '2,500-BluChip vouchers at ₹1.25 lakh, ₹2.5 lakh and ₹6 lakh spent in a card year',
      '2,500-BluChip voucher on joining and on each renewal',
    ],
    notes: [
      INDIGO_NOTE,
      'BluChip value is an estimate.',
      'Kotak excludes some categories by MCC without listing them all on the card page.',
    ],
  },
  {
    id: 'kotak-indigo-xl',
    checked: CHECKED,
    sources: [page('IndiGo Kotak Premium Credit Card', 'indigo-xl-credit-card')],
    cur: 'INR',
    unit: BLUCHIPS,
    base: { pts: 2, per: 100 },
    blocks: true,
    rules: [
      {
        id: 'indigo',
        label: '5 BluChips per ₹100 on IndiGo flights',
        on: { merchants: ['indigo'] },
        rate: { pts: 5, per: 100 },
      },
      {
        id: 'dining-ent',
        label: '3 BluChips per ₹100 on dining & entertainment',
        on: { categories: ['dining', 'movies', 'entertainment'] },
        rate: { pts: 3, per: 100 },
      },
    ],
    none: ['fuel', 'rent', 'wallet'],
    milestones: [
      '4,000-BluChip vouchers at ₹1.5 lakh, ₹4 lakh, ₹7.5 lakh and ₹12 lakh spent in a card year',
      '4,000-BluChip voucher and a 6E Eats voucher on joining and on each renewal',
    ],
    perks: ['8 domestic lounge visits a year (2 a quarter)'],
    notes: [
      INDIGO_NOTE,
      'BluChip value is an estimate.',
      'Kotak excludes some categories by MCC without listing them all on the card page.',
    ],
  },
  {
    id: 'kotak-white',
    checked: CHECKED,
    sources: [page('Kotak White Credit Card', 'white-credit-card')],
    cur: 'INR',
    unit: {
      kind: 'points',
      name: 'Reward Points',
      usual: 1,
      usualHow: 'Kotak Unbox catalogue (1 point = ₹1; ₹0.70 as cashback)',
    },
    base: { pct: 0 },
    rules: [],
    none: [],
    fuel: { pct: 1, min: 500, max: 7500 },
    fee: { joining: 3000, annual: 3000, waiver: 'Spend ₹5 lakh in a card year' },
    milestones: [
      'Points worth ₹2,000 at ₹2 lakh, ₹4,000 at ₹4 lakh, ₹6,000 at ₹6 lakh, ₹7,000 at ₹9 lakh and ₹8,000 at ₹12 lakh spent in a card year (₹27,000 in all)',
      'Points worth ₹1,500 on ₹30,000 spent in the first 60 days',
    ],
    perks: [
      'Priority Pass with 4 international lounge visits a year',
      '8 domestic lounge visits a year (2 a quarter)',
      'Railway surcharge waiver up to ₹500 a year',
    ],
    notes: [
      'Earns nothing per purchase: all the value comes from the spend milestones.',
      'Kotak changed how milestones are counted from 1 April 2026; the page links the new terms without listing them.',
      'Fuel surcharge waiver is capped at ₹3,500 a calendar year.',
    ],
  },
  {
    id: 'kotak-white-reserve',
    checked: CHECKED,
    sources: [page('Kotak White Reserve Credit Card', 'white-reserve-credit-card')],
    cur: 'INR',
    unit: {
      kind: 'points',
      name: 'White Pass value',
      usual: 1,
      usualHow: 'vouchers, flights and hotels, or cashback',
    },
    base: { pct: 0 },
    rules: [],
    none: [],
    fuel: { pct: 1, min: 400, max: 7500 },
    forex: 2,
    milestones: [
      'White Pass value of up to ₹2.5 lakh a year on spend milestones (Kotak doesn’t publish the table on its page)',
    ],
    perks: [
      'Unlimited lounge access worldwide for primary and add-on cardholders',
      'Club Marriott membership',
      '2 free golf rounds a month',
      'Lifestyle concierge',
    ],
    notes: [
      'Earns nothing per purchase: all the value comes from the spend milestones.',
      'Fuel surcharge waiver is capped at ₹4,500 a calendar year.',
    ],
  },
  {
    id: 'kotak-royale-signature',
    checked: CHECKED,
    sources: [
      page('Royale Signature Credit Card features', 'royale-signature-credit-card/features'),
      page('Royale Signature reward redemption', 'royale-signature-credit-card/reward-redemption'),
    ],
    cur: 'INR',
    unit: {
      kind: 'points',
      name: 'Reward Points',
      usual: 0.2,
      usualHow: 'as cash against your bill (1 point = ₹0.20)',
      best: 0.25,
      bestHow: 'mobile recharge or shopping (1 point = ₹0.25)',
    },
    base: { pts: 2, per: 150 },
    blocks: true,
    rules: [
      {
        id: 'travel-dining',
        label: '4 points per ₹150 on hotels, restaurants, airlines and travel agents',
        on: { categories: ['hotels', 'dining', 'flights', 'travel'] },
        rate: { pts: 4, per: 150 },
      },
    ],
    none: ['wallet', 'fuel', 'rent'],
    baseCaps: [
      {
        on: { categories: ['education', 'insurance'] },
        cap: { max: 933, unit: 'pts', per: 'statement' },
        label: 'Points only on the first ₹70,000 of education and insurance a statement',
      },
      {
        on: { categories: ['utilities'] },
        cap: { max: 666, unit: 'pts', per: 'statement' },
        label: 'Points only on the first ₹50,000 of utility bills a statement',
      },
      {
        on: { categories: ['government'] },
        cap: { max: 533, unit: 'pts', per: 'statement' },
        label: 'Points only on the first ₹40,000 of government spends a statement',
      },
    ],
    fuel: { pct: 1, min: 500, max: 5000 },
    milestones: ['10,000 points at ₹4 lakh, or 30,000 points at ₹8 lakh, spent in a card year'],
    perks: [
      '2 domestic lounge visits a quarter after ₹75,000 spent in the previous quarter',
      'Railway surcharge waiver up to ₹500 a year',
    ],
    notes: [
      'Annual fee waived on ₹1 lakh of retail spends in a year.',
      'Fuel surcharge waiver is capped at ₹3,500 a card year.',
    ],
    open: false,
  },
  {
    id: 'kotak-urbane',
    checked: CHECKED,
    sources: [page('Urbane Gold Credit Card features', 'urbane-gold-credit-card/features')],
    cur: 'INR',
    unit: {
      kind: 'points',
      name: 'Reward Points',
      usual: 0.07,
      usualHow: 'as cash against your bill (1 point = ₹0.07)',
      best: 0.1,
      bestHow: 'vouchers or shopping (1 point = ₹0.10)',
    },
    base: { pts: 3, per: 100 },
    blocks: true,
    rules: [],
    none: ['wallet', 'fuel', 'insurance', 'government', 'rent', 'education'],
    baseCaps: [
      {
        on: { categories: ['utilities'] },
        cap: { max: 1050, unit: 'pts', per: 'statement' },
        label: 'Points only on the first ₹35,000 of utility bills a statement',
      },
    ],
    milestones: ['4 PVR tickets or 10,000 points on ₹1 lakh spent in a year'],
    open: false,
  },
  {
    id: 'kotak-privy-league',
    checked: CHECKED,
    sources: [
      page('Privy League Signature Credit Card features', 'privy-league-signature-credit-card/features'),
    ],
    cur: 'INR',
    unit: {
      kind: 'points',
      name: 'Reward Points',
      usual: 0.2,
      usualHow: 'as cash against your bill (1 point = ₹0.20)',
    },
    base: { pts: 2, per: 100 },
    blocks: true,
    rules: [],
    none: ['wallet', 'fuel', 'rent'],
    fuel: { pct: 1, min: 400, max: 7500 },
    milestones: ['6,400 bonus points a quarter if you spend at least ₹1,000 every month (paid variant)'],
    perks: ['Priority Pass with 4 international lounge visits a year', '2 domestic lounge visits a quarter'],
    notes: [
      'Earns 5 points per ₹100 on the spend categories of the plan you chose (e.g. apparel, groceries and department stores, or airlines, hotels and travel); only the 2-point base is counted here.',
    ],
    open: false,
  },
];
