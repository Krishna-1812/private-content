/**
 * A small, offline password strength estimate. It looks at length and
 * variety, then knocks off points for the patterns people (and crackers)
 * use most: common passwords, sequences, repeats, keyboard runs, years.
 */
export type StrengthScore = 0 | 1 | 2 | 3 | 4;

/** The most common passwords and their bases (lower-case, de-leeted). */
const COMMON = new Set(
  `123456 123456789 12345678 password qwerty 12345 1234567 111111 123123 abc123 1234567890 password1 iloveyou 000000 qwerty123 1q2w3e4r dragon monkey letmein football baseball sunshine princess admin welcome login master hello freedom whatever shadow superman batman trustno1 passw0rd starwars michael jennifer jordan hunter ranger buster soccer harley andrew charlie thomas tigger robert daniel cricket india mumbai delhi krishna ganesh omsairam jaishriram sairam qwertyuiop asdfgh asdfghjkl zxcvbnm 654321 987654321 112233 121212 159753 666666 777777 888888 999999 changeme secret love cheese computer internet samsung apple google facebook instagram`.split(
    /\s+/,
  ),
);

const LEET: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
  '!': 'i',
};
const deleet = (s: string) => s.toLowerCase().replace(/[013457@$!]/g, (c) => LEET[c] ?? c);

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890', 'abcdefghijklmnopqrstuvwxyz'];

function charsetSize(pw: string): number {
  let n = 0;
  if (/[a-z]/.test(pw)) n += 26;
  if (/[A-Z]/.test(pw)) n += 26;
  if (/\d/.test(pw)) n += 10;
  if (/[^a-zA-Z\d]/.test(pw)) n += 33;
  return Math.max(n, 1);
}

/** Length of runs like "abcd", "4321" or "qwer" (forwards or backwards). */
function sequenceChars(pw: string): number {
  const s = pw.toLowerCase();
  let total = 0;
  for (let i = 0; i < s.length;) {
    let run = 1;
    for (const row of ROWS) {
      for (const dir of [1, -1]) {
        let k = 1;
        while (i + k < s.length) {
          const a = row.indexOf(s[i + k - 1]!);
          const b = row.indexOf(s[i + k]!);
          if (a < 0 || b < 0 || b - a !== dir) break;
          k++;
        }
        run = Math.max(run, k);
      }
    }
    if (run >= 3) {
      total += run;
      i += run;
    } else i++;
  }
  return total;
}

function repeatedChars(pw: string): number {
  let total = 0;
  const m = pw.match(/(.)\1{2,}/g) ?? [];
  for (const r of m) total += r.length - 1;
  // Repeated chunks like "abcabc".
  const chunk = /^(.{2,})\1+$/.exec(pw);
  if (chunk) total = Math.max(total, pw.length - chunk[1]!.length);
  return total;
}

export interface Strength {
  score: StrengthScore;
  bits: number;
  /** i18n keys for what's holding it back. */
  warnings: ('common' | 'short' | 'sequence' | 'repeat' | 'year' | 'oneKind')[];
}

export function estimateStrength(pw: string): Strength {
  if (!pw) return { score: 0, bits: 0, warnings: [] };
  const warnings: Strength['warnings'] = [];
  // "Krishna2024!" → "krishna": drop trailing digits/symbols before un-leeting.
  const candidates = [pw, pw.replace(/[\d\W_]+$/, '')].map((v) => deleet(v).replace(/[^a-z0-9]/g, ''));
  if (
    candidates.some((c) => COMMON.has(c) || COMMON.has(c.replace(/\d+$/, ''))) ||
    COMMON.has(pw.toLowerCase())
  ) {
    return { score: 0, bits: Math.min(10, pw.length), warnings: ['common'] };
  }

  let effective = pw.length;
  const seq = sequenceChars(pw);
  if (seq) {
    effective -= seq * 0.75;
    warnings.push('sequence');
  }
  const rep = repeatedChars(pw);
  if (rep) {
    effective -= rep * 0.85;
    warnings.push('repeat');
  }
  if (/(19|20)\d{2}/.test(pw)) {
    effective -= 2.5;
    warnings.push('year');
  }
  const size = charsetSize(pw);
  if (size <= 26 || /^\d+$/.test(pw)) warnings.push('oneKind');
  if (pw.length < 10) warnings.push('short');

  const bits = Math.max(0, effective) * Math.log2(size);
  const score: StrengthScore = bits < 28 ? 0 : bits < 40 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
  return { score, bits: Math.round(bits), warnings };
}

export const isWeak = (pw: string) => !!pw && estimateStrength(pw).score <= 1;
