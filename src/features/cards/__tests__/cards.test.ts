import {
  cardGroups,
  cardNumberProblem,
  detectNetwork,
  expiryStatus,
  formatCardNumber,
  formatExpiryInput,
  luhnValid,
  monthsUntilExpiry,
  parseExpiry,
} from '../cardNumber';
import { emptyCard, normalizeCard, sortCards, type CardItem } from '../model';
import { billReminderDay, planCardReminders } from '../reminders';
import { findCardNumber, findExpiry, findHolder, mergeScan, parseCardText } from '../scanParser';

/** Appends a Luhn check digit so any prefix becomes a valid test number. */
function withLuhn(prefix: string, length: number): string {
  let body = prefix.padEnd(length - 1, '0');
  for (let d = 0; d <= 9; d++) {
    if (luhnValid(body + d)) return body + d;
  }
  throw new Error('unreachable');
}

describe('network detection', () => {
  it.each([
    ['4242424242424242', 'visa'],
    ['5555555555554444', 'mastercard'],
    ['2223003122003222', 'mastercard'],
    ['378282246310005', 'amex'],
    ['6011111111111117', 'discover'],
    ['30569309025904', 'diners'],
    ['3530111333300000', 'jcb'],
    ['6759649826438453', 'maestro'],
    ['6200000000000005', 'unionpay'],
    [withLuhn('652150', 16), 'rupay'],
    [withLuhn('508512', 16), 'rupay'],
    [withLuhn('607100', 16), 'rupay'],
    [withLuhn('6540', 16), 'discover'],
  ])('%s → %s', (number, network) => {
    expect(detectNetwork(number)).toBe(network);
  });

  it('works on partial input and ignores spaces', () => {
    expect(detectNetwork('4')).toBe('visa');
    expect(detectNetwork('37')).toBe('amex');
    expect(detectNetwork('5105 1051')).toBe('mastercard');
    expect(detectNetwork('')).toBeNull();
    expect(detectNetwork('9999')).toBeNull();
  });
});

describe('Luhn + validation', () => {
  it('validates check digits', () => {
    expect(luhnValid('4242424242424242')).toBe(true);
    expect(luhnValid('4242424242424241')).toBe(false);
    expect(luhnValid('4242 4242 4242 4242')).toBe(true);
    expect(luhnValid('42')).toBe(false);
  });

  it('reports the first problem', () => {
    expect(cardNumberProblem('', { requireLuhn: true })).toBe('empty');
    expect(cardNumberProblem('4242 4242', { requireLuhn: true })).toBe('short');
    expect(cardNumberProblem('4242424242424241', { requireLuhn: true })).toBe('luhn');
    expect(cardNumberProblem('4242424242424241', { requireLuhn: false })).toBeNull();
    expect(cardNumberProblem('4242424242424242', { requireLuhn: true })).toBeNull();
    expect(cardNumberProblem('37828224631000', { requireLuhn: true })).toBe('short'); // Amex needs 15
  });
});

describe('formatting', () => {
  it('groups by network', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('378282246310005')).toBe('3782 822463 10005');
    expect(formatCardNumber('37828224631000599')).toBe('3782 822463 10005'); // capped at 15
    expect(formatCardNumber('42424')).toBe('4242 4');
  });

  it('masks all but the last four', () => {
    expect(cardGroups('4242424242424242', { masked: true })).toEqual(['••••', '••••', '••••', '4242']);
    expect(cardGroups('378282246310005', { masked: true })).toEqual(['••••', '••••••', '•0005']);
    expect(cardGroups('4242424242424242', { masked: false })).toEqual(['4242', '4242', '4242', '4242']);
    expect(cardGroups('', { masked: true })).toHaveLength(4);
  });
});

describe('expiry', () => {
  it('formats typing', () => {
    expect(formatExpiryInput('1')).toBe('1');
    expect(formatExpiryInput('4')).toBe('04/');
    expect(formatExpiryInput('12')).toBe('12/');
    expect(formatExpiryInput('12/2')).toBe('12/2');
    expect(formatExpiryInput('12/279')).toBe('12/27');
    expect(formatExpiryInput('12', '12/')).toBe('1'); // backspace over the slash
  });

  it('parses and rejects', () => {
    expect(parseExpiry('09/29')).toEqual({ month: 9, year: 2029 });
    expect(parseExpiry('9/2031')).toEqual({ month: 9, year: 2031 });
    expect(parseExpiry('13/29')).toBeNull();
    expect(parseExpiry('00/29')).toBeNull();
    expect(parseExpiry('')).toBeNull();
  });

  it('knows when a card expires', () => {
    const now = new Date(2026, 10, 28); // 28 Nov 2026
    expect(expiryStatus('11/26', now)).toBe('soon'); // valid through 30 Nov
    expect(expiryStatus('10/26', now)).toBe('expired');
    expect(expiryStatus('12/26', now)).toBe('soon');
    expect(expiryStatus('01/27', now)).toBe('ok'); // 64 days away
    expect(expiryStatus('06/28', now)).toBe('ok');
    expect(expiryStatus('nope', now)).toBe('invalid');
    expect(monthsUntilExpiry('11/26', now)).toBe(0);
    expect(monthsUntilExpiry('02/27', now)).toBe(3);
  });
});

describe('card model', () => {
  it('normalises before saving', () => {
    const card = normalizeCard({
      ...emptyCard(),
      kind: 'debit',
      number: '4242 4242 4242 4242',
      holder: '  anaya   sharma ',
      cvv: '1a23',
      billDueDay: 5,
      remindBill: true,
    });
    expect(card.number).toBe('4242424242424242');
    expect(card.network).toBe('visa');
    expect(card.holder).toBe('ANAYA SHARMA');
    expect(card.cvv).toBe('123');
    expect(card.billDueDay).toBeNull(); // debit cards have no bill
    expect(card.remindBill).toBe(false);
  });

  it('sorts favourites first, then newest', () => {
    const mk = (id: string, createdAt: number, favorite = false) =>
      ({ id, type: 'card', data: emptyCard(), createdAt, updatedAt: createdAt, favorite }) as CardItem;
    const sorted = sortCards([mk('a', 1), mk('b', 3), mk('c', 2, true)]);
    expect(sorted.map((c) => c.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('reminders', () => {
  const now = new Date(2026, 10, 28, 12);
  const card = (data: Partial<ReturnType<typeof emptyCard>>): CardItem => ({
    id: 'x1',
    type: 'card',
    data: { ...emptyCard(), number: '4242424242424242', ...data },
    createdAt: 0,
    updatedAt: 0,
  });

  it('plans two expiry reminders and a monthly bill reminder', () => {
    const plan = planCardReminders(
      [card({ expiry: '03/27', remindExpiry: true, kind: 'credit', billDueDay: 15, remindBill: true })],
      now,
    );
    expect(plan.map((p) => p.id)).toEqual(['hush-card-x1-exp-1', 'hush-card-x1-exp-0', 'hush-card-x1-bill']);
    const [before, of, bill] = plan;
    expect(before?.trigger).toEqual({ kind: 'date', date: new Date(2027, 1, 1, 10) });
    expect(of?.trigger).toEqual({ kind: 'date', date: new Date(2027, 2, 1, 10) });
    expect(bill?.trigger).toEqual({ kind: 'monthly', day: 12, hour: 10, minute: 0 });
    expect(before?.params).toEqual({ last4: '4242' });
  });

  it('never schedules in the past and respects toggles', () => {
    expect(planCardReminders([card({ expiry: '11/26', remindExpiry: true })], now)).toEqual([]);
    expect(planCardReminders([card({ expiry: '12/26', remindExpiry: true })], now)).toHaveLength(1);
    expect(planCardReminders([card({ expiry: '03/27', remindExpiry: false })], now)).toEqual([]);
    expect(
      planCardReminders(
        [card({ kind: 'debit', billDueDay: 10, remindBill: true, remindExpiry: false })],
        now,
      ),
    ).toEqual([]);
  });

  it('keeps reminder text free of names', () => {
    const plan = planCardReminders(
      [card({ expiry: '03/27', issuer: 'Secret Bank', nickname: 'Travel' })],
      now,
    );
    for (const p of plan) expect(JSON.stringify(p.params)).not.toMatch(/Secret|Travel|424242424242/);
  });

  it('wraps bill reminder days into 1–28', () => {
    expect(billReminderDay(15)).toBe(12);
    expect(billReminderDay(31)).toBe(28);
    expect(billReminderDay(3)).toBe(28);
    expect(billReminderDay(1)).toBe(26);
  });
});

describe('scan parser', () => {
  const now = new Date(2026, 10, 28);

  it('reads a typical card', () => {
    const lines = [
      'HDFC BANK',
      'Millennia',
      '4242 4242 4242 4242',
      'VALID FROM 01/22',
      'VALID THRU 01/29',
      'ANAYA SHARMA',
      'VISA',
    ];
    expect(parseCardText(lines, now)).toEqual({
      number: '4242424242424242',
      expiry: '01/29',
      holder: 'ANAYA SHARMA',
    });
  });

  it('fixes OCR look-alikes but only accepts Luhn-valid numbers', () => {
    expect(findCardNumber(['4242 4242 4242 4Z4Z'])).toBe('4242424242424242');
    expect(findCardNumber(['5555 5555 5555 4444'])).toBe('5555555555554444');
    expect(findCardNumber(['3782 822463 10005'])).toBe('378282246310005');
    expect(findCardNumber(['4242 4242 4242 4241'])).toBeUndefined();
    expect(findCardNumber(['Customer care 1800 202 6161'])).toBeUndefined();
  });

  it('finds numbers split across lines', () => {
    expect(findCardNumber(['4242 4242', '4242 4242'])).toBe('4242424242424242');
  });

  it('picks the latest plausible expiry', () => {
    expect(findExpiry(['MEMBER SINCE 08/15', 'GOOD THRU 08/30'], now)).toBe('08/30');
    expect(findExpiry(['VALID THRU 12/2031'], now)).toBe('12/31');
    expect(findExpiry(['13/45'], now)).toBeUndefined();
  });

  it('finds the holder name, skipping boilerplate', () => {
    expect(findHolder(['PLATINUM CARD', 'VALID THRU', 'R K NARAYAN', 'PRIYA MEHTA'])).toBe('PRIYA MEHTA');
    expect(findHolder(['DEBIT CARD', 'VISA SIGNATURE'])).toBeUndefined();
  });

  it('merges frames, keeping the first confident value', () => {
    expect(mergeScan({ number: '1' }, { number: '2', expiry: '01/30' })).toEqual({
      number: '1',
      expiry: '01/30',
      holder: undefined,
    });
  });
});
