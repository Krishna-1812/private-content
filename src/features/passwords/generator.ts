import { wordlist } from '@scure/bip39/wordlists/english.js';

import { randomInt } from '@/features/security/crypto/random';

/** Password generation with the OS's secure random source. */
export interface RandomOptions {
  length: number;
  upper: boolean;
  lower: boolean;
  digits: boolean;
  symbols: boolean;
  /** Leaves out look-alikes such as I, l, 1, O and 0. */
  avoidAmbiguous: boolean;
}

export interface MemorableOptions {
  words: number;
  separator: string;
  capitalize: boolean;
  addNumber: boolean;
}

export const DEFAULT_RANDOM: RandomOptions = {
  length: 20,
  upper: true,
  lower: true,
  digits: true,
  symbols: true,
  avoidAmbiguous: true,
};

export const DEFAULT_MEMORABLE: MemorableOptions = {
  words: 4,
  separator: '-',
  capitalize: true,
  addNumber: true,
};

const SETS = {
  upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lower: 'abcdefghijklmnopqrstuvwxyz',
  digits: '0123456789',
  symbols: '!@#$%^&*-_=+?.:~',
};
const AMBIGUOUS = /[Il1O0o]/g;

function pools(o: RandomOptions): string[] {
  const keys = (['upper', 'lower', 'digits', 'symbols'] as const).filter((k) => o[k]);
  const chosen = keys.length ? keys : (['lower'] as const);
  return chosen.map((k) => (o.avoidAmbiguous ? SETS[k].replace(AMBIGUOUS, '') : SETS[k]));
}

const pick = (s: string) => s[randomInt(s.length)]!;

/** Uniform random password containing at least one character from every chosen set. */
export function randomPassword(o: RandomOptions = DEFAULT_RANDOM): string {
  const sets = pools(o);
  const all = sets.join('');
  const length = Math.max(Math.min(o.length, 128), sets.length, 4);
  const chars = sets.map(pick);
  while (chars.length < length) chars.push(pick(all));
  // Fisher–Yates so the guaranteed characters aren't always first.
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join('');
}

/** "Maple-Orbit-Velvet-Hunt7": easy to type, from the 2048-word BIP39 list (11 bits a word). */
export function memorablePassword(o: MemorableOptions = DEFAULT_MEMORABLE): string {
  const n = Math.max(3, Math.min(o.words, 10));
  const words = Array.from({ length: n }, () => {
    const w = wordlist[randomInt(wordlist.length)]!;
    return o.capitalize ? w[0]!.toUpperCase() + w.slice(1) : w;
  });
  if (o.addNumber) {
    const i = randomInt(n);
    words[i] = words[i]! + String(randomInt(10));
  }
  return words.join(o.separator);
}

/** Bits of entropy the generator itself put in (what an attacker who knows the settings faces). */
export function generatorEntropy(mode: 'random' | 'memorable', o: RandomOptions | MemorableOptions): number {
  if (mode === 'memorable') {
    const m = o as MemorableOptions;
    const n = Math.max(3, Math.min(m.words, 10));
    return n * Math.log2(wordlist.length) + (m.addNumber ? Math.log2(10 * n) : 0);
  }
  const r = o as RandomOptions;
  const size = pools(r).join('').length;
  return Math.max(Math.min(r.length, 128), 4) * Math.log2(size);
}
