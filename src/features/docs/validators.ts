/**
 * Format checks and display helpers for common ID numbers. Pure, no imports.
 * A failed check is shown as a gentle warning — it never blocks saving,
 * because real documents have exceptions.
 */

// Verhoeff tables (used by Aadhaar's last digit).
const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

export function verhoeffValid(digits: string): boolean {
  if (!/^\d+$/.test(digits)) return false;
  let c = 0;
  const rev = digits.split('').reverse();
  for (let i = 0; i < rev.length; i++) c = D[c]![P[i % 8]![Number(rev[i])]!]!;
  return c === 0;
}

export const compact = (v: string) => v.replace(/[\s-]/g, '').toUpperCase();

export type CheckResult = 'ok' | 'invalid' | 'empty';

export const CHECKS = {
  /** 12 digits, doesn't start with 0 or 1, Verhoeff checksum. */
  aadhaar(v: string): CheckResult {
    const s = compact(v);
    if (!s) return 'empty';
    return /^[2-9]\d{11}$/.test(s) && verhoeffValid(s) ? 'ok' : 'invalid';
  },
  /** AAAAA9999A; the 4th letter is the holder type. */
  pan(v: string): CheckResult {
    const s = compact(v);
    if (!s) return 'empty';
    return /^[A-Z]{3}[ABCFGHJLPT][A-Z]\d{4}[A-Z]$/.test(s) ? 'ok' : 'invalid';
  },
  /** Indian passport: one letter + 7 digits. */
  passportIndia(v: string): CheckResult {
    const s = compact(v);
    if (!s) return 'empty';
    return /^[A-Z]\d{7}$/.test(s) ? 'ok' : 'invalid';
  },
  /** Generic passport: 6–9 letters/digits. */
  passport(v: string): CheckResult {
    const s = compact(v);
    if (!s) return 'empty';
    return /^[A-Z0-9]{6,9}$/.test(s) ? 'ok' : 'invalid';
  },
  /** Voter ID (EPIC): 3 letters + 7 digits. */
  epic(v: string): CheckResult {
    const s = compact(v);
    if (!s) return 'empty';
    return /^[A-Z]{3}\d{7}$/.test(s) ? 'ok' : 'invalid';
  },
  /** Indian vehicle registration, e.g. MH12AB1234 or 22BH1234AA. */
  vehicleReg(v: string): CheckResult {
    const s = compact(v);
    if (!s) return 'empty';
    return /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/.test(s) || /^\d{2}BH\d{4}[A-Z]{1,2}$/.test(s)
      ? 'ok'
      : 'invalid';
  },
  /** Indian driving licence, e.g. MH1420110012345 (state + RTO + year + number). */
  dlIndia(v: string): CheckResult {
    const s = compact(v);
    if (!s) return 'empty';
    return /^[A-Z]{2}\d{2}\d{4}\d{7}$/.test(s) ? 'ok' : 'invalid';
  },
} as const;

export type CheckName = keyof typeof CHECKS;

export const FORMATS = {
  /** "2345 6789 0123" */
  aadhaar: (v: string) => compact(v).replace(/(\d{4})(?=\d)/g, '$1 '),
  upper: (v: string) => compact(v),
  vehicleReg: (v: string) => {
    const s = compact(v);
    const m = /^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{4})$/.exec(s);
    return m ? [m[1], m[2], m[3], m[4]].filter(Boolean).join(' ') : s;
  },
} as const;

export type FormatName = keyof typeof FORMATS;

/** "XXXX XXXX 0123": the masked form UIDAI itself recommends sharing. */
export function maskAadhaar(v: string): string {
  const s = compact(v);
  if (s.length < 4) return s;
  return `XXXX XXXX ${s.slice(-4)}`;
}

/** Generic mask: keep the last 4 characters. */
export function maskTail(v: string, keep = 4): string {
  const s = v.replace(/\s/g, '');
  if (s.length <= keep) return s;
  return '•'.repeat(Math.min(8, s.length - keep)) + s.slice(-keep);
}
