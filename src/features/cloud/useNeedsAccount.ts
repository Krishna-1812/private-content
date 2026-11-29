import { useEffect, useState } from 'react';

import { getVault, useSession } from '@/features/security/session';

import { cloudAvailable } from './api';
import { useSessionCloud } from './sync';

/**
 * True when the open (real) vault isn't tied to a Google account yet: made
 * before sign-in with Google, or its first upload never started (offline at
 * sign-up). Home then asks to connect it.
 */
export function useNeedsAccount(): boolean {
  const session = useSession((s) => s.session);
  const cloud = useSessionCloud();
  const [needs, setNeeds] = useState(false);
  const eligible = !!session && !session.decoy && cloudAvailable();

  useEffect(() => {
    let live = true;
    if (!session || !eligible) return;
    void (async () => {
      const { service } = await getVault();
      const linked = !!cloud && (await service.recoversWithAccount(session));
      if (live) setNeeds(!linked);
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [session, cloud, eligible]);

  return eligible && needs;
}
