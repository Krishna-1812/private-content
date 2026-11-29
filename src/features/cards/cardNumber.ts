/**
 * Card-number helpers: network detection, Luhn checks, formatting and
 * expiry maths. Pure functions, unit-tested, no React.
 */

export type NetworkId =
  'visa' | 'mastercard' | 'amex' | 'rupay' | 'discover' | 'diners' | 'jcb' | 'maestro' | 'unionpay';

export interface NetworkInfo {
  id: NetworkId;
  label: string;
  /** Inclusive prefix ranges, compared on the same number of leading digits. */
  ranges: readonly (readonly [number, number] | number)[];
  lengths: readonly number[];
  cvvLength: number;
  /** Positions after which a space is shown. */
  gaps: readonly number[];
}

const STD_GAPS = [4, 8, 12, 16] as const;

export const NETWORKS: Record<NetworkId, NetworkInfo> = {
  visa: { id: 'visa', label: 'Visa', ranges: [4], lengths: [13, 16, 19], cvvLength: 3, gaps: STD_GAPS },
  mastercard: {
    id: 'mastercard',
    label: 'Mastercard',
    ranges: [
      [51, 55],
      [2221, 2720],
    ],
    lengths: [16],
    cvvLength: 3,
    gaps: STD_GAPS,
  },
  amex: {
    id: 'amex',
    label: 'American Express',
    ranges: [34, 37],
    lengths: [15],
    cvvLength: 4,
    gaps: [4, 10],
  },
  rupay: {
    id: 'rupay',
    label: 'RuPay',
    ranges: [
      [508500, 508999],
      [606985, 607984],
      [608001, 608500],
      [652150, 653149],
      [817200, 820199],
    ],
    lengths: [16],
    cvvLength: 3,
    gaps: STD_GAPS,
  },
  discover: {
    id: 'discover',
    label: 'Discover',
    ranges: [6011, [644, 649], 65, [622126, 622925]],
    lengths: [16, 17, 18, 19],
    cvvLength: 3,
    gaps: STD_GAPS,
  },
  diners: {
    id: 'diners',
    label: 'Diners Club',
    ranges: [[300, 305], 36, 38, 39],
    lengths: [14, 15, 16, 17, 18, 19],
    cvvLength: 3,
    gaps: [4, 10],
  },
  jcb: {
    id: 'jcb',
    label: 'JCB',
    ranges: [[3528, 3589]],
    lengths: [16, 17, 18, 19],
    cvvLength: 3,
    gaps: STD_GAPS,
  },
  maestro: {
    id: 'maestro',
    label: 'Maestro',
    ranges: [5018, 5020, 5038, 5893, 6304, 6759, [6761, 6763]],
    lengths: [12, 13, 14, 15, 16, 17, 18, 19],
    cvvLength: 3,
    gaps: STD_GAPS,
  },
  unionpay: {
    id: 'unionpay',
    label: 'UnionPay',
    ranges: [62, [8100, 8171]],
    lengths: [16, 17, 18, 19],
    cvvLength: 3,
    gaps: STD_GAPS,
  },
};

export const NETWORK_IDS = Object.keys(NETWORKS) as NetworkId[];

export function isNetworkId(value: unknown): value is NetworkId {
  return typeof value === 'string' && value in NETWORKS;
}

export const MIN_CARD_DIGITS = 12;
export const MAX_CARD_DIGITS = 19;

/** Keeps only digits (and caps the length). */
export function digitsOnly(value: string, max = MAX_CARD_DIGITS): string {
  return value.replace(/\D/g, '').slice(0, max);
}

/**
 * The network whose prefix range matches, preferring the most specific
 * (longest) prefix — so a RuPay 6521… isn't mistaken for Discover 65….
 */
export function detectNetwork(input: string): NetworkId | null {
  const digits = digitsOnly(input);
  if (!digits) return null;
  let best: { id: NetworkId; len: number } | null = null;
  for (const net of Object.values(NETWORKS)) {
    for (const range of net.ranges) {
      const [lo, hi] = typeof range === 'number' ? [range, range] : range;
      const len = String(lo).length;
      if (digits.length < len) continue;
      const prefix = Number(digits.slice(0, len));
      if (prefix >= lo && prefix <= hi && (!best || len > best.len)) best = { id: net.id, len };
    }
  }
  return best?.id ?? null;
}

export function luhnValid(input: string): boolean {
  const digits = digitsOnly(input, 32);
  if (digits.length < MIN_CARD_DIGITS) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    double = !double;
  }
  return sum % 10 === 0;
}

export function maxLengthFor(network: NetworkId | null): number {
  if (!network) return MAX_CARD_DIGITS;
  return Math.max(...NETWORKS[network].lengths);
}

/** "4242424242424242" → "4242 4242 4242 4242" (Amex: 4-6-5). */
export function formatCardNumber(input: string, network = detectNetwork(input)): string {
  const digits = digitsOnly(input, maxLengthFor(network));
  const gaps = network ? NETWORKS[network].gaps : STD_GAPS;
  let out = '';
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && gaps.includes(i)) out += ' ';
    out += digits[i];
  }
  return out;
}

/** The groups a card face shows, masked except for the last four. */
export function cardGroups(input: string, opts: { masked: boolean }): string[] {
  const digits = digitsOnly(input);
  if (!digits) return ['••••', '••••', '••••', '••••'];
  const formatted = formatCardNumber(digits).split(' ');
  if (!opts.masked) return formatted;
  const visibleFrom = digits.length - 4;
  let index = 0;
  return formatted.map((group) =>
    group
      .split('')
      .map((ch) => (index++ < visibleFrom ? '•' : ch))
      .join(''),
  );
}

export const lastFour = (input: string) => digitsOnly(input).slice(-4);

export type NumberProblem = 'empty' | 'short' | 'luhn' | null;

export function cardNumberProblem(input: string, opts: { requireLuhn: boolean }): NumberProblem {
  const digits = digitsOnly(input);
  if (!digits) return 'empty';
  const network = detectNetwork(digits);
  const lengths = network ? NETWORKS[network].lengths : null;
  if (digits.length < MIN_CARD_DIGITS || (lengths && digits.length < Math.min(...lengths))) return 'short';
  if (opts.requireLuhn && !luhnValid(digits)) return 'luhn';
  return null;
}

export function cvvLengthFor(network: NetworkId | null): number {
  return network ? NETWORKS[network].cvvLength : 4;
}

// ─── Expiry ──────────────────────────────────────────────────────────────────

/** Formats free typing into "MM/YY" ("4" → "04/" only once a 2nd digit can't fit). */
export function formatExpiryInput(next: string, previous = ''): string {
  let digits = next.replace(/\D/g, '').slice(0, 4);
  // A lone 2–9 can only be a month like 02–09.
  if (digits.length === 1 && Number(digits) > 1) digits = `0${digits}`;
  // Deleting the slash also deletes the digit before it.
  if (previous.endsWith('/') && next.length < previous.length) return digits.slice(0, 1);
  if (digits.length >= 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return digits;
}

export interface Expiry {
  month: number; // 1–12
  year: number; // four digits
}

export function parseExpiry(value: string | undefined | null): Expiry | null {
  if (!value) return null;
  const m = /^\s*(\d{1,2})\s*[/\-.]\s*(\d{2}|\d{4})\s*$/.exec(value);
  if (!m) return null;
  const month = Number(m[1]);
  let year = Number(m[2]);
  if (month < 1 || month > 12) return null;
  if (year < 100) year += 2000;
  return { month, year };
}

export const formatExpiry = ({ month, year }: Expiry) =>
  `${String(month).padStart(2, '0')}/${String(year % 100).padStart(2, '0')}`;

/** Cards are valid through the last moment of their expiry month. */
export function expiryEnd(expiry: Expiry): Date {
  return new Date(expiry.year, expiry.month, 1, 0, 0, 0, -1);
}

export type ExpiryStatus = 'expired' | 'soon' | 'ok' | 'invalid';

export const EXPIRY_SOON_DAYS = 60;

export function expiryStatus(value: string | undefined, now = new Date()): ExpiryStatus {
  const expiry = parseExpiry(value);
  if (!expiry) return 'invalid';
  const end = expiryEnd(expiry).getTime();
  if (end < now.getTime()) return 'expired';
  if (end - now.getTime() <= EXPIRY_SOON_DAYS * 86_400_000) return 'soon';
  return 'ok';
}

/** Whole months left until expiry (0 = expires this month). Negative once expired. */
export function monthsUntilExpiry(value: string | undefined, now = new Date()): number | null {
  const expiry = parseExpiry(value);
  if (!expiry) return null;
  return (expiry.year - now.getFullYear()) * 12 + (expiry.month - (now.getMonth() + 1));
}
