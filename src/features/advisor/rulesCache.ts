import { File, Paths } from 'expo-file-system';

/**
 * The downloaded card rules, kept in the app's documents folder. They are
 * public (the same file the server serves), so they live outside the vault.
 */
const file = () => new File(Paths.document, 'card-rules.json');

export async function readCachedRules(): Promise<string | null> {
  try {
    const f = file();
    return f.exists ? await f.text() : null;
  } catch {
    return null;
  }
}

export async function writeCachedRules(text: string): Promise<void> {
  try {
    const f = file();
    if (!f.exists) f.create();
    await f.write(text);
  } catch {
    // Not fatal: the next launch downloads them again.
  }
}
