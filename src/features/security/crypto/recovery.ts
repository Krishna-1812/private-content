import { entropyToMnemonic, mnemonicToEntropy, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

import { randomBytes } from './random';

/**
 * The Recovery Kit secret: 128 bits of entropy shown as 12 English words
 * (BIP-39 wordlist, with a built-in checksum that catches typos).
 */
export const RECOVERY_ENTROPY_BYTES = 16;
export const RECOVERY_WORD_COUNT = 12;

/**
 * The recovery secret held for a Google account (see server/src/accountKeys.ts),
 * in the same 12-word form, so every recovery path works unchanged. It's never shown.
 */
export function secretToPhrase(secret: Uint8Array): string[] {
  if (secret.length !== RECOVERY_ENTROPY_BYTES) throw new Error('Bad account secret');
  return entropyToMnemonic(secret, wordlist).split(' ');
}

export function generateRecoveryPhrase(): string[] {
  return entropyToMnemonic(randomBytes(RECOVERY_ENTROPY_BYTES), wordlist).split(' ');
}

/** Lower-cases, trims and collapses whitespace/punctuation between words. */
export function normalizePhrase(input: string | string[]): string[] {
  const text = Array.isArray(input) ? input.join(' ') : input;
  return text
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function isValidPhrase(words: string[]): boolean {
  return words.length === RECOVERY_WORD_COUNT && validateMnemonic(words.join(' '), wordlist);
}

export function phraseToEntropy(words: string[]): Uint8Array {
  if (!isValidPhrase(words)) throw new Error('Invalid recovery phrase');
  return mnemonicToEntropy(words.join(' '), wordlist);
}

export function isRecoveryWord(word: string): boolean {
  return wordlist.includes(word);
}

/** Wordlist suggestions for the recovery entry keyboard. */
export function suggestWords(prefix: string, limit = 4): string[] {
  const p = prefix.trim().toLowerCase();
  if (!p) return [];
  const out: string[] = [];
  for (const w of wordlist) {
    if (w.startsWith(p)) {
      out.push(w);
      if (out.length >= limit) break;
    }
  }
  return out;
}

/** Random distractor words for the "which word is #n?" verification quiz. */
export function randomWords(count: number, exclude: string[]): string[] {
  const out = new Set<string>();
  while (out.size < count) {
    const bytes = randomBytes(2);
    const w = wordlist[((bytes[0]! << 8) | bytes[1]!) % wordlist.length]!;
    if (!exclude.includes(w)) out.add(w);
  }
  return [...out];
}

/** Encodes the phrase for the Recovery Kit QR code. */
export function phraseToQrPayload(words: string[]): string {
  return `hush-recovery:v1:${words.join('-')}`;
}

export function qrPayloadToPhrase(payload: string): string[] | null {
  const m = /^hush-recovery:v1:([a-z-]+)$/.exec(payload.trim());
  if (!m) return null;
  const words = m[1]!.split('-');
  return isValidPhrase(words) ? words : null;
}
