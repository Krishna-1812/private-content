import { create } from 'zustand';

import { track } from '@/features/analytics/track';
import { getVault, useSession } from '@/features/security/session';

import { createRepository, type VaultItem } from './repository';

/**
 * Decrypted vault items, held in memory only while the vault is unlocked.
 * Loaded on unlock, dropped on lock.
 */
interface ItemsState {
  status: 'idle' | 'loading' | 'ready';
  items: VaultItem[];
  load(): Promise<void>;
  put<T>(
    input: Omit<VaultItem<T>, 'id' | 'createdAt' | 'updatedAt'> & Partial<VaultItem<T>>,
  ): Promise<VaultItem<T>>;
  remove(id: string): Promise<void>;
  clear(): void;
}

async function repo() {
  const { db } = await getVault();
  // Read the session only after the await: keys are wiped on lock, and the
  // repository encrypts synchronously at the start of each call.
  const { session, status } = useSession.getState();
  if (!session || status !== 'unlocked') throw new Error('Vault is locked');
  return createRepository(db, session);
}

export const useItems = create<ItemsState>((set, get) => ({
  status: 'idle',
  items: [],

  async load() {
    const epoch = useSession.getState().lockEpoch;
    set({ status: 'loading' });
    const items = await (await repo()).list();
    // The vault may have locked while we were decrypting.
    if (useSession.getState().lockEpoch !== epoch || useSession.getState().status !== 'unlocked') return;
    set({ status: 'ready', items });
  },

  async put(input) {
    const isNew = !get().items.some((i) => i.id === input.id);
    const item = await (await repo()).put(input);
    track(isNew ? 'item_added' : 'item_edited', { type: item.type });
    const rest = get().items.filter((i) => i.id !== item.id);
    set({ items: [...rest, item as VaultItem] });
    return item;
  },

  async remove(id) {
    const type = get().items.find((i) => i.id === id)?.type ?? 'unknown';
    await (await repo()).remove(id);
    track('item_deleted', { type });
    set({ items: get().items.filter((i) => i.id !== id) });
  },

  clear() {
    set({ status: 'idle', items: [] });
  },
}));

let wired = false;

/** Keeps the item cache in step with the vault's lock state. Call once at startup. */
export function wireItemsToSession() {
  if (wired) return;
  wired = true;
  const sync = (status: string) => {
    if (status === 'unlocked') {
      if (useItems.getState().status === 'idle')
        void useItems
          .getState()
          .load()
          .catch(() => useItems.getState().clear());
    } else {
      useItems.getState().clear();
    }
  };
  sync(useSession.getState().status);
  useSession.subscribe((state, prev) => {
    if (state.status !== prev.status || state.lockEpoch !== prev.lockEpoch) sync(state.status);
  });
}

export const findItem = (items: VaultItem[], id: string | undefined) => items.find((i) => i.id === id);
