import { selectCards } from '@/features/cards/model';
import { syncReminders, wireReminders } from '@/features/cards/reminderSync';
import { planCardReminders } from '@/features/cards/reminders';
import { collectOrphanFiles } from '@/features/docs/library';
import { selectDocs } from '@/features/docs/model';
import { planDocReminders } from '@/features/docs/reminders';
import { wireAskToSession } from '@/features/ai/ask';
import { loadAi } from '@/features/ai/account';
import { sweepBackupFiles } from '@/features/backup/files';
import { startCloudSync } from '@/features/cloud/sync';
import { sweepPlaintextCaches } from '@/features/media/sources';
import { sweepTempFiles } from '@/features/media/tempFiles';
import { useImport } from '@/features/photos/importer';
import { purgeExpiredTrash } from '@/features/photos/library';
import { wirePhotoCacheToSession } from '@/features/photos/photoCache';
import { useSession } from '@/features/security/session';

import { useItems, wireItemsToSession } from './items';
import { wireRecentsToSession } from './recents';

/** Connects decrypted data (items, photos, reminders) to the vault's lock state. */
export function bootstrapVaultData() {
  wireItemsToSession();
  wirePhotoCacheToSession();
  wireRecentsToSession();
  // Plaintext copies left by an interrupted import never survive a restart.
  sweepPlaintextCaches({ includeCamera: true });
  sweepTempFiles();
  sweepBackupFiles();
  // The cloud copy (if a friend turned it on) follows every encrypted write.
  void startCloudSync().catch(() => {});
  // AI sign-ins (per vault), and Ask conversations that end on lock.
  void loadAi();
  wireAskToSession();
  useSession.subscribe((state, prev) => {
    if (state.lockEpoch === prev.lockEpoch) return;
    // Locked: drop decrypted playback/export copies and the import preview.
    sweepTempFiles();
    if (useImport.getState().phase !== 'running') useImport.getState().reset();
  });
  // Items left in Trash for 30 days are erased the next time the vault opens.
  useItems.subscribe((state, prev) => {
    if (state.status === 'ready' && prev.status !== 'ready') {
      void purgeExpiredTrash()
        .then(() => collectOrphanFiles())
        .catch(() => {});
    }
  });
  const plan = (items: ReturnType<typeof useItems.getState>['items']) => [
    ...planCardReminders(selectCards(items)),
    ...planDocReminders(selectDocs(items)),
  ];
  wireReminders((listener) =>
    useItems.subscribe((state, prev) => {
      if (state.items === prev.items && state.status === prev.status) return;
      if (state.status !== 'ready') return listener(null);
      const items = state.items;
      listener(() => plan(items));
    }),
  );
  // Switching discreet reminders rewrites what's already scheduled.
  useSession.subscribe((state, prev) => {
    if (state.prefs.discreetNotifications === prev.prefs.discreetNotifications) return;
    const items = useItems.getState();
    if (items.status === 'ready') void syncReminders(plan(items.items));
  });
}
