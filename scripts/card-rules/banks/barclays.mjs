// Barclaycard (UK). Checked 2026-12-11 against both cards' pages on barclaycard.co.uk
// (rendered) and Barclaycard's spending-abroad help page.

const CHECKED = '2026-12-11';
const page = (title, path) => ({ title, url: `https://www.barclaycard.co.uk/personal/credit-cards/${path}.html` });
const ABROAD = {
  title: 'Using your Barclaycard when travelling abroad',
  url: 'https://www.barclaycard.co.uk/personal/help-and-support/spending-abroad',
};
const RETAILER_OFFERS = 'Barclaycard Cashback Rewards adds extra cashback at participating retailers once you register; offers vary and aren’t counted here.';

export default [
  {
    id: 'barclays-rewards',
    checked: CHECKED,
    sources: [page('Barclaycard Rewards', 'barclaycard-rewards'), ABROAD],
    cur: 'GBP',
    unit: { kind: 'cashback', name: 'cashback', usual: 1, usualHow: 'paid to your card account' },
    base: { pct: 0.25 },
    rules: [],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 0 },
    notes: [RETAILER_OFFERS, 'No fees on spending or cash withdrawals abroad.'],
  },
  {
    id: 'barclays-platinum',
    checked: CHECKED,
    sources: [page('Barclaycard Platinum', 'platinum-no-fee-bt'), ABROAD],
    cur: 'GBP',
    unit: { kind: 'cashback', name: 'cashback', usual: 1, usualHow: 'retailer cashback offers only' },
    base: { pct: 0 },
    rules: [],
    none: [],
    forex: 2.99,
    fee: { joining: 0, annual: 0 },
    notes: ['A balance-transfer card: no rewards on everyday spending.', RETAILER_OFFERS],
  },
];
