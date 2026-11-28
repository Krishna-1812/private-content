import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { FlowShell } from '@/components/security/FlowShell';
import { PinEntry } from '@/components/security/PinEntry';
import { ONBOARDING_STEPS, useOnboarding } from '@/features/security/onboarding';
import { pinProblem } from '@/features/security/pinRules';
import { useBiometricLabel } from '@/features/security/useBiometricLabel';

export default function CreatePin() {
  const { t } = useTranslation();
  const setPin = useOnboarding((s) => s.setPin);
  const { label } = useBiometricLabel();

  return (
    <FlowShell step={1} total={ONBOARDING_STEPS}>
      <PinEntry
        title={t('onboarding.createPinTitle')}
        subtitle={t('onboarding.createPinBody', { biometric: label })}
        onComplete={(pin) => {
          const problem = pinProblem(pin);
          if (problem) return { ok: false, message: t(`onboarding.pinWeak_${problem}`) };
          setPin(pin);
          setTimeout(() => router.push('/confirm-pin'), 250);
          return { ok: true };
        }}
      />
    </FlowShell>
  );
}
