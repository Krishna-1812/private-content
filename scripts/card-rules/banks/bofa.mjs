// Bank of America (US). Checked 2026-12-11 against both cards' pages on bankofamerica.com and
// its "Credit cards with no foreign transaction fees" page.
import { STREAMING } from '../us-common.mjs';

const CHECKED = '2026-12-11';
const page = (title, path) => ({ title, url: `https://www.bankofamerica.com/credit-cards/products/${path}/` });
const NO_FTF = {
  title: 'Bank of America cards with no foreign transaction fees',
  url: 'https://www.bankofamerica.com/credit-cards/no-foreign-transaction-fee-credit-cards/',
};
const BOFA_REWARDS =
  'BofA Rewards (Preferred Rewards) members get a bonus on every purchase depending on their tier; it isn’t counted here.';

export default [
  {
    id: 'bofa-customized-cash',
    checked: CHECKED,
    sources: [page('Customized Cash Rewards', 'cash-back-credit-card'), NO_FTF],
    cur: 'USD',
    unit: { kind: 'cashback', name: 'cash back', usual: 1, usualHow: 'statement credit or deposit, any amount' },
    base: { pct: 1 },
    rules: [
      {
        id: 'choice',
        label: '3% in your chosen category',
        on: {
          categories: [
            'fuel',
            'online_shopping',
            'electronics',
            'fashion',
            'telecom',
            'dining',
            'food_delivery',
            'flights',
            'hotels',
            'travel',
            'health',
          ],
        },
        rate: { pct: 3 },
        cap: { max: 50, unit: 'money', per: 'quarter', what: 'bonus' },
        note: 'Assumes you’ve picked this category (gas, online shopping, dining, travel, drugstores or home improvement; change it once a month). 3% on the first $2,500 a quarter, shared with groceries, then 1%. 6% in the first year.',
      },
      {
        id: 'choice-streaming',
        label: '3% on streaming (online shopping choice)',
        on: { merchants: STREAMING },
        rate: { pct: 3 },
        cap: { max: 50, unit: 'money', per: 'quarter', what: 'bonus' },
        note: 'Counts when online shopping is your chosen category.',
      },
      {
        id: 'grocery',
        label: '2% at grocery stores and wholesale clubs',
        on: { categories: ['groceries'], notMerchants: ['walmart', 'target'] },
        rate: { pct: 2 },
        cap: { max: 25, unit: 'money', per: 'quarter', what: 'bonus' },
        note: 'On the first $2,500 a quarter, shared with your chosen category, then 1%.',
      },
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 0 },
    notes: [
      BOFA_REWARDS,
      'Bank of America lists this card as having no foreign transaction fee; older card agreements show 3%, so check yours before travelling.',
    ],
  },
  {
    id: 'bofa-premium-rewards',
    checked: CHECKED,
    sources: [page('Premium Rewards', 'premium-rewards-credit-card')],
    cur: 'USD',
    unit: {
      kind: 'points',
      name: 'points',
      usual: 0.01,
      usualHow: 'cash, statement credit or travel (60,000 points = $600)',
    },
    base: { pts: 1.5, per: 1 },
    rules: [
      {
        id: 'travel-dining',
        label: '2 points per $1 on travel and dining',
        on: { categories: ['flights', 'hotels', 'travel', 'rail', 'bus', 'cabs', 'transit', 'dining', 'food_delivery'] },
        rate: { pts: 2, per: 1 },
      },
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 95 },
    perks: ['Up to $100 a year in airline incidental credits', 'Up to $100 for TSA PreCheck or Global Entry every four years'],
    notes: [BOFA_REWARDS],
  },
];
