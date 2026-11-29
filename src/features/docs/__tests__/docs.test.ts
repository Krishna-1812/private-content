import type { VaultItem } from '@/features/vault/repository';

import { daysUntil, formatDateInput, isoToInput, parseDateInput, dateOrderForRegion } from '../dates';
import {
  docExpiry,
  docNumber,
  emptyDoc,
  normalizeDoc,
  selectDocs,
  type DocData,
  type DocItem,
} from '../model';
import { planDocReminders } from '../reminders';
import { DOC_TEMPLATES, getTemplate, primaryField, templatesIn } from '../templates';
import { CHECKS, FORMATS, maskAadhaar, maskTail, verhoeffValid } from '../validators';

const doc = (id: string, data: Partial<DocData>, extra: Partial<DocItem> = {}): DocItem => ({
  id,
  type: 'doc',
  createdAt: 1,
  updatedAt: 1,
  ...extra,
  data: { ...emptyDoc('passport'), ...data },
});

describe('validators', () => {
  it('checks Aadhaar with the Verhoeff checksum', () => {
    expect(verhoeffValid('2363')).toBe(true);
    expect(CHECKS.aadhaar('2345 6789 0125')).toBe('invalid'); // one digit off the valid 0124
    // Build a valid number by finding its check digit.
    const base = '23456789012';
    const ok = [...'0123456789'].map((d) => base + d).find((n) => verhoeffValid(n))!;
    expect(CHECKS.aadhaar(FORMATS.aadhaar(ok))).toBe('ok');
    expect(CHECKS.aadhaar('1234 5678 9012')).toBe('invalid'); // can't start with 1
    expect(CHECKS.aadhaar('')).toBe('empty');
    expect(maskAadhaar(ok)).toBe(`XXXX XXXX ${ok.slice(-4)}`);
  });

  it('checks PAN, passports, voter IDs and vehicle numbers', () => {
    expect(CHECKS.pan('abcpe1234f')).toBe('ok');
    expect(CHECKS.pan('ABCXE1234F')).toBe('invalid');
    expect(CHECKS.passportIndia('K1234567')).toBe('ok');
    expect(CHECKS.passport('123')).toBe('invalid');
    expect(CHECKS.epic('ABC1234567')).toBe('ok');
    expect(CHECKS.vehicleReg('mh 12 ab 1234')).toBe('ok');
    expect(CHECKS.vehicleReg('22BH1234AA')).toBe('ok');
    expect(FORMATS.vehicleReg('mh12ab1234')).toBe('MH 12 AB 1234');
    expect(maskTail('K1234567')).toBe('••••4567');
  });
});

describe('dates', () => {
  it('follows the local order', () => {
    expect(dateOrderForRegion('IN')).toBe('DMY');
    expect(dateOrderForRegion('US')).toBe('MDY');
    expect(dateOrderForRegion('JP')).toBe('YMD');
  });

  it('formats while typing and parses only real dates', () => {
    expect(formatDateInput('31122030', 'DMY')).toBe('31/12/2030');
    expect(formatDateInput('203012', 'YMD')).toBe('2030/12');
    expect(parseDateInput('31/12/2030', 'DMY')).toBe('2030-12-31');
    expect(parseDateInput('12/31/2030', 'MDY')).toBe('2030-12-31');
    expect(parseDateInput('31/02/2030', 'DMY')).toBeNull();
    expect(parseDateInput('29/02/2028', 'DMY')).toBe('2028-02-29');
    expect(parseDateInput('3/12/20', 'DMY')).toBeNull();
    expect(isoToInput('2030-12-31', 'MDY')).toBe('12/31/2030');
  });

  it('counts days to a date', () => {
    const now = new Date(2026, 10, 28, 15);
    expect(daysUntil('2026-11-29', now)).toBe(1);
    expect(daysUntil('2026-11-28', now)).toBe(0);
    expect(daysUntil('2026-11-01', now)).toBe(-27);
  });
});

describe('templates', () => {
  it('has unique ids and one ID-like field on identity documents', () => {
    expect(new Set(DOC_TEMPLATES.map((t) => t.id)).size).toBe(DOC_TEMPLATES.length);
    for (const t of DOC_TEMPLATES.filter((t) => t.group === 'identity'))
      expect(primaryField(t)).not.toBeNull();
    expect(getTemplate('nope').id).toBe('custom');
  });

  it('puts Indian documents first for people in India', () => {
    expect(templatesIn('identity', true)[0]!.region).toBe('in');
    expect(templatesIn('identity', false)[0]!.id).toBe('passport');
  });
});

describe('documents', () => {
  const now = new Date(2026, 10, 28, 12);

  it('normalises fields and masks numbers', () => {
    const d = normalizeDoc({
      ...emptyDoc('pan'),
      fields: { number: ' abcpe1234f ', name: ' Anaya ', dob: '' },
    });
    expect(d.fields).toEqual({ number: 'ABCPE1234F', name: 'Anaya' });
    expect(docNumber(d, { masked: true })).toBe('••••••234F');
    const a = normalizeDoc({ ...emptyDoc('aadhaar'), fields: { number: '234567890124' } });
    expect(a.fields.number).toBe('2345 6789 0124');
    expect(docNumber(a, { masked: true })).toBe('XXXX XXXX 0124');
  });

  it('knows when a document expires', () => {
    expect(docExpiry(doc('a', { fields: { expiryDate: '2027-03-01' } }).data, now).state).toBe('soon'); // passports warn early
    expect(
      docExpiry(doc('b', { template: 'puc', fields: { expiryDate: '2027-03-01' } }).data, now).state,
    ).toBe('ok');
    expect(docExpiry(doc('c', { fields: { expiryDate: '2026-01-01' } }).data, now).state).toBe('expired');
    expect(docExpiry(doc('d', {}).data, now).state).toBe('none');
  });

  it('lists documents favourites first, then by expiry', () => {
    const items: VaultItem[] = [
      doc('late', { fields: { expiryDate: '2030-01-01' } }),
      doc('soon', { fields: { expiryDate: '2027-01-01' } }),
      doc('none', {}),
      doc('fav', {}, { favorite: true }),
      { id: 'card', type: 'card', createdAt: 1, updatedAt: 1, data: {} },
    ];
    expect(selectDocs(items).map((d) => d.id)).toEqual(['fav', 'soon', 'late', 'none']);
  });

  it('plans reminders without revealing what is in the document', () => {
    const plan = planDocReminders(
      [
        doc('p', {
          title: 'Secret title',
          owner: 'Mum',
          fields: { number: 'K1234567', expiryDate: '2027-12-01' },
        }),
        doc('off', { remindExpiry: false, fields: { expiryDate: '2027-12-01' } }),
        doc('puc', { template: 'puc', fields: { expiryDate: '2026-12-10' } }),
      ],
      now,
    );
    const ids = plan.map((r) => r.id);
    expect(ids).toContain('hush-doc-p-270');
    expect(ids).toContain('hush-doc-p-0');
    expect(ids.some((i) => i.startsWith('hush-doc-off'))).toBe(false);
    // PUC expiring in 12 days: the 15-day reminder has passed; 3 days before and the day itself remain.
    expect(ids.filter((i) => i.startsWith('hush-doc-puc'))).toEqual(['hush-doc-puc-3', 'hush-doc-puc-0']);
    const text = JSON.stringify(plan);
    for (const secret of ['Secret title', 'Mum', 'K1234567']) expect(text).not.toContain(secret);
    expect(plan[0]!.params.docKey).toBe('docs.templates.passport.name');
  });
});
