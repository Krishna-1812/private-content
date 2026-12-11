import { idbBackend } from '@/lib/webStorage';

/** The downloaded card rules (public data), kept in the browser's IndexedDB. */
const KEY = 'advisor.card-rules';
const kv = () => idbBackend<string>('kv');

export async function readCachedRules(): Promise<string | null> {
  try {
    return (await kv().get(KEY)) ?? null;
  } catch {
    return null;
  }
}

export async function writeCachedRules(text: string): Promise<void> {
  try {
    await kv().put(KEY, text);
  } catch {
    // Not fatal: the next visit downloads them again.
  }
}
