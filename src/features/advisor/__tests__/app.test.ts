import { emptyCard, type CardItem } from '@/features/cards/model';

import { advise } from '../calc';
import { money, reasonText, routeText } from '../format';
import { isRulesFile, loadRules, refreshRules, useRules } from '../rules';
import { readCachedRules, writeCachedRules } from '../rulesCache';
import { presets, toSpend, type ParsedSpend } from '../spend';
import type { RulesFile } from '../types';
import { homeCurrency, walletCards } from '../wallet';

jest.mock('../rulesCache', () => ({ readCachedRules: jest.fn(), writeCachedRules: jest.fn() }));
jest.mock('@/features/ai/api', () => ({ aiSpendParse: jest.fn() }));
jest.mock('@/features/cloud/api', () => ({ cloudBaseUrl: () => '' }));

const FILE = require('../../../../public/card-rules.json') as RulesFile;

let n = 0;
const card = (variant?: string, nickname = ''): CardItem => ({
  id: `c${++n}`,
  type: 'card',
  data: { ...emptyCard(), variant, nickname, number: '4242424242424242' },
  createdAt: n,
  updatedAt: n,
});

describe('walletCards', () => {
  it('sorts saved cards into ready, pick and unknown, and compares a card once', () => {
    const items = [
      card('hdfc-infinia'),
      card('sbi-cashback'),
      card(undefined, 'Old debit card'),
      card('yes-marquee'), // in the catalogue, not researched
      card('sbi-cashback', 'Second SBI'),
    ];
    const out = walletCards(items, FILE, 'Card');
    const by = Object.fromEntries(out.map((c) => [c.title || c.model, c]));
    expect(out).toHaveLength(4);
    expect(out.find((c) => c.catalogId === 'hdfc-infinia')?.status).toBe('ready');
    expect(out.find((c) => c.catalogId === 'sbi-cashback')?.copies).toBe(2);
    expect(by['Old debit card']?.status).toBe('pick');
    expect(out.find((c) => c.catalogId === 'yes-marquee')?.status).toBe('unknown');
    expect(out.find((c) => c.catalogId === 'hdfc-infinia')?.model).toBe('HDFC Bank Infinia');
  });

  it('works out the currency most cards are billed in', () => {
    expect(homeCurrency(walletCards([card('amex-gold'), card('chase-sapphire-reserve'), card('hdfc-infinia')], FILE, 'Card'))).toBe('USD');
    expect(homeCurrency(walletCards([card()], FILE, 'Card'))).toBe('INR');
  });
});

describe('toSpend', () => {
  const p = (x: Partial<ParsedSpend>): ParsedSpend => ({
    understood: true,
    amount: 1000,
    currency: 'INR',
    category: 'movies',
    merchant: 'pvr',
    merchantText: 'PVR',
    channel: 'online',
    intl: false,
    upi: false,
    summary: '',
    ...x,
  });
  it('keeps only ids from the rules file', () => {
    expect(toSpend(p({}), FILE)).toEqual({ amount: 1000, cur: 'INR', category: 'movies', merchant: 'pvr', channel: 'online', intl: undefined, upi: undefined });
    expect(toSpend(p({ category: 'spaceships', merchant: 'none', channel: 'unknown' }), FILE)).toMatchObject({ category: 'general', merchant: null, channel: null });
    expect(toSpend(p({ merchant: 'made_up' }), FILE)?.merchant).toBeNull();
  });
  it('gives nothing when the question wasn’t a spend', () => {
    expect(toSpend(p({ understood: false }), FILE)).toBeNull();
    expect(toSpend(p({ amount: 0 }), FILE)).toBeNull();
  });
  it('offers presets that only use known categories and merchants', () => {
    for (const cur of ['INR', 'USD', 'GBP'] as const)
      for (const x of presets(cur)) {
        expect(FILE.categories.some((c) => c.id === x.spend.category)).toBe(true);
        if (x.spend.merchant) expect(FILE.merchants.some((m) => m.id === x.spend.merchant)).toBe(true);
        expect(x.spend.cur).toBe(cur);
      }
  });
});

describe('the PVR question, end to end', () => {
  it('ranks five cards and says how to pay', () => {
    const cards = walletCards(
      ['hdfc-infinia', 'axis-my-zone', 'sbi-cashback', 'icici-amazon-pay', 'hdfc-millennia'].map((v) => card(v)),
      FILE,
      'Card',
    );
    const spend = toSpend(
      { understood: true, amount: 1000, currency: 'INR', category: 'movies', merchant: 'pvr', merchantText: 'PVR', channel: 'online', intl: false, upi: false, summary: '' },
      FILE,
    )!;
    const ranked = advise(spend, cards.map((c) => c.rules!), FILE);
    const top = ranked[0]!.best!;
    const ids = ranked.map((r) => r.cardId);
    // SBI Cashback and Millennia tie at ₹50 (5%), in either order.
    expect([ids[0], new Set(ids.slice(1, 3)), ...ids.slice(3)]).toEqual([
      'axis-my-zone',
      new Set(['sbi-cashback', 'hdfc-millennia']),
      'icici-amazon-pay',
      'hdfc-infinia',
    ]);
    expect(ranked[1]!.best!.total).toBe(50);
    expect(ranked[2]!.best!.total).toBe(50);
    expect(money(top.total, 'INR')).toBe('₹203');
    expect(routeText(top, spend, FILE)).toBe('Book on District by Zomato');
    const myZone = cards.find((c) => c.catalogId === 'axis-my-zone')!.rules!;
    expect(reasonText(top, myZone)).toBe('Second movie ticket free on District + 16 EDGE REWARD Points');
    expect(routeText(ranked[3]!.best!, spend, FILE)).toBe('PVR INOX via Amazon');
  });
});

describe('money', () => {
  it('rounds big amounts and keeps cents on small ones', () => {
    expect(money(203.2, 'INR')).toBe('₹203');
    expect(money(123456.4, 'INR')).toBe('₹1,23,456');
    expect(money(7.5, 'USD')).toBe('$7.50');
    expect(money(12, 'GBP')).toBe('£12');
  });
});

describe('rules loading', () => {
  const cache = readCachedRules as jest.Mock;
  const save = writeCachedRules as jest.Mock;
  const bundled = useRules.getState().file;
  const newer = { ...bundled, built: '2099-01-01T00:00:00Z' };
  const older = { ...bundled, built: '2000-01-01T00:00:00Z' };

  beforeEach(() => {
    useRules.setState({ file: bundled, source: 'bundled', loaded: false, fetchedAt: 0 });
    cache.mockReset();
    save.mockReset();
    global.fetch = jest.fn();
  });

  it('checks the shape of a rules file', () => {
    expect(isRulesFile(bundled)).toBe(true);
    expect(isRulesFile({ ...bundled, cards: [] })).toBe(false);
    expect(isRulesFile({ version: 1 })).toBe(false);
    expect(isRulesFile(null)).toBe(false);
  });

  it('uses a newer cached copy, then a newer server copy, and saves it', async () => {
    cache.mockResolvedValue(JSON.stringify({ ...bundled, built: '2098-01-01T00:00:00Z' }));
    (global.fetch as jest.Mock).mockResolvedValue({ ok: true, text: async () => JSON.stringify(newer) });
    await loadRules();
    expect(useRules.getState().source).toBe('server');
    expect(useRules.getState().file.built).toBe('2099-01-01T00:00:00Z');
    expect(save).toHaveBeenCalledTimes(1);
    expect((global.fetch as jest.Mock).mock.calls[0][0]).toBe('/card-rules.json');
  });

  it('ignores older, broken or missing copies', async () => {
    cache.mockResolvedValue(JSON.stringify(older));
    (global.fetch as jest.Mock).mockResolvedValue({ ok: true, text: async () => '{"nope":true}' });
    await loadRules();
    expect(useRules.getState()).toMatchObject({ source: 'bundled', loaded: true });
    expect(save).not.toHaveBeenCalled();

    (global.fetch as jest.Mock).mockRejectedValue(new Error('offline'));
    await refreshRules(true);
    expect(useRules.getState().source).toBe('bundled');
  });

  it('asks the server at most every few hours', async () => {
    cache.mockResolvedValue(null);
    (global.fetch as jest.Mock).mockResolvedValue({ ok: false });
    await loadRules();
    await refreshRules();
    expect(global.fetch).toHaveBeenCalledTimes(1);
    await refreshRules(true);
    expect(global.fetch).toHaveBeenCalledTimes(2);
  });
});
