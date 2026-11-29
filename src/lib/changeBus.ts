/**
 * Announces every write to the vault's storage, so the cloud copy can follow
 * along. Only encrypted bytes are written, so listeners only ever learn
 * *which* record or file changed, never what's in it.
 */
export type VaultChange =
  | { kind: 'item'; vaultId: string; id: string }
  | { kind: 'meta'; vaultId: string; key: string }
  | { kind: 'media'; vaultId: string; name: string }
  | { kind: 'header'; vaultId: string };

type Listener = (change: VaultChange) => void;
const listeners = new Set<Listener>();

export function onVaultChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function emitVaultChange(change: VaultChange) {
  for (const l of listeners) {
    try {
      l(change);
    } catch {
      // a listener must never break a write
    }
  }
}
