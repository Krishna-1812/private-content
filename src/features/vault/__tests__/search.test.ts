import { emptyBank } from '@/features/bank/model';
import { emptyCard } from '@/features/cards/model';
import { emptyDoc } from '@/features/docs/model';
import { emptyContact, emptyMedical } from '@/features/medical/model';
import { emptyNote } from '@/features/notes/model';
import { emptySecret } from '@/features/passwords/model';

import { expiringSoon } from '../expiring';
import { pushRecent } from '../recents';
import type { VaultItem } from '../repository';
import { buildSearchEntries, searchEntries } from '../search';

const label = (k: string) =>
  k.split('.').at(-2) === 'templates'
    ? k
    : (({ 'docs.templates.passport.name': 'Passport' } as Record<string, string>)[k] ?? k);
const item = (id: string, type: string, data: object, extra: object = {}): VaultItem => ({
  id,
  type,
  createdAt: 1,
  updatedAt: 1,
  data,
  ...extra,
});

const items: VaultItem[] = [
  item('card', 'card', {
    ...emptyCard(),
    issuer: 'HDFC Bank',
    number: '4242424242424242',
    expiry: '12/26',
    cvv: '737',
  }),
  item('doc', 'doc', {
    ...emptyDoc('passport'),
    owner: 'Mum',
    fields: { number: 'K1234567', expiryDate: '2027-02-01' },
  }),
  item('pw', 'secret', {
    ...emptySecret('login'),
    title: 'Amazon',
    username: 'anaya@gmail.com',
    password: 'Sup3r-Secret!',
    url: 'amazon.in',
  }),
  item('lic', 'secret', { ...emptySecret('licence'), title: 'Photoshop', expiryDate: '2026-12-15' }),
  item('bank', 'bank', {
    ...emptyBank(),
    bank: 'HDFC Bank',
    accountNumber: '50100234567891',
    upiIds: ['anaya@okhdfcbank'],
  }),
  item(
    'note',
    'note',
    { ...emptyNote(), title: 'Goa packing', body: 'Sunscreen, café list', tags: ['travel'] },
    { favorite: true },
  ),
  item('med', 'medical', { ...emptyMedical('Dad'), bloodGroup: 'B+', allergies: ['Penicillin'] }),
  item('mum', 'contact', { ...emptyContact(), name: 'Mum', relation: 'Mother', phone: '+91 98765 43210' }),
];

describe('global search', () => {
  const entries = buildSearchEntries(items, label);

  it('finds things across every section', () => {
    expect(
      searchEntries(entries, 'hdfc')
        .map((e) => e.id)
        .sort(),
    ).toEqual(['bank', 'card']);
    expect(searchEntries(entries, 'amazon')[0]!.id).toBe('pw');
    expect(searchEntries(entries, 'penicillin')[0]!.id).toBe('med');
    expect(searchEntries(entries, 'cafe')[0]!.id).toBe('note'); // accents folded
    expect(searchEntries(entries, '#travel').map((e) => e.id)).toEqual(['note']);
    expect(
      searchEntries(entries, 'mum')
        .map((e) => e.id)
        .sort(),
    ).toEqual(['doc', 'mum']);
    expect(searchEntries(entries, '')).toEqual([]);
  });

  it('never searches hidden values', () => {
    for (const secret of ['4242424242424242', '737', 'Sup3r-Secret', 'K1234567', '50100234567891']) {
      expect(searchEntries(entries, secret)).toEqual([]);
    }
    expect(searchEntries(entries, '4242').map((e) => e.id)).toEqual(['card']); // last 4 is fine
  });
});

describe('expiring soon', () => {
  it('merges cards, documents and licences, soonest first', () => {
    const list = expiringSoon(items, label, new Date(2026, 10, 28));
    expect(list.map((e) => [e.id, e.state])).toEqual([
      ['lic', 'soon'],
      ['card', 'soon'],
      ['doc', 'soon'],
    ]);
  });
});

describe('recents', () => {
  it('keeps a short newest-first list without duplicates', () => {
    let ids: string[] = [];
    for (const x of ['a', 'b', 'a', 'c']) ids = pushRecent(ids, x);
    expect(ids).toEqual(['c', 'a', 'b']);
    for (let i = 0; i < 20; i++) ids = pushRecent(ids, `x${i}`);
    expect(ids).toHaveLength(12);
  });
});
