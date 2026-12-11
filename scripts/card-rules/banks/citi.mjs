// Citi (US). Checked 2026-12-11 against each card's page on citi.com (rendered). Citi's
// pricing pages were unavailable, so Double Cash's foreign fee is from Bankrate and NerdWallet.

const CHECKED = '2026-12-11';
const page = (title, path) => ({ title, url: `https://www.citi.com/credit-cards/${path}` });
const TYP_CASH = {
  kind: 'cashback',
  name: 'cash back',
  usual: 1,
  usualHow: 'ThankYou points as a statement credit, deposit or check',
};
const citiTravel = (rate, label) => ({
  id: 'citi-travel',
  label,
  on: { categories: ['hotels', 'travel'], via: 'citi_travel' },
  rate,
});

export default [
  {
    id: 'citi-double-cash',
    checked: CHECKED,
    sources: [
      page('Citi Double Cash', 'citi-double-cash-credit-card'),
      { title: 'Citi Double Cash rates and fees (Bankrate)', url: 'https://www.bankrate.com/credit-cards/reviews/citi-double-cash-card/' },
    ],
    cur: 'USD',
    unit: TYP_CASH,
    base: { pct: 2 },
    rules: [citiTravel({ pct: 5 }, '5% on hotels, car rentals and attractions through Citi Travel')],
    none: [],
    forex: 3,
    fee: { joining: 0, annual: 0 },
    notes: ['The 2% is 1% when you buy and 1% when you pay the bill.'],
  },
  {
    id: 'citi-strata-premier',
    checked: CHECKED,
    sources: [page('Citi Strata Premier', 'citi-strata-premier-credit-card')],
    cur: 'USD',
    unit: {
      kind: 'points',
      name: 'ThankYou points',
      usual: 0.01,
      usualHow: 'cash back or gift cards (1¢ a point)',
    },
    base: { pts: 1, per: 1 },
    rules: [
      citiTravel({ pts: 10, per: 1 }, '10X on hotels, car rentals and attractions through Citi Travel'),
      {
        id: '3x',
        label: '3X on air travel, other hotels, restaurants, supermarkets, and gas and EV charging',
        on: { categories: ['flights', 'hotels', 'dining', 'food_delivery', 'groceries', 'fuel'] },
        rate: { pts: 3, per: 1 },
      },
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 95 },
    perks: ['$100 off one hotel stay of $500+ a year through Citi Travel'],
    notes: ['Points also transfer to airline and hotel partners (American Airlines, Virgin Atlantic, Cathay and others).'],
  },
  {
    id: 'citi-custom-cash',
    checked: CHECKED,
    open: false,
    sources: [
      page('Citi Custom Cash (no longer offered)', 'citi-custom-cash-credit-card'),
      { title: 'Citi Custom Cash review (NerdWallet)', url: 'https://www.nerdwallet.com/reviews/credit-cards/citi-custom-cash' },
    ],
    cur: 'USD',
    unit: TYP_CASH,
    base: { pct: 1 },
    rules: [
      {
        id: 'top-category',
        label: '5% in your top category each billing cycle',
        on: {
          categories: ['dining', 'food_delivery', 'fuel', 'groceries', 'flights', 'hotels', 'travel', 'transit', 'cabs', 'rail', 'bus', 'health', 'entertainment'],
        },
        rate: { pct: 5 },
        cap: { max: 20, unit: 'money', per: 'statement', what: 'bonus' },
        note: 'Assumes this is your biggest eligible category this billing cycle. 5% on the first $500, then 1%.',
      },
      citiTravel({ pct: 5 }, '5% on hotels, car rentals and attractions through Citi Travel'),
    ],
    none: [],
    forex: 3,
    fee: { joining: 0, annual: 0 },
    notes: [
      'Citi stopped taking applications on 28 May 2026; existing cards keep working. Eligible categories: restaurants, gas, groceries, select travel and transit, streaming, drugstores, home improvement, fitness clubs and live entertainment.',
    ],
  },
];
