import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { GradientIcon, PressableScale, Text } from '@/components/ui';
import type { CategoryDefinition } from '@/features/vault/categories';
import { colors, radii, shadows, spacing } from '@/theme';

export function CategoryTile({
  category,
  count = 0,
  wide = false,
}: {
  category: CategoryDefinition;
  count?: number;
  /** Full-width horizontal layout (used for an odd last tile). */
  wide?: boolean;
}) {
  const { t } = useTranslation();
  const title = t(`categories.${category.id}.title`);
  const subtitle = t(`categories.${category.id}.subtitle`);
  const countLabel = t('common.items', { count });

  return (
    <PressableScale
      onPress={() =>
        category.id === 'cards'
          ? router.push('/cards')
          : category.id === 'photos'
            ? router.push('/photos')
            : category.id === 'ids'
              ? router.push('/docs')
              : router.push({ pathname: '/category/[id]', params: { id: category.id } })
      }
      scaleTo={0.95}
      accessibilityLabel={`${title}, ${countLabel}`}
      style={[styles.tile, wide && styles.wide]}
    >
      {wide ? (
        <>
          <GradientIcon icon={category.icon} gradient={category.gradient} size={46} />
          <View style={styles.wideText}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {title}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          <View style={styles.count}>
            <Text variant="caption" tone="secondary" style={styles.countText}>
              {count}
            </Text>
          </View>
        </>
      ) : (
        <>
          <View style={styles.top}>
            <GradientIcon icon={category.icon} gradient={category.gradient} size={46} />
            <View style={styles.count}>
              <Text variant="caption" tone="secondary" style={styles.countText}>
                {count}
              </Text>
            </View>
          </View>
          <View>
            <Text variant="bodyStrong" numberOfLines={1}>
              {title}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={2}>
              {subtitle}
            </Text>
          </View>
        </>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    minWidth: 0,
    minHeight: 142,
    padding: spacing.lg,
    borderRadius: radii.xl,
    backgroundColor: colors.glass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.md,
    justifyContent: 'space-between',
  },
  wide: { minHeight: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  wideText: { flex: 1 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  count: {
    minWidth: 28,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(14,42,63,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontFamily: 'PlusJakartaSans_700Bold' },
});
