import { selectCards } from '@/features/cards/model';
import { wireCardReminders } from '@/features/cards/reminderSync';

import { useItems, wireItemsToSession } from './items';

/** Connects the decrypted item cache and card reminders to the vault's lock state. */
export function bootstrapVaultData() {
  wireItemsToSession();
  wireCardReminders((listener) =>
    useItems.subscribe((state, prev) => {
      if (state.items === prev.items && state.status === prev.status) return;
      listener(state.status === 'ready' ? selectCards(state.items) : null);
    }),
  );
}
