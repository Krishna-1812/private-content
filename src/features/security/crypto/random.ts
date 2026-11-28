import { getRandomBytes } from 'expo-crypto';

/** Cryptographically secure random bytes from the OS CSPRNG. */
export function randomBytes(length: number): Uint8Array {
  return getRandomBytes(length);
}

/** Random identifier, URL-safe, 128 bits. */
export function randomId(): string {
  return Array.from(randomBytes(16), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Uniform random integer in [0, max) without modulo bias. */
export function randomInt(max: number): number {
  if (max <= 0 || max > 2 ** 32) throw new Error('randomInt: max out of range');
  const limit = Math.floor(2 ** 32 / max) * max;
  for (;;) {
    const [a, b, c, d] = randomBytes(4);
    const n = ((a! << 24) | (b! << 16) | (c! << 8) | d!) >>> 0;
    if (n < limit) return n % max;
  }
}
