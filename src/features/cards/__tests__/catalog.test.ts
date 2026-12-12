import fs from 'fs';
import path from 'path';

import {
  CATALOG,
  cardArtUrl,
  designFor,
  designSwatch,
  findBank,
  findCatalogCard,
  searchCatalog,
} from '../catalog';

// Hoisted above the imports by Jest.
jest.mock('@/features/cloud/api', () => ({ cloudBaseUrl: () => 'https://wallet.test' }));

describe('card design catalogue', () => {
  const cards = CATALOG.flatMap((b) => b.cards.map((card) => ({ bank: b, card })));

  it('has Indian and global banks, each with at least one card', () => {
    expect(CATALOG.some((b) => b.region === 'IN')).toBe(true);
    expect(CATALOG.some((b) => b.region !== 'IN')).toBe(true);
    for (const b of CATALOG) expect(b.cards.length).toBeGreaterThan(0);
  });

  it('uses unique bank and card ids', () => {
    const bankIds = CATALOG.map((b) => b.id);
    expect(new Set(bankIds).size).toBe(bankIds.length);
    const cardIds = cards.map((c) => c.card.id);
    expect(new Set(cardIds).size).toBe(cardIds.length);
  });

  it('finds a card and its bank by id', () => {
    for (const { bank, card } of cards) {
      expect(findCatalogCard(card.id)).toEqual({ bank, card });
      expect(designFor(card.id)).toEqual({ bg: { lin: card.colors, angle: 0 }, ink: card.ink });
    }
    expect(findCatalogCard('nope')).toBeNull();
    expect(findCatalogCard(undefined)).toBeNull();
    expect(designFor('')).toBeNull();
    expect(findBank(CATALOG[0]!.id)).toBe(CATALOG[0]);
  });

  it('searches by bank and card name, ignoring case and order', () => {
    const hits = searchCatalog('hello idfc');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]!.bank.id).toBe('idfc');
    expect(hits[0]!.card.name.toLowerCase()).toContain('hello');
    expect(searchCatalog('   ')).toEqual([]);
    expect(searchCatalog('zzzz-no-such-card')).toEqual([]);
  });

  it('sums every card up as two solid hex colours', () => {
    for (const { card } of cards) {
      const [a, b] = designSwatch(card.id)!;
      expect(a).toMatch(/^#[0-9a-f]{6}$/i);
      expect(b).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('points each card at its picture on the server', () => {
    const id = CATALOG[0]!.cards[0]!.id;
    expect(cardArtUrl(id)).toBe(`https://wallet.test/card-art/${id}.jpg`);
    expect(cardArtUrl(id, true)).toBe(`https://wallet.test/card-art/thumb/${id}.jpg`);
    expect(cardArtUrl('not-a-card')).toBeNull();
  });

  it('has a picture file for every card', () => {
    const dir = path.join(__dirname, '../../../../public/card-art');
    for (const { card } of cards) {
      expect(fs.existsSync(path.join(dir, `${card.id}.jpg`))).toBe(true);
      expect(fs.existsSync(path.join(dir, 'thumb', `${card.id}.jpg`))).toBe(true);
    }
  });
});
