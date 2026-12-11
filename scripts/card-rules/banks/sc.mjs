// Standard Chartered India. Checked 2026-12-11 against each card's page on sc.bank.in (rendered)
// and the product T&C PDFs for Smart, Ultimate and EaseMyTrip on av.sc.bank.in.

const CHECKED = '2026-12-11';
const page = (title, slug) => ({ title, url: `https://www.sc.bank.in/credit-cards/${slug}/` });
const tnc = (title, file) => ({ title, url: `https://av.sc.bank.in/content/docs/${file}.pdf` });

/** Travel sellers that aren't the airline or hotel itself (EaseMyTrip's 10X skips them). */
const AGGREGATORS = ['makemytrip', 'goibibo', 'cleartrip', 'easemytrip', 'yatra', 'ixigo', 'agoda', 'booking_com', 'airbnb'];

export default [
  {
    id: 'sc-smart',
    checked: CHECKED,
    sources: [
      page('Smart Credit Card', 'smart-credit-card'),
      tnc('Smart Credit Card product T&C', 'in-smartcard-product-terms-and-conditions'),
    ],
    cur: 'INR',
    unit: {
      kind: 'cashback',
      name: 'cashback',
      usual: 1,
      usualHow: 'redeemed on Rewards360 as statement credit (from ₹2,500, in steps of ₹1,000)',
    },
    base: { pct: 1 },
    rules: [
      {
        id: 'online',
        label: '2% cashback on online spends',
        on: { channel: 'online' },
        rate: { pct: 2 },
        cap: { max: 1000, unit: 'money', per: 'statement', what: 'total' },
      },
    ],
    none: ['fuel'],
    baseCaps: [
      {
        on: { channel: 'offline' },
        cap: { max: 500, unit: 'money', per: 'statement' },
        label: '1% on other spends is capped at ₹500 a statement',
      },
    ],
    fee: { joining: 499, annual: 499, waiver: 'Renewal fee reversed on ₹1.2 lakh spend in the previous year' },
    notes: [
      'Caps are ₹1,000 a statement online and ₹500 offline, shared by the primary and add-on cards.',
      'Bill payments through BillDesk or StanChart Bill Pay earn cashback only for telecom, electricity, water and gas billers.',
      'Cashback can only be redeemed once you have ₹2,500, in multiples of ₹1,000.',
    ],
  },
  {
    id: 'sc-ultimate',
    checked: CHECKED,
    sources: [
      page('Ultimate Credit Card', 'ultimate-card'),
      tnc('Ultimate Credit Card T&C', 'in-ultimate-credit-card-tnc'),
    ],
    cur: 'INR',
    unit: {
      kind: 'points',
      name: 'Reward Points',
      usual: 1,
      usualHow: 'products, vouchers and statement credit on Rewards360 (1 point = ₹1)',
    },
    base: { pts: 5, per: 150 },
    blocks: true,
    rules: [
      {
        id: 'low',
        label: '3 points per ₹150 on utilities, supermarkets, insurance, property, schools and government',
        on: { categories: ['utilities', 'groceries', 'insurance', 'rent', 'education', 'government'] },
        rate: { pts: 3, per: 150 },
        force: true,
      },
    ],
    none: ['fuel'],
    fuel: { pct: 1, min: 0, max: 10000000, capPerMonth: 1000 },
    forex: 2,
    fee: { joining: 5000, annual: 5000, waiver: 'No waiver; you get 6,000 points (₹6,000) for the joining fee and 5,000 for each renewal' },
    perks: [
      '5% cashback at duty-free shops, up to ₹1,000 a statement (those spends earn no points)',
      'Priority Pass membership; one free visit a month after spending ₹20,000 the month before',
      'Golf access, ₹1 crore air accident cover',
    ],
    notes: ['The fuel surcharge waiver is 1% of the fuel bill, up to ₹1,000 a statement.'],
  },
  {
    id: 'sc-easemytrip',
    checked: CHECKED,
    sources: [
      page('EaseMyTrip Credit Card', 'easemytrip-credit-card'),
      tnc('EaseMyTrip Credit Card product T&C', 'in-easemytrip-product-terms-and-conditions'),
    ],
    cur: 'INR',
    unit: {
      kind: 'points',
      name: 'Reward Points',
      usual: 0.25,
      usualHow: 'Rewards360 catalogue (1 point = ₹0.25)',
    },
    base: { pts: 2, per: 100 },
    blocks: true,
    rules: [
      {
        id: 'direct-travel',
        label: '10 points per ₹100 booking directly with an airline or hotel',
        on: { categories: ['flights', 'hotels'], notMerchants: AGGREGATORS },
        rate: { pts: 10, per: 100 },
        note: 'Only on the airline’s or hotel’s own website, app or counter; not through aggregators (EaseMyTrip included).',
      },
    ],
    none: [],
    offers: [
      {
        id: 'emt-dom-flight',
        label: '10% off domestic flights on EaseMyTrip (code EMTSCB)',
        on: { categories: ['flights'], merchants: ['easemytrip'], intl: false },
        kind: 'pct',
        value: 10,
        max: 1000,
        limit: { count: 1, per: 'month' },
        how: 'Use code EMTSCB on EaseMyTrip',
      },
      {
        id: 'emt-dom-hotel',
        label: '20% off domestic hotels on EaseMyTrip (code EMTSCB)',
        on: { categories: ['hotels'], merchants: ['easemytrip'], intl: false },
        kind: 'pct',
        value: 20,
        max: 5000,
        limit: { count: 1, per: 'month' },
        how: 'Use code EMTSCB on EaseMyTrip; participating hotels only',
      },
    ],
    fee: { joining: 350, annual: 350, waiver: 'Renewal fee reversed on ₹50,000 spend in the previous year' },
    perks: ['2 domestic lounge visits a year'],
    notes: [
      'On EaseMyTrip: 10% off international flights (up to ₹5,000) and 20% off international hotels (up to ₹10,000), once a month each, with code EMTSCB. Those are paid in rupees, so they aren’t counted here.',
      'No cap on points. Points expire after 2 years.',
    ],
  },
];
