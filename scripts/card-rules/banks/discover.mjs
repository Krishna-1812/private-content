// Discover (US, now part of Capital One). Checked 2026-12-11 against Discover's cash back card
// page and its Cashback Calendar (with the category definitions), both rendered.
import { NOT_SUPERMARKETS, STREAMING } from '../us-common.mjs';

const CHECKED = '2026-12-11';
const QUARTER_CAP = { max: 60, unit: 'money', per: 'quarter', what: 'bonus' };
const ACTIVATE = 'Activate the quarter first; 5% from the day you activate, on up to $1,500 of combined purchases, then 1%.';

export default [
  {
    id: 'discover-it',
    checked: CHECKED,
    sources: [
      { title: 'Discover it Cash Back', url: 'https://www.discover.com/credit-cards/cash-back/' },
      { title: 'Discover Cashback Calendar', url: 'https://www.discover.com/credit-cards/cash-back/cashback-calendar.html' },
      { title: 'Does Discover have foreign transaction fees?', url: 'https://www.discover.com/credit-cards/resources/discover-card-abroad/' },
    ],
    cur: 'USD',
    unit: { kind: 'cashback', name: 'cash back', usual: 1, usualHow: 'statement credit or deposit, any amount' },
    base: { pct: 1 },
    rules: [
      {
        id: 'q4-2026',
        label: '5% at restaurants, on entertainment and on utilities (Oct–Dec 2026, once activated)',
        on: { categories: ['dining', 'movies', 'entertainment', 'utilities', 'telecom'], notMerchants: STREAMING },
        rate: { pct: 5 },
        cap: QUARTER_CAP,
        until: '2026-12-31',
        note: `${ACTIVATE} Entertainment means tickets (movies, live events, attractions), not streaming. Utilities include internet, cable and phone paid online or by phone.`,
      },
      {
        id: 'q1-2027',
        label: '5% at grocery stores, home improvement and department stores (Jan–Mar 2027, once activated)',
        on: { categories: ['groceries', 'departmental'], notMerchants: NOT_SUPERMARKETS },
        rate: { pct: 5 },
        cap: QUARTER_CAP,
        from: '2027-01-01',
        until: '2027-03-31',
        note: ACTIVATE,
      },
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 0 },
    perks: ['Cashback Match: Discover matches all the cash back from your first year'],
    notes: ['New cardholders effectively earn double in year one through Cashback Match; this isn’t counted here.'],
  },
];
