import { sha1 } from '@noble/hashes/legacy.js';
import { bytesToHex } from '@noble/hashes/utils.js';

import { utf8 } from '@/features/security/crypto/bytes';

/**
 * Have I Been Pwned "range" lookup (k-anonymity): only the first 5
 * characters of the password's SHA-1 hash leave the phone. The service
 * answers with every leaked hash sharing that prefix (padded with decoys),
 * and the match is made here, on the phone.
 */
export const PWNED_API = 'https://api.pwnedpasswords.com/range/';

export function pwnedHashParts(password: string): { prefix: string; suffix: string } {
  const hash = bytesToHex(sha1(utf8.encode(password))).toUpperCase();
  return { prefix: hash.slice(0, 5), suffix: hash.slice(5) };
}

/** How many times the password appears in known breaches (0 = not found). */
export async function pwnedCount(password: string, fetchImpl: typeof fetch = fetch): Promise<number> {
  const { prefix, suffix } = pwnedHashParts(password);
  const res = await fetchImpl(PWNED_API + prefix, { headers: { 'Add-Padding': 'true' } });
  if (!res.ok) throw new Error(`Breach check failed (${res.status})`);
  for (const line of (await res.text()).split('\n')) {
    const [s, n] = line.trim().split(':');
    if (s === suffix) return Number(n) || 0; // padding lines have a count of 0
  }
  return 0;
}
