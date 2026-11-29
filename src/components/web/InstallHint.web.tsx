import { Download, Share, SquarePlus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, GlassCard, Text } from '@/components/ui';
import { colors, spacing } from '@/theme';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Chrome fires this once, early; keep it until the hint asks for it.
let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}

const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);

const isIos = () =>
  typeof navigator !== 'undefined' &&
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1));

/**
 * "Put My Wallet on your home screen." On iPhone that's Safari's Share →
 * Add to Home Screen; on Android (Chrome) it's a real Install button. Hidden
 * once the app runs from the home screen.
 */
export function InstallHint() {
  const { t } = useTranslation();
  const [, rerender] = useState(0);
  useEffect(() => {
    const l = () => rerender((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);

  if (isStandalone()) return null;

  if (isIos()) {
    return (
      <GlassCard variant="strong" padding={spacing.lg} style={styles.card}>
        <Text variant="bodyStrong">{t('install.title')}</Text>
        <View style={styles.row}>
          <Text variant="caption" tone="secondary">
            {t('install.iosTap')}
          </Text>
          <Share size={16} color={colors.accentDeep} strokeWidth={2.2} />
          <Text variant="caption" tone="secondary">
            {t('install.iosThen')}
          </Text>
          <SquarePlus size={16} color={colors.accentDeep} strokeWidth={2.2} />
          <Text variant="caption" tone="secondary">
            {t('install.iosAdd')}
          </Text>
        </View>
      </GlassCard>
    );
  }

  if (!deferred) return null;
  return (
    <GlassCard variant="strong" padding={spacing.lg} style={styles.card}>
      <Text variant="bodyStrong">{t('install.title')}</Text>
      <Text variant="caption" tone="secondary" style={styles.body}>
        {t('install.androidBody')}
      </Text>
      <Button
        label={t('install.button')}
        icon={Download}
        variant="secondary"
        onPress={() => {
          const prompt = deferred;
          if (!prompt) return;
          void prompt.prompt().then(() => {
            deferred = null;
            rerender((n) => n + 1);
          });
        }}
      />
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: spacing.lg, gap: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5 },
  body: { marginBottom: spacing.sm },
});
