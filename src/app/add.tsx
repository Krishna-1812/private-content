import { router } from 'expo-router';
import { ChevronRight, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraBackground, FadeIn, GradientIcon, IconButton, PressableScale, Text } from '@/components/ui';
import { startPhotoImport } from '@/features/photos/startImport';
import { CATEGORY_LIST } from '@/features/vault/categories';
import { colors, radii, shadows, spacing } from '@/theme';

export default function AddSheet() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const open = (id: string) => {
    router.back();
    setTimeout(() => {
      if (id === 'cards') router.push('/cards/edit');
      else if (id === 'photos') void startPhotoImport();
      else if (id === 'ids') router.push('/docs/new');
      else if (id === 'passwords') router.push('/passwords/new');
      else if (id === 'bank') router.push('/bank/edit');
      else if (id === 'notes') router.push('/notes/edit');
      else if (id === 'medical') router.push('/medical');
      else router.push({ pathname: '/category/[id]', params: { id } });
    }, 50);
  };

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.flex}>
            <Text variant="title">{t('add.title')}</Text>
            <Text variant="callout" tone="secondary">
              {t('add.subtitle')}
            </Text>
          </View>
          <IconButton
            icon={X}
            accessibilityLabel={t('common.cancel')}
            size={40}
            onPress={() => router.back()}
          />
        </View>

        <View style={styles.list}>
          {CATEGORY_LIST.map((c, i) => (
            <FadeIn key={c.id} index={i}>
              <PressableScale
                onPress={() => open(c.id)}
                scaleTo={0.97}
                accessibilityLabel={t(`categories.${c.id}.title`)}
                style={styles.row}
              >
                <GradientIcon icon={c.icon} gradient={c.gradient} size={48} />
                <View style={styles.flex}>
                  <Text variant="bodyStrong">{t(`categories.${c.id}.title`)}</Text>
                  <Text variant="caption" tone="muted">
                    {t(`categories.${c.id}.subtitle`)}
                  </Text>
                </View>
                <ChevronRight size={20} color={colors.textFaint} strokeWidth={2.2} />
              </PressableScale>
            </FadeIn>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden', borderTopLeftRadius: 34, borderTopRightRadius: 34 },
  content: { padding: spacing.gutter, paddingTop: spacing.xxl },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.xl },
  flex: { flex: 1 },
  list: { gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.md + 2,
    borderRadius: radii.lg,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.sm,
  },
});
