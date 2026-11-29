import { useItems } from '@/features/vault/items';

import type { SecretData, SecretItem } from './model';
import { pwnedCount } from './pwned';

/**
 * Checks each distinct password once against Have I Been Pwned (only a
 * 5-character hash prefix is sent) and saves the result on each item.
 */
export async function checkBreaches(
  secrets: SecretItem[],
  onProgress?: (done: number, total: number) => void,
  fetchImpl?: typeof fetch,
): Promise<{ checked: number; breached: number }> {
  const withPw = secrets.filter(
    (s) => (s.data.kind === 'login' || s.data.kind === 'wifi') && s.data.password,
  );
  const unique = [...new Set(withPw.map((s) => s.data.password))];
  const counts = new Map<string, number>();
  for (let i = 0; i < unique.length; i++) {
    counts.set(unique[i]!, await pwnedCount(unique[i]!, fetchImpl));
    onProgress?.(i + 1, unique.length);
  }
  const now = Date.now();
  let breached = 0;
  for (const s of withPw) {
    const count = counts.get(s.data.password) ?? 0;
    if (count > 0) breached++;
    await useItems
      .getState()
      .put<SecretData>({ ...s, data: { ...s.data, breach: { checkedAt: now, count } } });
  }
  return { checked: unique.length, breached };
}
