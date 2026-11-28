import { selectCards } from '@/features/cards/model';
import { wireCardReminders } from '@/features/cards/reminderSync';
import { sweepPlaintextCaches } from '@/features/media/sources';
import { useImport } from '@/features/photos/importer';
import { wirePhotoCacheToSession } from '@/features/photos/photoCache';
import { useSession } from '@/features/security/session';

import { useItems, wireItemsToSession } from './items';

/** Connects decrypted data (items, photos, reminders) to the vault's lock state. */
export function bootstrapVaultData() {
  wireItemsToSession();
  wirePhotoCacheToSession();
  // Plaintext copies left by an interrupted import never survive a restart.
  sweepPlaintextCaches();
  useSession.subscribe((state, prev) => {
    if (state.lockEpoch !== prev.lockEpoch && useImport.getState().phase !== 'running') useImport.getState().reset();
  });
  wireCardReminders((listener) =>
    useItems.subscribe((state, prev) => {
      if (state.items === prev.items && state.status === prev.status) return;
      listener(state.status === 'ready' ? selectCards(state.items) : null);
    }),
  );
}
