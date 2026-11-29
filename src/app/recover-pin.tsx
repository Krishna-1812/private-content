import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FlowShell } from '@/components/security/FlowShell';
import { PinEntry } from '@/components/security/PinEntry';
import { pinProblem } from '@/features/security/pinRules';
import { afterUnlock } from '@/features/security/activity';
import { getVault, useSession } from '@/features/security/session';

/** After recovering with the Recovery Kit: choose a new PIN for this phone. */
export default function RecoverPin() {
  const { t } = useTranslation();
  const pending = useSession((s) => s.pendingRecovery);
  const unlock = useSession((s) => s.unlock);
  const lock = useSession((s) => s.lock);
  const [first, setFirst] = useState<string | null>(null);

  if (!pending) return null;

  return (
    <FlowShell onBack={lock}>
      <PinEntry
        key={first ? 'confirm' : 'create'}
        title={first ? t('onboarding.confirmPinTitle') : t('recover.newPinTitle')}
        subtitle={first ? t('onboarding.confirmPinBody') : t('recover.newPinBody')}
        onComplete={async (pin) => {
          if (!first) {
            const problem = pinProblem(pin);
            if (problem) return { ok: false, message: t(`onboarding.pinWeak_${problem}`) };
            setTimeout(() => setFirst(pin), 200);
            return { ok: true };
          }
          if (pin !== first) {
            setTimeout(() => setFirst(null), 1200);
            return { ok: false, message: t('onboarding.pinMismatch') };
          }
          const { service } = await getVault();
          const session = await service.changePin(pending, pin);
          // Biometric key (if any) may predate the recovery; re-arm it with the same vault key.
          const prefs = await service.getPrefs();
          if (prefs.biometricsEnabled) await service.setBiometrics(session, true).catch(() => {});
          unlock(session);
          void afterUnlock(session, 'recovery');
          return { ok: true };
        }}
      />
    </FlowShell>
  );
}
