import { dotGrid, glow, hexes, pinstripes, rings, sheen, split, word } from './motifs';
import type { CatalogBank } from './types';

/**
 * Well-known cards outside India. Designs follow each card's look (colours,
 * finish, motif); nothing is copied from the issuers' artwork or logos.
 */
const BRUSHED_SILVER = { lin: ['#A7ACB3', '#E0E3E7', '#9DA2A9'], angle: 20 };
const BRUSHED_GOLD = { lin: ['#B48A3C', '#E3C57C', '#A57A30'], angle: 20 };

export const GLOBAL: CatalogBank[] = [
  {
    id: 'chase',
    name: 'Chase',
    region: 'US',
    cards: [
      { id: 'chase-sapphire-reserve', name: 'Sapphire Reserve', kind: 'credit', networks: ['visa'], design: { bg: { lin: ['#0A1630', '#13284F'], angle: 30 }, ink: '#E6ECF5', finish: 'brushed', chip: 'silver', showName: true } },
      { id: 'chase-sapphire-preferred', name: 'Sapphire Preferred', kind: 'credit', networks: ['visa'], design: { bg: { lin: ['#1846A8', '#2C67D0'], angle: 30 }, ink: '#FFFFFF', finish: 'brushed', chip: 'silver', showName: true } },
      { id: 'chase-freedom-unlimited', name: 'Freedom Unlimited', kind: 'credit', networks: ['visa'], design: { bg: { lin: ['#1D5BC6', '#2FA6D8'], angle: 20 }, ink: '#FFFFFF', showName: true, layers: [sheen(0.15)] } },
      { id: 'chase-freedom-flex', name: 'Freedom Flex', kind: 'credit', networks: ['mastercard'], design: { bg: { lin: ['#1B3FA8', '#5B3FC8', '#2C8FE0'], angle: 20 }, ink: '#FFFFFF', showName: true, layers: [{ t: 'path', d: 'M120 214 C 200 150, 260 160, 340 90 L340 214 Z', fill: '#FFFFFF', o: 0.1 }] } },
    ],
  },
  {
    id: 'amex-us',
    name: 'American Express',
    region: 'US',
    cards: [
      { id: 'amex-platinum', name: 'Platinum Card', kind: 'charge', networks: ['amex'], design: { bg: BRUSHED_SILVER, ink: '#1E2228', finish: 'brushed', chip: 'silver', showName: true } },
      { id: 'amex-gold', name: 'Gold Card', kind: 'charge', networks: ['amex'], design: { bg: BRUSHED_GOLD, ink: '#2A2010', finish: 'brushed', chip: 'gold', showName: true } },
      { id: 'amex-green', name: 'Green Card', kind: 'charge', networks: ['amex'], design: { bg: { lin: ['#3D6B4A', '#5E8C66'], angle: 20 }, ink: '#FFFFFF', chip: 'silver', showName: true } },
      { id: 'amex-blue-cash-preferred', name: 'Blue Cash Preferred', kind: 'credit', networks: ['amex'], design: { bg: { lin: ['#2B6CC4', '#58A0E8'], angle: 20 }, ink: '#FFFFFF', chip: 'silver', showName: true, layers: [sheen(0.18)] } },
      { id: 'amex-centurion', name: 'Centurion', kind: 'charge', networks: ['amex'], design: { bg: '#0C0C0D', ink: '#D9D9DC', finish: 'brushed', chip: 'silver', showName: true } },
    ],
  },
  {
    id: 'capital-one',
    name: 'Capital One',
    region: 'US',
    cards: [
      { id: 'c1-venture-x', name: 'Venture X', kind: 'credit', networks: ['visa'], design: { bg: { lin: ['#0F1A2A', '#1B2B42'], angle: 30 }, ink: '#E6EBF2', finish: 'brushed', chip: 'silver', showName: true } },
      { id: 'c1-venture', name: 'Venture', kind: 'credit', networks: ['visa'], design: { bg: { lin: ['#2B3B55', '#41587A'], angle: 30 }, ink: '#FFFFFF', chip: 'silver', showName: true, layers: [glow(290, 60, 110, 70, '#E0A03A', 0.25)] } },
      { id: 'c1-quicksilver', name: 'Quicksilver', kind: 'credit', networks: ['mastercard'], design: { bg: BRUSHED_SILVER, ink: '#1C2026', finish: 'brushed', chip: 'silver', showName: true } },
      { id: 'c1-savor', name: 'Savor', kind: 'credit', networks: ['mastercard'], design: { bg: { lin: ['#7A3E24', '#B06A3E'], angle: 20 }, ink: '#FFFFFF', finish: 'brushed', chip: 'gold', showName: true } },
    ],
  },
  {
    id: 'citi',
    name: 'Citi',
    region: 'US',
    cards: [
      { id: 'citi-double-cash', name: 'Double Cash', kind: 'credit', networks: ['mastercard'], design: { bg: { lin: ['#0B6FB8', '#29A3E0'], angle: 20 }, ink: '#FFFFFF', showName: true, layers: [sheen(0.15)] } },
      { id: 'citi-strata-premier', name: 'Strata Premier', kind: 'credit', networks: ['mastercard'], design: { bg: { lin: ['#0A1E3C', '#163563'], angle: 30 }, ink: '#FFFFFF', chip: 'silver', showName: true, layers: [split('#1F4F8F', 0.8, 0.5)] } },
      { id: 'citi-custom-cash', name: 'Custom Cash', kind: 'credit', networks: ['mastercard'], design: { bg: { lin: ['#1BA0B8', '#57C8D6'], angle: 20 }, ink: '#FFFFFF', showName: true } },
    ],
  },
  {
    id: 'apple',
    name: 'Apple Card',
    region: 'US',
    cards: [
      { id: 'apple-card', name: 'Titanium', kind: 'credit', networks: ['mastercard'], design: { bg: { lin: ['#F5F5F4', '#E4E4E2', '#F7F7F6'], angle: 30 }, ink: '#2A2A2A', finish: 'brushed', chip: 'silver', showName: false } },
    ],
  },
  {
    id: 'discover',
    name: 'Discover',
    region: 'US',
    cards: [
      { id: 'discover-it', name: 'it Cash Back', kind: 'credit', networks: ['discover'], design: { bg: { lin: ['#2C2C33', '#4A4A55'], angle: 20 }, ink: '#FFFFFF', showName: true, layers: [{ t: 'circle', cx: 285, cy: 60, r: 26, fill: '#FF6000' }] } },
    ],
  },
  {
    id: 'bofa',
    name: 'Bank of America',
    region: 'US',
    cards: [
      { id: 'bofa-customized-cash', name: 'Customized Cash', kind: 'credit', networks: ['visa'], design: { bg: { lin: ['#B5121B', '#D8232E'], angle: 20 }, ink: '#FFFFFF', showName: true, layers: [sheen(0.12)] } },
      { id: 'bofa-premium-rewards', name: 'Premium Rewards', kind: 'credit', networks: ['visa'], design: { bg: { lin: ['#0B1F45', '#14336B'], angle: 20 }, ink: '#FFFFFF', chip: 'silver', showName: true, layers: pinstripes('#FFFFFF', 0.05, 6) } },
    ],
  },
  {
    id: 'wells-fargo',
    name: 'Wells Fargo',
    region: 'US',
    cards: [
      { id: 'wf-active-cash', name: 'Active Cash', kind: 'credit', networks: ['visa'], design: { bg: { lin: ['#8C1B1B', '#C02A2A'], angle: 20 }, ink: '#FFFFFF', showName: true, layers: [{ t: 'rect', x: 0, y: 190, w: 340, h: 24, fill: '#FFCD41' }] } },
      { id: 'wf-autograph', name: 'Autograph', kind: 'credit', networks: ['visa'], design: { bg: { lin: ['#1A1A1E', '#33333A'], angle: 20 }, ink: '#FFFFFF', showName: true, layers: [{ t: 'rect', x: 0, y: 196, w: 340, h: 18, fill: '#C02A2A' }] } },
    ],
  },
  {
    id: 'revolut',
    name: 'Revolut',
    region: 'EU',
    cards: [
      { id: 'revolut-standard', name: 'Standard', kind: 'debit', networks: ['visa', 'mastercard'], design: { bg: { lin: ['#3E6BF5', '#7A3EF0', '#E0508C'], angle: 30 }, ink: '#FFFFFF', showName: true, layers: [sheen(0.15)] } },
      { id: 'revolut-metal', name: 'Metal', kind: 'debit', networks: ['visa', 'mastercard'], design: { bg: { lin: ['#2A2C31', '#4A4D55'], angle: 20 }, ink: '#EDEEF0', finish: 'brushed', chip: 'silver', showName: true } },
      { id: 'revolut-ultra', name: 'Ultra', kind: 'debit', networks: ['visa', 'mastercard'], design: { bg: { lin: ['#C8CBD0', '#F1F2F4', '#B7BBC1'], angle: 20 }, ink: '#1A1C20', finish: 'brushed', chip: 'silver', showName: true } },
    ],
  },
  {
    id: 'monzo',
    name: 'Monzo',
    region: 'UK',
    cards: [{ id: 'monzo-hot-coral', name: 'Hot Coral', kind: 'debit', networks: ['mastercard'], design: { bg: '#FF4F40', ink: '#14233C', showName: false } }],
  },
  {
    id: 'wise',
    name: 'Wise',
    region: 'GLOBAL',
    cards: [{ id: 'wise-debit', name: 'Wise Card', kind: 'debit', networks: ['visa', 'mastercard'], design: { bg: '#9FE870', ink: '#163300', showName: false, layers: [word('W', 318, 200, 40, '#163300', { anchor: 'end', weight: 'heavy', o: 0.12 })] } }],
  },
  {
    id: 'n26',
    name: 'N26',
    region: 'EU',
    cards: [
      { id: 'n26-standard', name: 'Standard', kind: 'debit', networks: ['mastercard'], design: { bg: { lin: ['#36A18B', '#4FC1A8'], angle: 20 }, ink: '#FFFFFF', showName: true, layers: [sheen(0.2)] } },
      { id: 'n26-metal', name: 'Metal', kind: 'debit', networks: ['mastercard'], design: { bg: { lin: ['#2F3236', '#4C5056'], angle: 20 }, ink: '#EDEEF0', finish: 'brushed', chip: 'silver', showName: true } },
    ],
  },
  {
    id: 'hsbc',
    name: 'HSBC',
    region: 'GLOBAL',
    cards: [
      { id: 'hsbc-premier', name: 'Premier', kind: 'credit', networks: ['mastercard', 'visa'], design: { bg: '#0B0B0D', ink: '#FFFFFF', showName: true, layers: [{ t: 'path', d: 'M250 40 L290 80 L250 120 L210 80 Z', fill: '#DB0011', o: 0.9 }] } },
      { id: 'hsbc-live-plus', name: 'Live+', kind: 'credit', networks: ['visa'], design: { bg: { lin: ['#DB0011', '#A8000D'], angle: 20 }, ink: '#FFFFFF', showName: true, layers: [sheen(0.12)] } },
    ],
  },
  {
    id: 'barclays',
    name: 'Barclays',
    region: 'UK',
    cards: [
      { id: 'barclays-rewards', name: 'Rewards', kind: 'credit', networks: ['visa'], design: { bg: { lin: ['#00AEEF', '#0076B6'], angle: 20 }, ink: '#FFFFFF', showName: true, layers: [sheen(0.15)] } },
    ],
  },
  {
    id: 'emirates-nbd',
    name: 'Emirates NBD',
    region: 'AE',
    cards: [
      { id: 'enbd-skywards-infinite', name: 'Skywards Infinite', kind: 'credit', networks: ['visa'], design: { bg: { lin: ['#151515', '#2C2C2C'], angle: 20 }, ink: '#E7CF96', chip: 'gold', showName: true, layers: [...rings(290, 110, 20, 16, 6, '#C9A04A', 0.22)] } },
      { id: 'enbd-duo', name: 'Duo', kind: 'credit', networks: ['mastercard'], design: { bg: { lin: ['#0E3B70', '#16589E'], angle: 20 }, ink: '#FFFFFF', showName: true, layers: hexes('#FFFFFF', 0.08, 16) } },
    ],
  },
  {
    id: 'curve',
    name: 'Curve',
    region: 'UK',
    cards: [{ id: 'curve-metal', name: 'Metal', kind: 'debit', networks: ['mastercard'], design: { bg: '#121214', ink: '#EDEDF0', finish: 'brushed', chip: 'silver', showName: true, layers: dotGrid('#FFFFFF', 0.06, 10, 0.8) } }],
  },
];
