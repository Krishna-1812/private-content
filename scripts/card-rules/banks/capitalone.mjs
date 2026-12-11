// Capital One (US). Checked 2026-12-11 against each card's page on capitalone.com (rendered,
// with the "What counts as…" answers opened on Savor).
import { NOT_SUPERMARKETS, STREAMING } from '../us-common.mjs';

const CHECKED = '2026-12-11';
const page = (title, path) => ({ title, url: `https://www.capitalone.com/credit-cards/${path}/` });
const MILES = {
  kind: 'points',
  name: 'miles',
  usual: 0.01,
  usualHow: 'covering travel purchases (10,000 miles = $100 toward travel)',
};
const CASH = { kind: 'cashback', name: 'cash back', usual: 1, usualHow: 'statement credit or check, any amount' };
/** Hotels, vacation rentals and rental cars. */
const STAYS_AND_CARS = ['hotels', 'travel'];
const c1Travel = (id, label, categories, rate) => ({ id, label, on: { categories, via: 'capital_one_travel' }, rate });
const c1Entertainment = (rate, label) => ({
  id: 'c1-entertainment',
  label,
  on: { categories: ['entertainment'], via: 'capital_one_entertainment' },
  rate,
});

export default [
  {
    id: 'c1-venture-x',
    checked: CHECKED,
    sources: [page('Capital One Venture X', 'venture-x')],
    cur: 'USD',
    unit: MILES,
    base: { pts: 2, per: 1 },
    rules: [
      c1Travel('c1-stays', '10X on hotels and rental cars through Capital One Travel', ['hotels', 'travel'], { pts: 10, per: 1 }),
      c1Travel('c1-flights', '5X on flights and vacation rentals through Capital One Travel', ['flights'], { pts: 5, per: 1 }),
      c1Entertainment({ pts: 5, per: 1 }, '5X on Capital One Entertainment tickets'),
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 395 },
    perks: [
      '$300 a year for bookings through Capital One Travel',
      '10,000 bonus miles every anniversary ($100 toward travel)',
      'Capital One Lounges and Priority Pass',
    ],
    notes: ['Vacation rentals through Capital One Travel earn 5X, not 10X.'],
  },
  {
    id: 'c1-venture',
    checked: CHECKED,
    sources: [page('Capital One Venture', 'venture')],
    cur: 'USD',
    unit: MILES,
    base: { pts: 2, per: 1 },
    rules: [
      c1Travel('c1-stays', '5X on hotels, vacation rentals and rental cars through Capital One Travel', STAYS_AND_CARS, {
        pts: 5,
        per: 1,
      }),
      c1Entertainment({ pts: 5, per: 1 }, '5X on Capital One Entertainment tickets'),
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 95 },
  },
  {
    id: 'c1-quicksilver',
    checked: CHECKED,
    sources: [page('Capital One Quicksilver', 'quicksilver')],
    cur: 'USD',
    unit: CASH,
    base: { pct: 1.5 },
    rules: [
      c1Travel('c1-stays', '5% on hotels, vacation rentals and rental cars through Capital One Travel', STAYS_AND_CARS, {
        pct: 5,
      }),
      c1Entertainment({ pct: 5 }, '5% on Capital One Entertainment tickets'),
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 0 },
  },
  {
    id: 'c1-savor',
    checked: CHECKED,
    sources: [page('Capital One Savor', 'savor')],
    cur: 'USD',
    unit: CASH,
    base: { pct: 1 },
    rules: [
      {
        id: 'grocery',
        label: '3% at grocery stores (not Walmart or Target)',
        on: { categories: ['groceries'], notMerchants: NOT_SUPERMARKETS },
        rate: { pct: 3 },
      },
      { id: 'dining', label: '3% on dining, bars and bakeries', on: { categories: ['dining'] }, rate: { pct: 3 } },
      {
        id: 'entertainment',
        label: '3% on entertainment: movies, live events, attractions',
        on: { categories: ['movies', 'entertainment'], notMerchants: STREAMING },
        rate: { pct: 3 },
      },
      {
        id: 'streaming',
        label: '3% on popular streaming services',
        on: { merchants: STREAMING.filter((m) => m !== 'prime_video') },
        rate: { pct: 3 },
      },
      c1Travel('c1-stays', '5% on hotels, vacation rentals and rental cars through Capital One Travel', STAYS_AND_CARS, {
        pct: 5,
      }),
      c1Entertainment({ pct: 8 }, '8% on Capital One Entertainment tickets'),
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 0 },
    notes: [
      'Food delivery apps earn 3% only when they bill as a restaurant.',
      'Prime Video, cable and audiobook subscriptions don’t count as streaming.',
    ],
  },
];
