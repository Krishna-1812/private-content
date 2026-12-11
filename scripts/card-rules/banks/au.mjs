// AU Small Finance Bank. Checked 2026-12-11 against each card's page on au.bank.in (rendered,
// including the collapsed T&C panels), AU's reward-point and ixigo T&C revisions, the LIT
// product guide and ixigo's own card page. Xcite is left out: AU has taken its page down.

const B = 'https://www.au.bank.in/personal-banking/credit-cards';
const CHECKED = '2026-12-11';
const page = (title, slug) => ({ title, url: `${B}/${slug}` });
const RP_TNC = {
  title: 'AU credit card reward points T&C (July 2023)',
  url: 'https://www.au.bank.in/ausfb-reward-points-ausfb-credit-card-reward-points-usage-tnc_2ndjune23.pdf',
};

const RP = {
  kind: 'points',
  name: 'Reward Points',
  usual: 0.2,
  usualHow: 'vouchers and gift cards on AU Rewardz (1 point = ₹0.20)',
  best: 0.25,
  bestHow:
    'other AU Rewardz options such as flights, hotels and bill payments (₹0.25; AU says this value is unchanged but doesn’t restate it)',
};
/** Vetta and Zenith exclusions (AU: cash, rent, education & govt, EMI, fuel, BBPS, transportation). */
const PREMIUM_NONE = ['rent', 'education', 'government', 'fuel', 'transit', 'cabs', 'bus', 'rail', 'wallet'];
const util = (max) => ({
  id: 'util',
  label: '1 point per ₹100 on insurance, utilities and telecom',
  on: { categories: ['insurance', 'utilities', 'telecom'] },
  rate: { pts: 1, per: 100 },
  cap: { max, unit: 'pts', per: 'txn', what: 'total' },
  force: true,
});

export default [
  {
    id: 'au-lit',
    checked: CHECKED,
    sources: [
      page('AU LIT Credit Card', 'lit-credit-card'),
      { title: 'LIT product guide', url: 'https://www.au.bank.in/campaign/lit-product-guide.pdf' },
      RP_TNC,
    ],
    cur: 'INR',
    unit: RP,
    base: { pts: 1, per: 100 },
    blocks: true,
    rules: [
      {
        ...util(100),
        label: '1 point per ₹100 on utilities and telecom',
        on: { categories: ['utilities', 'telecom'] },
      },
    ],
    none: ['fuel'],
    statementCap: 10000,
    fee: { joining: 0, annual: 0, waiver: 'Lifetime free' },
    notes: [
      'LIT is customisable: paid features (from ₹49 a quarter) add 5X or 10X points, 2% cashback, a fuel surcharge waiver, 0% forex and more. Only the base rate (no features) is counted here.',
    ],
  },
  {
    id: 'au-altura',
    checked: CHECKED,
    sources: [page('AU Altura Credit Card', 'altura-credit-card')],
    cur: 'INR',
    unit: { kind: 'cashback', name: 'cashback', usual: 1, usualHow: 'credited to your card account' },
    base: { pct: 1 },
    rules: [
      {
        id: 'grocery-utility',
        label: '2% on groceries, department stores and utility bills',
        on: { categories: ['groceries', 'departmental', 'utilities'] },
        rate: { pct: 2 },
        cap: { max: 50, unit: 'money', per: 'statement', what: 'total' },
      },
    ],
    none: ['fuel', 'rent', 'wallet', 'education', 'government'],
    baseCaps: [
      {
        on: {},
        cap: { max: 50, unit: 'money', per: 'statement' },
        label: '1% cashback capped at ₹50 a statement',
      },
    ],
    fuel: { pct: 1, min: 400, max: 5000, capPerMonth: 100 },
    fee: { joining: 199, annual: 199, waiver: 'Spend ₹40,000 in the previous card year' },
    milestones: ['₹50 extra cashback on ₹10,000 retail spends in a statement cycle'],
    perks: ['8 railway lounge visits a year'],
    notes: ['Bill payments through BBPS earn no cashback.'],
  },
  {
    id: 'au-vetta',
    checked: CHECKED,
    sources: [page('AU Vetta Credit Card', 'vetta-credit-card'), RP_TNC],
    cur: 'INR',
    unit: RP,
    base: { pts: 2, per: 100 },
    blocks: true,
    rules: [
      {
        id: 'grocery',
        label: '4 points per ₹100 on groceries and department stores',
        on: { categories: ['groceries', 'departmental'] },
        rate: { pts: 4, per: 100 },
      },
      util(100),
    ],
    none: PREMIUM_NONE,
    fuel: { pct: 1, min: 400, max: 5000, capPerMonth: 250 },
    forex: 3.49,
    fee: { joining: 2999, annual: 2999, waiver: 'Spend ₹1.5 lakh in the previous card year' },
    milestones: [
      '500 points at ₹50,000 and 1,000 more at ₹1 lakh retail spends in a quarter',
      '₹1,000 of vouchers on ₹2.5 lakh retail spends in a year',
      '1,000 points for a retail spend on your birthday',
    ],
    perks: [
      '1 domestic lounge visit a quarter (after ₹50,000 spent in the quarter)',
      '4 Priority Pass international lounge visits a year',
      '2 railway lounge visits a quarter',
    ],
    notes: ['Bill payments through BBPS and transport spends earn no points.'],
  },
  {
    id: 'au-zenith',
    checked: CHECKED,
    sources: [page('AU Zenith Credit Card', 'zenith-credit-card'), RP_TNC],
    cur: 'INR',
    unit: RP,
    base: { pts: 3, per: 100 },
    blocks: true,
    rules: [
      {
        id: 'dining',
        label: '5 points per ₹100 at standalone restaurants',
        on: { categories: ['dining'] },
        rate: { pts: 5, per: 100 },
        cap: { max: 5000, unit: 'pts', per: 'statement', what: 'total' },
      },
      {
        id: 'grocery',
        label: '5 points per ₹100 on groceries and department stores',
        on: { categories: ['groceries', 'departmental'] },
        rate: { pts: 5, per: 100 },
        cap: { max: 20000, unit: 'pts', per: 'statement', what: 'total' },
      },
      {
        id: 'intl',
        label: '5 points per ₹100 on international spends',
        on: { intl: true },
        rate: { pts: 5, per: 100 },
        cap: { max: 20000, unit: 'pts', per: 'statement', what: 'total' },
      },
      util(100),
    ],
    none: PREMIUM_NONE,
    statementCap: 40000,
    fuel: { pct: 1, min: 400, max: 5000, capPerMonth: 100 },
    forex: 3.49,
    fee: { joining: 7999, annual: 7999, waiver: 'Spend ₹5 lakh in the previous card year' },
    milestones: [
      '1,000 points on ₹50,000 retail spends in a statement cycle',
      '2,500 points for a retail spend on your birthday',
    ],
    notes: [
      'At most 20,000 points per spend category and 40,000 in all each statement.',
      'Forex markup rose from 1.99% to 3.49% on 1 October 2026.',
    ],
  },
  {
    id: 'au-ixigo',
    checked: CHECKED,
    sources: [
      page('ixigo AU Credit Card', 'ixigo-au-credit-card'),
      {
        title: 'ixigo AU Credit Card T&C revision (Dec 2024)',
        url: 'https://www.au.bank.in/pdf/credit-card/revision-of-ixigo-au-credit-card-usage-tnc.pdf',
      },
      {
        title: 'ixigo: credit card rewards & benefits',
        url: 'https://www.ixigo.com/travel-credit-card/rewards-and-benefits',
      },
    ],
    cur: 'INR',
    unit: {
      kind: 'points',
      name: 'Reward Points',
      usual: 1,
      usualHow:
        'ixigo money for flights, hotels, trains and buses on ixigo (AU calls 5 points per ₹200 “2.5% rewards”)',
    },
    base: { pts: 5, per: 200 },
    blocks: true,
    rules: [
      util(100),
      {
        id: 'intl',
        label: 'No points on international spends',
        on: { intl: true },
        rate: { pts: 0, per: 200 },
        force: true,
      },
    ],
    none: ['fuel', 'rent', 'wallet', 'education', 'government', 'jewellery'],
    statementCap: 10000,
    offers: [
      {
        id: 'flights',
        label: '10% off flights on ixigo',
        on: { merchants: ['ixigo'], categories: ['flights'] },
        kind: 'pct',
        value: 10,
        max: 3000,
        how: 'Code IXIGOCCFLY on ixigo',
      },
      {
        id: 'hotels',
        label: '10% off hotels on ixigo',
        on: { merchants: ['ixigo'], categories: ['hotels'] },
        kind: 'pct',
        value: 10,
        max: 3000,
        how: 'Code IXIGOCCSTAY on ixigo',
      },
      {
        id: 'bus',
        label: '10% off buses on ixigo',
        on: { merchants: ['ixigo'], categories: ['bus'] },
        kind: 'pct',
        value: 10,
        max: 300,
        how: 'Code IXIGOCCBUS on ixigo',
      },
    ],
    fuel: { pct: 1, min: 400, max: 5000, capPerMonth: 250 },
    forex: 0,
    fee: { joining: 0, annual: 0, waiver: 'Lifetime free' },
    milestones: ['5,000 points on ₹75,000 spent in a calendar quarter'],
    notes: [
      'Insurance earns 1 point per ₹100, at most 100 points a transaction.',
      'No payment-gateway fee on 4 train bookings a month on ixigo and ConfirmTkt.',
    ],
  },
];
