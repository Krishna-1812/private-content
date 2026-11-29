import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { GeneratorPanel } from '@/components/passwords/GeneratorPanel';
import { FadeIn, Screen, toast } from '@/components/ui';
import { useGeneratedPassword } from '@/features/passwords/handoff';
import { copySecret } from '@/lib/secureClipboard';

export default function GeneratorScreen() {
  const { t } = useTranslation();
  const { pick } = useLocalSearchParams<{ pick?: string }>();
  return (
    <Screen world="passwords" back title={t('passwords.gen.title')}>
      <FadeIn index={1}>
        <GeneratorPanel
          onCopy={(pw) => void copySecret(pw).then(() => toast(t('passwords.detail.copied')))}
          onUse={
            pick === '1'
              ? (pw) => {
                  useGeneratedPassword.getState().set(pw);
                  router.back();
                }
              : undefined
          }
        />
      </FadeIn>
    </Screen>
  );
}
