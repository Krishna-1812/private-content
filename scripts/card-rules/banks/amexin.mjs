// American Express India. Checked 2026-12-11 against the card pages on americanexpress.com/in,
// the Amex India benefits pages (redemption collections) and the Schedule of Fees and Charges.
// Amex doesn't publish one rupee value for Membership Rewards points; the values below come
// from the voucher tables Amex shows for each card.

const CHECKED = '2026-12-11';
const page = (title, path) => ({ title, url: `https://www.americanexpress.com/in/${path}/` });
const FEES = {
  title: 'Amex India Schedule of Fees and Charges',
  url: 'https://www.americanexpress.com/content/dam/amex/in/legal-disclosures/Schedule-of-Fee-and-Charges.pdf',
};
const GOLD_COLLECTION = {
  kind: 'points',
  name: 'Membership Rewards points',
  usual: 0.33,
  usualHow: '18 Karat Gold Collection: 18,000 points for a ₹6,000 Amazon or Flipkart voucher',
  best: 0.58,
  bestHow: '24 Karat Gold Collection: 24,000 points for a ₹14,000 Taj voucher',
};
const BPCL_IOCL =
  'Amex charges a convenience fee of 2.5% (min ₹10) at BPCL and IOCL fuel stations, and 1% at HPCL on ₹5,000 or more.';

export default [
  {
    id: 'amexin-mrcc',
    checked: CHECKED,
    sources: [page('Membership Rewards Credit Card', 'credit-cards/membership-rewards-card'), FEES],
    cur: 'INR',
    unit: GOLD_COLLECTION,
    base: { pts: 1, per: 50 },
    blocks: true,
    rules: [],
    none: ['fuel', 'insurance', 'utilities'],
    fuel: { pct: 1, min: 0, max: 4999, merchants: ['hpcl'] },
    forex: 3.5,
    fee: { joining: 1000, annual: 4500, waiver: 'Renewal fee waived on ₹1.5 lakh spend in the previous card year' },
    milestones: [
      '1,000 bonus points a month for 4 transactions of ₹1,500 or more',
      '1,000 more points a month on ₹20,000 spend (enrol in the app)',
    ],
    notes: [
      'Points come in whole ₹50 blocks per transaction. EMI conversions at the shop earn nothing.',
      BPCL_IOCL,
      'Points don’t expire while the card is open.',
    ],
  },
  {
    id: 'amexin-gold',
    checked: CHECKED,
    sources: [page('Gold Charge Card', 'charge-cards/gold-card'), FEES],
    cur: 'INR',
    unit: GOLD_COLLECTION,
    base: { pts: 1, per: 50 },
    blocks: true,
    rules: [],
    none: ['fuel', 'insurance'],
    fuel: { pct: 1, min: 0, max: 4999, merchants: ['hpcl'] },
    forex: 3.5,
    fee: { joining: 1000, annual: 4500, waiver: '5,000 points when you renew after the first year' },
    milestones: ['1,000 bonus points a month for 6 transactions of ₹1,000 or more'],
    notes: [
      'Utility bills earn points on the Gold Card. No points on fuel since 12 June 2025.',
      '5X points on purchases through Amex ShopWise (not counted here).',
      BPCL_IOCL,
    ],
  },
  {
    id: 'amexin-platinum-travel',
    checked: CHECKED,
    sources: [
      page('Platinum Travel Credit Card', 'credit-cards/platinum-travel-credit-card'),
      page('Platinum Travel benefits (Travel Collection)', 'benefits/platinum-travel-credit-card'),
      FEES,
    ],
    cur: 'INR',
    unit: {
      kind: 'points',
      name: 'Membership Rewards points',
      usual: 0.3,
      usualHow: 'Platinum Travel Collection: 40,000 points for ₹12,000 of travel vouchers',
      best: 0.5,
      bestHow: 'the best voucher Amex lists: 20,000 points for ₹10,000',
    },
    base: { pts: 1, per: 50 },
    blocks: true,
    rules: [],
    none: ['fuel', 'insurance', 'utilities'],
    forex: 3.5,
    fee: { joining: 5000, annual: 5000, waiver: 'No spend waiver' },
    milestones: [
      '10,000 points (for the Travel Collection) on ₹4 lakh spend in a card year',
      'Taj, SeleQtions and Vivanta voucher worth ₹20,000 on ₹7 lakh',
    ],
    perks: ['2 domestic lounge visits a quarter after ₹1 lakh spend the quarter before'],
    notes: ['Points come in whole ₹50 blocks per transaction.', BPCL_IOCL],
  },
  {
    id: 'amexin-platinum',
    checked: CHECKED,
    sources: [
      page('The Platinum Card', 'charge-cards/platinum-card'),
      page('The Platinum Card benefits', 'benefits/the-platinum-card'),
      FEES,
    ],
    cur: 'INR',
    unit: {
      kind: 'points',
      name: 'Membership Rewards points',
      usual: 0.4,
      usualHow: 'Taj Experiences gift card at the usual rate (25,000 points for ₹10,000)',
      best: 0.5,
      bestHow: 'Taj gift card offer: 20,000 points for ₹10,000; or transfer to airline and hotel programmes',
    },
    base: { pts: 1, per: 40 },
    blocks: true,
    rules: [
      {
        id: 'fuel',
        label: '5 points per ₹100 on fuel',
        on: { categories: ['fuel'] },
        rate: { pts: 5, per: 100 },
      },
      {
        id: 'overseas',
        label: '3X points on spends abroad',
        on: { intl: true },
        rate: { pts: 3, per: 40 },
      },
    ],
    none: ['fuel', 'insurance', 'utilities'],
    forex: 3.5,
    fee: { joining: 66000, annual: 66000, waiver: 'No waiver; vouchers up to ₹35,000 on renewal after ₹20 lakh spend' },
    perks: [
      'Marriott Bonvoy Gold Elite, Taj and Oberoi discounts, EazyDiner Prime',
      'Lounge access across 140+ countries',
    ],
    notes: [
      'Points never expire. Amex sometimes runs 10X or 20X offers at select partners; they aren’t counted here.',
    ],
  },
];
