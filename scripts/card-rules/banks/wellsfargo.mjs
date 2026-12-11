// Wells Fargo (US). Checked 2026-12-11 against both cards' pages on creditcards.wellsfargo.com
// (rendered, FAQ answers opened), including Autograph's merchant-code footnote.
import { STREAMING } from '../us-common.mjs';

const CHECKED = '2026-12-11';
const page = (title, path) => ({ title, url: `https://creditcards.wellsfargo.com/${path}/` });

export default [
  {
    id: 'wf-active-cash',
    checked: CHECKED,
    sources: [page('Wells Fargo Active Cash', 'active-cash-credit-card')],
    cur: 'USD',
    unit: { kind: 'cashback', name: 'cash rewards', usual: 1, usualHow: 'credit to your account or a past purchase' },
    base: { pct: 2 },
    rules: [],
    none: [],
    forex: 3,
    fee: { joining: 0, annual: 0 },
  },
  {
    id: 'wf-autograph',
    checked: CHECKED,
    sources: [page('Wells Fargo Autograph', 'autograph-visa-credit-card')],
    cur: 'USD',
    unit: { kind: 'points', name: 'points', usual: 0.01, usualHow: 'cash, past purchases or travel ($0.01 a point)' },
    base: { pts: 1, per: 1 },
    rules: [
      {
        id: '3x',
        label: '3X at restaurants, on travel, gas and transit, and on phone plans',
        on: { categories: ['dining', 'flights', 'hotels', 'travel', 'rail', 'cabs', 'transit', 'fuel', 'telecom'] },
        rate: { pts: 3, per: 1 },
      },
      {
        id: 'streaming',
        label: '3X on popular streaming services',
        on: { merchants: STREAMING },
        rate: { pts: 3, per: 1 },
      },
    ],
    none: [],
    forex: 0,
    fee: { joining: 0, annual: 0 },
    notes: ['Food delivery apps earn 3X only when they bill as a restaurant. Bus lines aren’t in the transit list.'],
  },
];
