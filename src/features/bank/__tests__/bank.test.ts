import {
  composeShareText,
  defaultShareFields,
  emptyBank,
  normalizeBank,
  upiPayUri,
  type ShareField,
} from '../model';
import { bankFromIfsc, ibanValid, ifscValid, maskAccount, swiftValid, upiValid } from '../validators';

const labels = Object.fromEntries(
  ['holder', 'bank', 'accountNumber', 'ifsc', 'accountType', 'branch', 'swift', 'iban', 'upi'].map((k) => [
    k,
    k.toUpperCase(),
  ]),
) as Record<ShareField, string>;

describe('bank validators', () => {
  it('checks IFSC, SWIFT, IBAN and UPI IDs', () => {
    expect(ifscValid('hdfc0001234')).toBe(true);
    expect(ifscValid('HDFC1001234')).toBe(false); // 5th character must be 0
    expect(swiftValid('SBININBB')).toBe(true);
    expect(swiftValid('SBININBB104')).toBe(true);
    expect(swiftValid('SBIN')).toBe(false);
    expect(ibanValid('DE89 3704 0044 0532 0130 00')).toBe(true);
    expect(ibanValid('GB82 WEST 1234 5698 7654 32')).toBe(true);
    expect(ibanValid('DE89 3704 0044 0532 0130 01')).toBe(false);
    expect(upiValid('anaya.sharma@okhdfcbank')).toBe(true);
    expect(upiValid('9876543210@ybl')).toBe(true);
    expect(upiValid('not a vpa')).toBe(false);
  });

  it('names the bank from its IFSC and masks numbers', () => {
    expect(bankFromIfsc('sbin0004567')).toBe('State Bank of India');
    expect(bankFromIfsc('ZZZZ0000001')).toBeNull();
    expect(maskAccount('50100234567891')).toBe('••••7891');
  });
});

describe('bank accounts', () => {
  const acct = normalizeBank({
    ...emptyBank(),
    holder: ' Anaya Sharma ',
    accountNumber: '5010 0234 5678 91',
    ifsc: 'hdfc0001234',
    upiIds: ['anaya@okhdfcbank', ' anaya@okhdfcbank ', ''],
    netBankingId: 'anaya_s',
    netBankingPassword: 'secret',
    notes: 'private',
  });

  it('normalises and fills the bank name', () => {
    expect(acct).toMatchObject({
      bank: 'HDFC Bank',
      holder: 'Anaya Sharma',
      accountNumber: '50100234567891',
      ifsc: 'HDFC0001234',
      upiIds: ['anaya@okhdfcbank'],
    });
  });

  it('composes share text with only what you chose, never logins or notes', () => {
    const fields = defaultShareFields(acct);
    expect(fields).toEqual(['holder', 'bank', 'accountNumber', 'ifsc', 'upi']);
    const text = composeShareText(acct, fields, labels, 'Savings');
    expect(text).toBe(
      'HOLDER: Anaya Sharma\nBANK: HDFC Bank\nACCOUNTNUMBER: 50100234567891\nIFSC: HDFC0001234\nUPI: anaya@okhdfcbank',
    );
    for (const secret of ['anaya_s', 'secret', 'private']) expect(text).not.toContain(secret);
  });

  it('builds a UPI pay link', () => {
    expect(upiPayUri('anaya@okhdfcbank', 'Anaya Sharma')).toBe(
      'upi://pay?pa=anaya%40okhdfcbank&pn=Anaya%20Sharma&cu=INR',
    );
  });
});
