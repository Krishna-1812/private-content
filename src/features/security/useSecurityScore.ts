import { useMemo } from 'react';

import { useSessionCloud } from '@/features/cloud/sync';

import { healthScore, selectSecrets } from '@/features/passwords/model';
import { expiringSoon } from '@/features/vault/expiring';
import { useItems } from '@/features/vault/items';

import { securityChecks, securityScore, sortChecks } from './score';
import { useSession } from './session';

const noLabel = (k: string) => k;

/** Live Security Center checklist and score for the open vault. */
export function useSecurityScore() {
  const prefs = useSession((s) => s.prefs);
  const biometric = useSession((s) => s.biometric);
  const hasDecoy = useSession((s) => s.hasDecoy);
  const items = useItems((s) => s.items);
  const accountLinked = !!useSessionCloud();

  const passwordScore = useMemo(() => healthScore(selectSecrets(items)), [items]);
  const expiredCount = useMemo(
    () => expiringSoon(items, noLabel, new Date(), 0).filter((e) => e.state === 'expired').length,
    [items],
  );

  return useMemo(() => {
    const checks = sortChecks(
      securityChecks({
        accountLinked,
        biometricsEnabled: prefs.biometricsEnabled,
        biometricsUnavailable: !biometric.available,
        autoLockMs: prefs.autoLockMs,
        passwordScore,
        expiredCount,
        intruderSelfie: prefs.intruderSelfie,
        hasDecoy,
        wipeAfter: prefs.wipeAfter,
        lastBackupAt: prefs.lastBackupAt,
      }),
    );
    return { checks, score: securityScore(checks), done: checks.filter((c) => c.done).length };
  }, [prefs, biometric.available, hasDecoy, passwordScore, expiredCount, accountLinked]);
}
