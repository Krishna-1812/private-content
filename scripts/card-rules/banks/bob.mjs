// BOBCARD (Bank of Baroda). Checked 2026-12-11 against the card pages on bobcard.co.in, BOBCARD's
// "Product Features – Important Terms & Conditions" (Nov 2026), the Scapia BOBCARD key fact sheet
// and scapia.cards (coin value).

const CHECKED = '2026-12-11';
const page = (title, slug) => ({ title, url: `https://www.bobcard.co.in/credit-card-types/${slug}` });
const MITC = {
  title: 'BOBCARD consolidated MITC (forex mark-up)',
  url: 'https://media.bobcard.co.in//media/4wnez0dz/bobcard-consolidated-mitc.pdf',
};
const FEATURES = {
  title: 'BOBCARD product features – important T&C (Nov 2026)',
  url: 'https://media.bobcard.co.in//media/0h5cim12/features-and-rewards-important-terms-conditions-16112026.pdf',
};

/** BOBCARD Annexure 1: no points at all (plus fuel). Supermarkets and passenger transport are on it. */
const BOB_NONE = ['fuel', 'groceries', 'transit', 'bus', 'rail', 'rent', 'government', 'education', 'wallet', 'insurance'];
/** MCC 4722 (travel agencies) is an accelerated category on Premier and Eterna. */
const TRAVEL_AGENTS = ['makemytrip', 'goibibo', 'cleartrip', 'easemytrip', 'yatra', 'ixigo'];
const POINTS = {
  kind: 'points',
  name: 'Reward Points',
  usual: 0.25,
  usualHow: 'cashback to your card statement (1 point = ₹0.25; from 1,000 points)',
};
const NOTES = [
  'Transactions under ₹100 earn no points. UPI spends and utility bills (MCC 4900) don’t get the 5X rate.',
  'Fast food (MCC 5814), hospitals, charity, personal services and contractors also earn no points; supermarkets and convenience stores are excluded too.',
];
const FUEL = { pct: 1, min: 400, max: 5000, capPerMonth: 250 };

/** The 5X categories as bonus rules sharing one statement cap. */
function accelerated({ online, extra, cap, base }) {
  const on = [
    { id: '5x-dining', label: 'dining', on: { categories: ['dining'] } },
    { id: '5x-intl', label: 'international spends', on: { intl: true } },
    {
      id: '5x-travel',
      label: 'travel agencies',
      on: { categories: ['flights', 'hotels', 'travel'], merchants: TRAVEL_AGENTS },
    },
  ];
  if (online) on.push({ id: '5x-online', label: 'online spends', on: { channel: 'online' } });
  return {
    rules: [
      ...on.map((r) => ({
        id: r.id,
        label: `${base + extra} points per ₹100 on ${r.label}`,
        on: { ...r.on, upi: false },
        rate: { pts: extra, per: 100 },
        bonus: true,
        group: '5x',
      })),
      {
        id: 'utilities',
        label: `${base} points per ₹100 on utility bills (never 5X)`,
        on: { categories: ['utilities'] },
        rate: { pts: base, per: 100 },
        force: true,
      },
    ],
    groups: {
      '5x': {
        max: cap - (cap / (base + extra)) * base,
        unit: 'pts',
        per: 'statement',
        what: 'bonus',
        label: `5X capped at ${cap.toLocaleString('en-IN')} points a statement`,
      },
    },
  };
}

export default [
  {
    id: 'bob-eterna',
    checked: CHECKED,
    sources: [page('BOBCARD Eterna', 'eterna'), FEATURES, MITC],
    cur: 'INR',
    unit: POINTS,
    base: { pts: 3, per: 100 },
    blocks: true,
    ...accelerated({ online: true, extra: 12, cap: 5000, base: 3 }),
    none: BOB_NONE,
    fuel: FUEL,
    forex: 2,
    offers: [
      {
        id: 'district-bogo',
        label: 'Buy one, get one movie ticket on District (up to ₹250)',
        on: { categories: ['movies'], merchants: ['district'] },
        kind: 'bogo',
        value: 250,
        limit: { count: 1, per: 'month' },
        how: 'Book 2 tickets on District',
      },
    ],
    fee: { joining: 0, annual: 2499, waiver: 'Waived on ₹2.5 lakh spend in the previous card year' },
    milestones: [
      '10,000 points on ₹50,000 spend in the first 60 days',
      '20,000 points on ₹5 lakh spend in a card year',
    ],
    perks: ['Unlimited domestic lounge access (spend conditions apply)', 'FITPASS PRO for 12 months after ₹10,000 in 30 days'],
    notes: [...NOTES, 'Eterna points never expire.'],
  },
  {
    id: 'bob-premier',
    checked: CHECKED,
    sources: [page('BOBCARD Premier', 'premier'), FEATURES, MITC],
    cur: 'INR',
    unit: POINTS,
    base: { pts: 2, per: 100 },
    blocks: true,
    ...accelerated({ online: false, extra: 8, cap: 2000, base: 2 }),
    none: BOB_NONE,
    fuel: FUEL,
    forex: 3.5,
    fee: { joining: 0, annual: 1000, waiver: 'Waived on ₹1.2 lakh spend in the previous card year' },
    perks: ['A domestic lounge visit every quarter'],
    notes: [...NOTES, 'Points expire after 2 years.'],
  },
  {
    id: 'bob-scapia',
    checked: CHECKED,
    sources: [
      page('BOBCARD Scapia Credit Card', 'bobcard-scapia-credit-card'),
      { title: 'BOBCARD Scapia key fact sheet', url: 'https://media.bobcard.co.in//media/gj3mfwnu/bobcard-scapia-kfs-1.pdf' },
      { title: 'Scapia (coin value)', url: 'https://www.scapia.cards/' },
    ],
    cur: 'INR',
    unit: {
      kind: 'coins',
      name: 'Scapia coins',
      usual: 0.2,
      usualHow: 'flights, stays, trains and buses on the Scapia app (5 coins = ₹1)',
    },
    base: { pts: 10, per: 100 },
    rules: [
      {
        id: 'scapia-travel',
        label: '20% back in coins on travel booked in the Scapia app',
        on: { categories: ['flights', 'hotels', 'travel', 'rail', 'bus'], via: 'scapia_app' },
        rate: { pts: 20, per: 100 },
      },
    ],
    none: ['wallet', 'education', 'fuel', 'government', 'rent', 'insurance', 'utilities'],
    fuel: { pct: 1, min: 0, max: 5000 },
    forex: 0,
    fee: { joining: 0, annual: 0, waiver: 'Lifetime free' },
    perks: ['Unlimited domestic lounge access after ₹20,000 spend in a month'],
    notes: [
      '“10% rewards” means 10 coins per ₹100 (worth ₹2), on spends of ₹20 or more.',
      'The RuPay variant earns 5% on UPI payments of ₹500 or more.',
      'Professional and business services and real estate also earn nothing.',
    ],
  },
];
