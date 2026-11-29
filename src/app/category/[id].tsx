import { Redirect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Chip, EmptyState, FadeIn, Screen } from '@/components/ui';
import { CATEGORIES, CATEGORY_ROUTES, isCategoryId } from '@/features/vault/categories';
import { spacing } from '@/theme';

export default function CategoryScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();

  if (!isCategoryId(id)) return <Redirect href="/" />;
  const route = CATEGORY_ROUTES[id];
  if (route) return <Redirect href={route} />;
  const category = CATEGORIES[id];

  return (
    <Screen world="home" back title={t(`categories.${id}.title`)} subtitle={t(`categories.${id}.subtitle`)}>
      <FadeIn index={1}>
        <View style={styles.chipRow}>
          <Chip label={t('common.phase', { n: category.phase })} tone="accent" dot />
        </View>
        <EmptyState
          icon={category.icon}
          gradient={category.gradient}
          title={t(`categoryEmpty.${id}.title`)}
          body={t(`categoryEmpty.${id}.body`)}
          ctaLabel={t(`categoryEmpty.${id}.cta`)}
        />
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chipRow: { alignItems: 'center', marginTop: spacing.xl },
});
