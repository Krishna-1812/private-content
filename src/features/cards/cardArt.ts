import { b64 } from '@/features/security/crypto/bytes';

import { cardArtUrl } from './catalog';
import type { CardData } from './model';

/** The largest picture kept in the vault (the server's are ~30 KB). */
const MAX_BYTES = 250_000;

/**
 * Downloads a catalogue card's picture and returns it as a data: URI, to be
 * saved inside the (encrypted) card. Null when offline or it isn't there.
 */
export async function fetchCardArt(id: string): Promise<string | null> {
  const url = cardArtUrl(id);
  if (!url) return null;
  try {
    const res = await fetch(url);
    const type = res.headers.get('content-type') ?? '';
    if (!res.ok || !type.startsWith('image/')) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_BYTES) return null;
    return `data:${type.split(';')[0]};base64,${b64.encode(bytes)}`;
  } catch {
    return null;
  }
}

/** What to draw on a card's front: its saved picture, else the server's copy. */
export function cardArtFor(card: Pick<CardData, 'art' | 'variant'>): string | null {
  if (card.art?.startsWith('data:image/')) return card.art;
  return card.variant ? cardArtUrl(card.variant) : null;
}
