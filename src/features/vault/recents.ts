import { create } from 'zustand';

import { openString, sealString } from '@/features/security/crypto/aead';
import { getVault, useSession } from '@/features/security/session';

/**
 * Recently opened items, newest first. Stored encrypted (meta key) so the
 * list survives restarts; held in memory only while unlocked.
 */
const META_KEY = 'recents';
export const RECENTS_MAX = 12;

interface RecentsState {
  ids: string[];
  record(id: string): void;
  forget(id: string): void;
  load(): Promise<void>;
  clear(): void;
}

const aad = (vaultId: string) => `meta:${META_KEY}|${vaultId}`;

async function persist(ids: string[]) {
  const { session, status } = useSession.getState();
  if (!session || status !== 'unlocked') return;
  const { db } = await getVault();
  await db.setMeta(
    session.vaultId,
    META_KEY,
    sealString(session.keys.meta, JSON.stringify(ids), aad(session.vaultId)),
  );
}

export const pushRecent = (ids: string[], id: string) =>
  [id, ...ids.filter((x) => x !== id)].slice(0, RECENTS_MAX);

export const useRecents = create<RecentsState>((set, get) => ({
  ids: [],
  record(id) {
    const ids = pushRecent(get().ids, id);
    set({ ids });
    void persist(ids).catch(() => {});
  },
  forget(id) {
    const ids = get().ids.filter((x) => x !== id);
    set({ ids });
    void persist(ids).catch(() => {});
  },
  async load() {
    const { session } = useSession.getState();
    if (!session) return;
    const { db } = await getVault();
    const sealed = await db.getMeta(session.vaultId, META_KEY);
    if (!sealed) return set({ ids: [] });
    try {
      const ids = JSON.parse(openString(session.keys.meta, sealed, aad(session.vaultId))) as unknown;
      set({
        ids: Array.isArray(ids)
          ? ids.filter((x): x is string => typeof x === 'string').slice(0, RECENTS_MAX)
          : [],
      });
    } catch {
      set({ ids: [] });
    }
  },
  clear: () => set({ ids: [] }),
}));

let wired = false;
export function wireRecentsToSession() {
  if (wired) return;
  wired = true;
  useSession.subscribe((state, prev) => {
    if (state.status === prev.status && state.lockEpoch === prev.lockEpoch) return;
    if (state.status === 'unlocked')
      void useRecents
        .getState()
        .load()
        .catch(() => {});
    else useRecents.getState().clear();
  });
}
