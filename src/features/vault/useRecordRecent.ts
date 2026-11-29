import { useEffect } from 'react';

import { useRecents } from './recents';

/** Remembers that an item was opened (for "Recently opened" and search). */
export function useRecordRecent(id: string | undefined, exists: boolean) {
  useEffect(() => {
    if (id && exists) useRecents.getState().record(id);
  }, [id, exists]);
}
