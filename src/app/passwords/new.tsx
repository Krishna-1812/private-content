import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SecretBadge } from '@/components/passwords/SecretBadge';
import { AuroraBackground, FadeIn, IconButton, PressableScale, Text } from '@/components/ui';
import { SECRET_KINDS, emptySecret } from '@/features/passwords/model';
import { colors, radii, spacing } from '@/theme';

export default function NewSecretScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <AuroraBackground world="passwords" />
      <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
        <IconButton icon={X} accessibilityLabel={t('common.close')} onPress={() => router.back()} />
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}>
        <FadeIn index={0}>
          <Text variant="display">{t('passwords.add')}</Text>
        </FadeIn>
        {SECRET_KINDS.map((k, i) => (
          <FadeIn key={k} index={1 + i}>
            <PressableScale
              onPress={() => router.replace({ pathname: '/passwords/edit', params: { kind: k } })}
              scaleTo={0.97}
              accessibilityLabel={t(`passwords.kinds.${k}`)}
              style={styles.tile}
            >
              <SecretBadge data={{ ...emptySecret(k), title: k === 'login' ? 'Login' : '' }} size={48} />
              <View style={styles.flex}>
                <Text variant="bodyStrong">{t(`passwords.kinds.${k}`)}</Text>
                <Text variant="caption" tone="muted">
                  {t(`passwords.kindHints.${k}`)}
                </Text>
              </View>
            </PressableScale>
          </FadeIn>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1, gap: 2 },
  bar: { paddingHorizontal: spacing.gutter },
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.lg, gap: spacing.md },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
});
