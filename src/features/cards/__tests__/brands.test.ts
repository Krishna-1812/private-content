import {
  banksWithCards,
  brandFor,
  cardDesign,
  cardSwatch,
  cardTintKey,
  suggestionsFor,
  tintKeyColors,
  withVariant,
} from '../brands';
import { CATALOG, findCatalogCard } from '../catalog';
import { emptyCard } from '../model';

describe('bank brands', () => {
  it('reads the bank from what people type', () => {
    expect(brandFor('SBI')?.id).toBe('sbi');
    expect(brandFor('State Bank of India')?.id).toBe('sbi');
    expect(brandFor('Bank of India')?.id).toBe('boi');
    expect(brandFor('BOB')?.id).toBe('bob');
    expect(brandFor('bank of baroda')?.id).toBe('bob');
    expect(brandFor('IDFC FIRST')?.id).toBe('idfc');
    expect(brandFor('AU Bank')?.id).toBe('au');
    expect(brandFor('Yes Bank')?.id).toBe('yes');
    expect(brandFor('HDFC Bank')?.id).toBe('hdfc');
    expect(brandFor('Kotak')?.id).toBe('kotak');
    expect(brandFor('Indusind')?.id).toBe('indusind');
    expect(brandFor('Aurora Credit Union')).toBeNull();
    expect(brandFor('')).toBeNull();
  });

  it('colours a card: picked design, else its bank, unless the person chose a finish', () => {
    const sbi = { ...emptyCard(), issuer: 'SBI', kind: 'debit' as const };
    expect(cardDesign(sbi)).toEqual({ bg: '#22409A', accent: '#00B5EF', ink: '#FFFFFF' });
    expect(cardDesign({ ...sbi, ownFinish: true })).toBeNull();
    expect(cardDesign({ ...sbi, issuer: 'Somewhere Bank' })).toBeNull();
    const picked = cardDesign({ ...sbi, variant: 'sbi-platinum-debit' });
    expect(picked?.accent).toBeUndefined();
    expect(cardSwatch(sbi)).toEqual(['#22409A', '#22409A']);
  });

  it('suggests the bank’s cards of the same kind', () => {
    const sbiDebit = suggestionsFor(brandFor('SBI'), 'debit').map((s) => s.card.id);
    expect(sbiDebit).toContain('sbi-platinum-debit');
    expect(sbiDebit).toContain('sbi-global-debit');
    expect(sbiDebit.every((id) => findCatalogCard(id)?.card.kind === 'debit')).toBe(true);
    const sbiCredit = suggestionsFor(brandFor('SBI'), 'credit').map((s) => s.card.id);
    expect(sbiCredit).toContain('sbi-cashback');
    expect(sbiCredit).not.toContain('sbi-platinum-debit');
    expect(suggestionsFor(brandFor('Bank of Baroda'), 'debit').map((s) => s.card.id)).toEqual([
      'bob-world-opulence-debit',
    ]);
    expect(suggestionsFor(brandFor('IDFC FIRST'), 'debit').length).toBeGreaterThanOrEqual(5);
    expect(suggestionsFor(null, 'debit')).toEqual([]);
    expect(banksWithCards('debit').map((b) => b.id)).toEqual(
      expect.arrayContaining(['sbi', 'idfc', 'bob', 'hdfc', 'icici', 'axis', 'kotak', 'indusind']),
    );
  });

  it('every catalogue bank has colours', () => {
    for (const bank of CATALOG) expect(brandFor(bank.name)).not.toBeNull();
  });

  it('picking a card sets its kind and, when blank, its issuer', () => {
    const blank = { ...emptyCard(), kind: 'credit' as const };
    const picked = withVariant(blank, 'idfc-signature-debit');
    expect(picked).toMatchObject({
      variant: 'idfc-signature-debit',
      kind: 'debit',
      issuer: 'IDFC FIRST Bank',
    });
    const typed = withVariant({ ...blank, issuer: 'IDFC' }, 'idfc-signature-debit');
    expect(typed.issuer).toBe('IDFC');
    expect(withVariant(picked, null)).toMatchObject({ variant: '', art: undefined });
  });

  it('search rows carry the bank colours too', () => {
    const key = cardTintKey({ ...emptyCard(), issuer: 'SBI' });
    expect(key).toBe('brand:sbi');
    expect(tintKeyColors(key)).toEqual(['#22409A', '#22409A']);
    expect(cardTintKey({ ...emptyCard(), issuer: 'SBI', ownFinish: true })).toBe('sky');
    expect(tintKeyColors('sky')).toBeNull();
  });
});
