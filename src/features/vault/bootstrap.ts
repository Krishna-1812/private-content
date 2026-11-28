import { selectCards } from '@/features/cards/model';
import { wireCardReminders } from '@/features/cards/reminderSync';
import { sweepPlaintextCaches } from '@/features/media/sources';
import { sweepTempFiles } from '@/features/media/tempFiles';
import { useImport } from '@/features/photos/importer';
import { purgeExpiredTrash } from '@/features/photos/library';
import { wirePhotoCacheToSession } from '@/features/photos/photoCache';
import { useSession } from '@/features/security/session';

import { useItems, wireItemsToSession } from './items';

/** Connects decrypted data (items, photos, reminders) to the vault's lock state. */
export function bootstrapVaultData() {
  wireItemsToSession();
  wirePhotoCacheToSession();
  // Plaintext copies left by an interrupted import never survive a restart.
  sweepPlaintextCaches({ includeCamera: true });
  sweepTempFiles();
  useSession.subscribe((state, prev) => {
    if (state.lockEpoch === prev.lockEpoch) return;
    // Locked: drop decrypted playback/export copies and the import preview.
    sweepTempFiles();
    if (useImport.getState().phase !== 'running') useImport.getState().reset();
  });
  // Items left in Trash for 30 days are erased the next time the vault opens.
  useItems.subscribe((state, prev) => {
    if (state.status === 'ready' && prev.status !== 'ready') void purgeExpiredTrash().catch(() => {});
  });
  wireCardReminders((listener) =>
    useItems.subscribe((state, prev) => {
      if (state.items === prev.items && state.status === prev.status) return;
      listener(state.status === 'ready' ? selectCards(state.items) : null);
    }),
  );
}
