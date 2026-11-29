import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { FlowShell } from '@/components/security/FlowShell';
import { PinEntry } from '@/components/security/PinEntry';
import { onboardingStep, onboardingTotal, useOnboarding } from '@/features/security/onboarding';

export default function ConfirmPin() {
  const { t } = useTranslation();
  const pin = useOnboarding((s) => s.pin);

  return (
    <FlowShell step={onboardingStep(2)} total={onboardingTotal()}>
      <PinEntry
        title={t('onboarding.confirmPinTitle')}
        subtitle={t('onboarding.confirmPinBody')}
        onComplete={(entered) => {
          if (entered !== pin) {
            setTimeout(() => router.back(), 1400);
            return { ok: false, message: t('onboarding.pinMismatch') };
          }
          setTimeout(() => router.push('/biometrics'), 250);
          return { ok: true };
        }}
      />
    </FlowShell>
  );
}
