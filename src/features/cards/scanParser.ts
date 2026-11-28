/**
 * Turns raw on-device OCR lines into card fields. Deliberately conservative:
 * a number is only accepted if it passes the Luhn check, so a misread digit
 * never sneaks into the vault.
 */
import { NETWORKS, detectNetwork, luhnValid, parseExpiry, formatExpiry } from './cardNumber';

export interface ScanResult {
  number?: string;
  expiry?: string;
  holder?: string;
}

/** Characters OCR commonly confuses with digits on embossed cards. */
const DIGIT_LOOKALIKES: Record<string, string> = {
  O: '0',
  o: '0',
  D: '0',
  Q: '0',
  I: '1',
  l: '1',
  '|': '1',
  i: '1',
  Z: '2',
  z: '2',
  S: '5',
  s: '5',
  B: '8',
  G: '6',
  b: '6',
  T: '7',
};

function toDigits(token: string): string {
  return token
    .split('')
    .map((ch) => DIGIT_LOOKALIKES[ch] ?? ch)
    .join('')
    .replace(/\D/g, '');
}

function validNumber(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19 || !luhnValid(digits)) return false;
  const network = detectNetwork(digits);
  return !network || NETWORKS[network].lengths.includes(digits.length);
}

export function findCardNumber(lines: string[]): string | undefined {
  const sources = [...lines, lines.join(' ')];
  for (const source of sources) {
    // Runs of digit-ish characters, allowing single spaces/dashes between groups.
    const runs = source.match(/[0-9OoDQIl|iZzSsBGbT](?:[ -]?[0-9OoDQIl|iZzSsBGbT]){11,22}/g) ?? [];
    for (const run of runs) {
      // Only consider runs that are mostly real digits.
      const real = run.replace(/\D/g, '').length;
      const compact = run.replace(/[ -]/g, '');
      if (real / compact.length < 0.75) continue;
      const digits = toDigits(compact);
      if (validNumber(digits)) return digits;
      // A run may swallow neighbouring text — try every window of valid length.
      for (let len = 19; len >= 13; len--) {
        for (let start = 0; start + len <= digits.length; start++) {
          const slice = digits.slice(start, start + len);
          if (validNumber(slice)) return slice;
        }
      }
    }
  }
  return undefined;
}

/** The latest plausible MM/YY on the card (so "VALID FROM 01/22 THRU 01/27" → 01/27). */
export function findExpiry(lines: string[], now = new Date()): string | undefined {
  const text = lines.join(' ');
  const matches = text.match(/(?<!\d)(0[1-9]|1[0-2]|[1-9])\s?[/\-.]\s?(\d{4}|\d{2})(?!\d)/g) ?? [];
  const minYear = now.getFullYear() - 10;
  const maxYear = now.getFullYear() + 20;
  let best: { key: number; value: string } | null = null;
  for (const raw of matches) {
    const parsed = parseExpiry(raw.replace(/\s/g, ''));
    if (!parsed || parsed.year < minYear || parsed.year > maxYear) continue;
    const key = parsed.year * 12 + parsed.month;
    if (!best || key > best.key) best = { key, value: formatExpiry(parsed) };
  }
  return best?.value;
}

const NOT_A_NAME = new Set(
  [
    'VALID',
    'THRU',
    'FROM',
    'UPTO',
    'GOOD',
    'MONTH',
    'YEAR',
    'EXPIRES',
    'EXPIRY',
    'END',
    'MEMBER',
    'SINCE',
    'BANK',
    'CARD',
    'DEBIT',
    'CREDIT',
    'PREPAID',
    'FOREX',
    'PLATINUM',
    'GOLD',
    'SIGNATURE',
    'INFINITE',
    'WORLD',
    'ELITE',
    'CLASSIC',
    'TITANIUM',
    'REWARDS',
    'SELECT',
    'PREMIER',
    'BUSINESS',
    'CORPORATE',
    'INTERNATIONAL',
    'ELECTRONIC',
    'USE',
    'ONLY',
    'VISA',
    'MASTERCARD',
    'RUPAY',
    'AMEX',
    'AMERICAN',
    'EXPRESS',
    'DISCOVER',
    'MAESTRO',
    'DINERS',
    'CLUB',
    'JCB',
    'UNIONPAY',
    'CONTACTLESS',
    'AUTHORIZED',
    'NOT',
    'TRANSFERABLE',
    'CUSTOMER',
    'SERVICE',
    'HDFC',
    'ICICI',
    'SBI',
    'AXIS',
    'KOTAK',
    'CHASE',
    'CITI',
    'HSBC',
    'BARCLAYS',
    'LIMITED',
    'LTD',
  ].map((w) => w.toUpperCase()),
);

/** An all-caps line of 2–4 words that isn't card boilerplate. */
export function findHolder(lines: string[]): string | undefined {
  let best: { score: number; value: string } | null = null;
  for (const raw of lines) {
    const line = raw.trim().replace(/\s+/g, ' ');
    if (!/^[A-Z][A-Z .'-]{3,30}$/.test(line)) continue;
    const words = line.split(' ').filter((w) => w.replace(/[.'-]/g, '').length > 0);
    if (words.length < 2 || words.length > 4) continue;
    if (words.some((w) => NOT_A_NAME.has(w.replace(/[.'-]/g, '')))) continue;
    // Prefer names with longer words and fewer single-letter initials.
    const score = words.filter((w) => w.length > 2).length * 2 - words.filter((w) => w.length === 1).length;
    if (!best || score > best.score) best = { score, value: line };
  }
  return best?.value;
}

export function parseCardText(lines: string[], now = new Date()): ScanResult {
  const clean = lines.map((l) => l.trim()).filter(Boolean);
  const result: ScanResult = {};
  const number = findCardNumber(clean);
  const expiry = findExpiry(clean, now);
  const holder = findHolder(clean);
  if (number) result.number = number;
  if (expiry) result.expiry = expiry;
  if (holder) result.holder = holder;
  return result;
}

/** Merges successive frames: the first confident value of each field wins. */
export function mergeScan(previous: ScanResult, next: ScanResult): ScanResult {
  return {
    number: previous.number ?? next.number,
    expiry: previous.expiry ?? next.expiry,
    holder: previous.holder ?? next.holder,
  };
}

export const scanIsComplete = (r: ScanResult) => !!r.number && !!r.expiry;
