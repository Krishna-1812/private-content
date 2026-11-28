import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FlowShell } from '@/components/security/FlowShell';
import { PinEntry } from '@/components/security/PinEntry';
import { FREE_ATTEMPTS } from '@/features/security/lockout';
import { pinProblem } from '@/features/security/pinRules';
import { getVault, useSession } from '@/features/security/session';

type Stage = 'current' | 'new' | 'confirm';

export default function ChangePin() {
  const { t } = useTranslation();
  const session = useSession((s) => s.session);
  const replaceSession = useSession((s) => s.replaceSession);
  const [stage, setStage] = useState<Stage>('current');
  const [next, setNext] = useState<string | null>(null);

  const copy: Record<Stage, { title: string; body: string }> = {
    current: { title: t('security.currentPinTitle'), body: t('security.currentPinBody') },
    new: { title: t('security.newPinTitle'), body: t('security.newPinBody') },
    confirm: { title: t('onboarding.confirmPinTitle'), body: t('onboarding.confirmPinBody') },
  };

  return (
    <FlowShell step={stage === 'current' ? 1 : stage === 'new' ? 2 : 3} total={3}>
      <PinEntry
        key={stage}
        title={copy[stage].title}
        subtitle={copy[stage].body}
        onComplete={async (pin) => {
          const { service } = await getVault();
          if (stage === 'current') {
            if (!(await service.verifyPin(pin))) {
              const lockout = await service.getLockout();
              if (lockout.failures > FREE_ATTEMPTS) {
                // Too many wrong guesses while unlocked: lock the vault.
                setTimeout(() => useSession.getState().lock(), 600);
              }
              return { ok: false, message: t('lock.wrongPinLocked') };
            }
            setTimeout(() => setStage('new'), 200);
            return { ok: true };
          }
          if (stage === 'new') {
            const problem = pinProblem(pin);
            if (problem) return { ok: false, message: t(`onboarding.pinWeak_${problem}`) };
            setNext(pin);
            setTimeout(() => setStage('confirm'), 200);
            return { ok: true };
          }
          if (pin !== next || !session) {
            setTimeout(() => setStage('new'), 1200);
            return { ok: false, message: t('onboarding.pinMismatch') };
          }
          replaceSession(await service.changePin(session, pin));
          setTimeout(() => router.back(), 500);
          return { ok: true };
        }}
      />
    </FlowShell>
  );
}
