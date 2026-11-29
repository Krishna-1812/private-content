import { emptyCard } from '@/features/cards/model';
import { emptyDoc } from '@/features/docs/model';
import { emptyContact, emptyMedical } from '@/features/medical/model';
import { emptyNote } from '@/features/notes/model';
import type { VaultItem } from '@/features/vault/repository';

import { recordPdfHtml } from '../pdf';
import { composeShareText, defaultSelection, shareSpecFor, toggleField } from '../records';

jest.mock('expo-print', () => ({}));

const t = (k: string) => k;
const item = (type: string, data: unknown, id = 'x'): VaultItem =>
  ({ id, type, data, createdAt: 1, updatedAt: 1 }) as VaultItem;

const card = item('card', {
  ...emptyCard(),
  number: '4111111111111111',
  network: 'visa',
  holder: 'ASHA RAO',
  expiry: '09/29',
  cvv: '737',
  pin: '9921',
  issuer: 'Aurora Bank',
  supportPhone: '1800 123',
});

describe('sharing records', () => {
  it('never lists or sends a card’s CVV or PIN, and masks the number by default', () => {
    const spec = shareSpecFor(card, [card], t)!;
    expect(spec.fields.map((f) => f.key)).not.toEqual(expect.arrayContaining(['cvv', 'pin']));
    const everything = new Set(spec.fields.map((f) => f.key));
    const all = composeShareText(spec, everything);
    expect(all).not.toContain('737');
    expect(all).not.toContain('9921');

    const text = composeShareText(spec, defaultSelection(spec));
    expect(text).toContain('•••• 1111');
    expect(text).not.toContain('4111');
    expect(text).not.toContain('09/29');
  });

  it('shows either the last 4 or the full card number, never both', () => {
    const spec = shareSpecFor(card, [card], t)!;
    const full = toggleField(spec, defaultSelection(spec), 'number');
    expect(full.has('number')).toBe(true);
    expect(full.has('last4')).toBe(false);
    expect(composeShareText(spec, full)).toContain('4111 1111 1111 1111');
    const off = toggleField(spec, full, 'number');
    expect(off.has('number') || off.has('last4')).toBe(false);
  });

  it('shares a document’s fields, custom fields and scans, with notes off by default', () => {
    const d = emptyDoc('passport');
    d.owner = 'Asha';
    d.fields = { number: 'X1234567', expiryDate: '2031-04-02' };
    d.extra = [{ label: 'File no.', value: 'BLR-77' }];
    d.notes = 'Renewed in Bengaluru';
    const spec = shareSpecFor(item('doc', d), [], t)!;
    const text = composeShareText(spec, defaultSelection(spec));
    expect(text).toContain('docs.fields.number: X1234567');
    expect(text).toContain('File no.: BLR-77');
    expect(text).not.toContain('Renewed');
    expect(spec.fields.find((f) => f.key === 'f:expiryDate')?.value).not.toBe('2031-04-02'); // formatted
  });

  it('shares a checklist note as ticked lines without labels', () => {
    const n = emptyNote('checklist');
    n.title = 'Packing';
    n.items = [
      { id: 'a', text: 'Passport', done: true },
      { id: 'b', text: 'Charger', done: false },
    ];
    const spec = shareSpecFor(item('note', n), [], t)!;
    expect(composeShareText(spec, defaultSelection(spec))).toBe('Packing\n\n☑ Passport\n☐ Charger');
  });

  it('puts the main emergency contact first on a Medical ID', () => {
    const m = { ...emptyMedical('Dad'), bloodGroup: 'O+' as const, allergies: ['Penicillin'] };
    const c1 = item('contact', { ...emptyContact(), name: 'Ravi', phone: '111' }, 'c1');
    const c2 = item('contact', { ...emptyContact(), name: 'Mum', phone: '222', primary: true }, 'c2');
    const spec = shareSpecFor(item('medical', m), [c1, c2], t)!;
    const text = composeShareText(spec, defaultSelection(spec));
    expect(text).toContain('medical.fields.bloodGroup: O+');
    expect(text.indexOf('Mum')).toBeLessThan(text.indexOf('Ravi'));
  });

  it('escapes what goes into the PDF', () => {
    const n = { ...emptyNote(), title: '<b>x</b>', body: 'a & b' };
    const spec = shareSpecFor(item('note', n), [], t)!;
    const html = recordPdfHtml(spec, defaultSelection(spec), [], { sharedOn: 'today' });
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('a &amp; b');
  });
});
