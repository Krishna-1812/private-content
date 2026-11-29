import { emptyBank } from '@/features/bank/model';
import { emptyCard } from '@/features/cards/model';
import { emptyDoc } from '@/features/docs/model';
import { emptyMedical } from '@/features/medical/model';
import { emptyNote } from '@/features/notes/model';
import { emptySecret } from '@/features/passwords/model';
import type { VaultItem } from '@/features/vault/repository';
import { buildSearchEntries } from '@/features/vault/search';

import { parseAnswer } from '../ask';
import { draftFromScan } from '../scan';
import { aiSearch, describeItem, runVaultTool, secretValue, upcomingExpiries } from '../vaultTools';

jest.mock('@/features/photos/renditions', () => ({ DecodedImage: {} }));
jest.mock('../api', () => ({ aiScan: jest.fn(), aiAsk: jest.fn() }));

const label = (k: string) =>
  (({ 'docs.templates.passport.name': 'Passport', 'docs.fields.number': 'Number' }) as Record<string, string>)[k] ?? k;
const item = (id: string, type: string, data: object): VaultItem => ({ id, type, createdAt: 1, updatedAt: 1, data });

const SECRETS = ['4242424242424242', '737', '9911', 'K1234567', 'hunter2-pass', '50100123456789', 'nb-pass-77', 'ABHA-1234-5678'];

const items: VaultItem[] = [
  item('card1', 'card', { ...emptyCard(), issuer: 'HDFC Bank', number: '4242424242424242', expiry: '12/26', cvv: '737', pin: '9911' }),
  item('doc1', 'doc', { ...emptyDoc('passport'), owner: 'Mum', fields: { number: 'K1234567', name: 'Asha Rao', expiryDate: '2027-02-01' } }),
  item('pw1', 'secret', { ...emptySecret('login'), title: 'Gmail', username: 'asha', password: 'hunter2-pass', url: 'https://mail.google.com' }),
  item('bank1', 'bank', { ...emptyBank(), bank: 'SBI', accountNumber: '50100123456789', ifsc: 'SBIN0001234', netBankingPassword: 'nb-pass-77' }),
  item('note1', 'note', { ...emptyNote(), title: 'Wi-Fi at mum’s', body: 'Router is in the hall' }),
  item('med1', 'medical', { ...emptyMedical(), person: 'Asha', bloodGroup: 'B+', allergies: ['Penicillin'], healthId: 'ABHA-1234-5678' }),
];
const entries = buildSearchEntries(items, label);
const ctx = { items, entries, label, now: new Date(2026, 10, 29) };

describe('Ask My Wallet tools', () => {
  it('never send a secret value to the AI, whatever the tool', () => {
    const outputs = [
      runVaultTool('list_section', { section: 'all' }, ctx).content,
      runVaultTool('search_vault', { query: 'hdfc', section: 'all' }, ctx).content,
      runVaultTool('upcoming_expiries', { within_days: 3650 }, ctx).content,
      ...items.map((i) => runVaultTool('get_item', { id: i.id }, ctx).content),
    ].join('\n');
    for (const s of SECRETS) expect(outputs).not.toContain(s);
    expect(outputs).toContain('Penicillin');
    expect(outputs).toContain('SBIN0001234');
  });

  it('lists hidden fields so the answer can point to them, and the phone can show them', () => {
    const card = describeItem(items[0]!, ctx)!;
    expect(card.hidden.map((h) => h.field)).toEqual(['number', 'cvv', 'pin']);
    expect(card.details.lastFour).toBe('4242');
    const doc = describeItem(items[1]!, ctx)!;
    expect(doc.hidden).toEqual([{ field: 'fields.number', label: 'Number', preview: '••••4567' }]);
    expect(secretValue(items[1], 'fields.number')).toBe('K1234567');
    expect(secretValue(items[2], 'password')).toBe('hunter2-pass');
    expect(secretValue(items[3], 'netBankingPassword')).toBe('nb-pass-77');
    expect(secretValue(items[2], 'username')).toBeNull();
    expect(secretValue(undefined, 'password')).toBeNull();
  });

  it('search falls back to any word when the AI adds extra words', () => {
    expect(aiSearch(entries, 'passport expiry date').map((e) => e.id)).toEqual(['doc1']);
    expect(aiSearch(entries, 'nothing like this')).toEqual([]);
  });

  it('finds what expires within a window, soonest first', () => {
    const soon = upcomingExpiries(items, label, 30, new Date(2026, 10, 29));
    expect(soon.map((x) => x.id)).toEqual([]);
    const year = upcomingExpiries(items, label, 120, new Date(2026, 10, 29));
    expect(year.map((x) => x.id)).toEqual(['card1', 'doc1']);
  });

  it('reports unknown tools and items back to the AI instead of throwing', () => {
    expect(runVaultTool('delete_everything', {}, ctx).isError).toBe(true);
    expect(runVaultTool('get_item', { id: 'nope' }, ctx).isError).toBe(true);
  });
});

describe('answers', () => {
  it('turns markers into item and secret buttons', () => {
    expect(parseAnswer('Your **passport** [[item:doc1]] number is [[secret:doc1:fields.number]].')).toEqual([
      { kind: 'text', text: 'Your passport ' },
      { kind: 'item', id: 'doc1' },
      { kind: 'text', text: ' number is ' },
      { kind: 'secret', id: 'doc1', field: 'fields.number' },
      { kind: 'text', text: '.' },
    ]);
    expect(parseAnswer('No markers here')).toEqual([{ kind: 'text', text: 'No markers here' }]);
  });
});

describe('Smart scan', () => {
  it('keeps only fields the template has, with valid dates and options', () => {
    const draft = draftFromScan({
      readable: true,
      template: 'passport',
      title: '',
      owner: 'Asha',
      fields: [
        { key: 'number', value: ' Z1234567 ' },
        { key: 'expiryDate', value: '02/05/2031' },
        { key: 'issueDate', value: '2021-05-03' },
        { key: 'gender', value: 'robot' },
        { key: 'policyNumber', value: 'P-1' },
      ],
      notes: 'Issued at Bengaluru',
    });
    expect(draft.template).toBe('passport');
    expect(draft.fields).toEqual({ number: 'Z1234567', issueDate: '2021-05-03' });
    expect(draft.owner).toBe('Asha');
    expect(draft.notes).toBe('Issued at Bengaluru');
  });

  it('falls back to "other document" for a template it does not know', () => {
    expect(draftFromScan({ readable: true, template: 'spaceship', title: '', owner: '', fields: [], notes: '' }).template).toBe(
      'custom',
    );
  });
});
