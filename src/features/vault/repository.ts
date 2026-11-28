import { openString, sealString } from '@/features/security/crypto/aead';
import { randomId } from '@/features/security/crypto/random';
import type { VaultDb } from '@/features/security/adapters/vaultDb';
import type { VaultSession } from '@/features/security/vaultService';

/**
 * A vault item. `type` and `data` are encrypted together, so the database
 * never reveals what kind of thing an item is.
 */
export interface VaultItem<T = Record<string, unknown>> {
  id: string;
  type: string;
  data: T;
  favorite?: boolean;
  createdAt: number;
  updatedAt: number;
}

const aad = (session: VaultSession, id: string) => `item:${id}|${session.vaultId}`;

export function createRepository(db: VaultDb, session: VaultSession, now: () => number = Date.now) {
  return {
    async put<T>(input: Omit<VaultItem<T>, 'id' | 'createdAt' | 'updatedAt'> & Partial<VaultItem<T>>) {
      const ts = now();
      const item: VaultItem<T> = {
        ...input,
        id: input.id ?? randomId(),
        createdAt: input.createdAt ?? ts,
        updatedAt: ts,
      } as VaultItem<T>;
      const blob = sealString(session.keys.records, JSON.stringify(item), aad(session, item.id));
      await db.putItem(session.vaultId, {
        id: item.id,
        blob,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      });
      return item;
    },

    async list(): Promise<VaultItem[]> {
      const rows = await db.listItems(session.vaultId);
      const out: VaultItem[] = [];
      for (const row of rows) {
        try {
          out.push(JSON.parse(openString(session.keys.records, row.blob, aad(session, row.id))) as VaultItem);
        } catch {
          // A row that fails authentication is skipped, never shown corrupted.
        }
      }
      return out;
    },

    remove: (id: string) => db.deleteItem(session.vaultId, id),
  };
}

export type VaultRepository = ReturnType<typeof createRepository>;
