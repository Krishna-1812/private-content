import { router } from 'expo-router';
import { BadgePercent, Camera, FileText, NotebookPen, ScanLine, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AiMark } from '@/components/ai/AiMark';
import { PressableScale, Text } from '@/components/ui';
import { cloudAvailable } from '@/features/cloud/api';
import type { CategoryId } from '@/features/vault/categories';
import { colors, fonts, radii, shadows, spacing, tints, type GradientName } from '@/theme';

interface Action {
  key: 'actionScanCard' | 'actionPrivateCamera' | 'actionScanDocument' | 'actionNewNote';
  icon: LucideIcon;
  gradient: GradientName;
  category: CategoryId;
}

const ACTIONS: Action[] = [
  { key: 'actionScanCard', icon: ScanLine, gradient: 'cards', category: 'cards' },
  { key: 'actionPrivateCamera', icon: Camera, gradient: 'photos', category: 'photos' },
  { key: 'actionScanDocument', icon: FileText, gradient: 'ids', category: 'ids' },
  { key: 'actionNewNote', icon: NotebookPen, gradient: 'notes', category: 'notes' },
];

/** Shortcuts as a row of glass pills, each with its section's colour. */
export function QuickActions() {
  const { t } = useTranslation();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {cloudAvailable() ? (
        <PressableScale
          onPress={() => router.push('/ask')}
          scaleTo={1.06}
          haptic="press"
          accessibilityRole="button"
          accessibilityLabel={t('home.actionAsk')}
          style={styles.pill}
        >
          <AiMark size={34} />
          <Text variant="label" numberOfLines={1} style={styles.label}>
            {t('home.actionAsk')}
          </Text>
        </PressableScale>
      ) : null}
      <PressableScale
        onPress={() => router.push('/advisor')}
        scaleTo={1.06}
        haptic="press"
        accessibilityRole="button"
        accessibilityLabel={t('home.actionAdvisor')}
        style={styles.pill}
      >
        <View style={[styles.dot, { backgroundColor: tints.cards }]}>
          <BadgePercent size={16} color={colors.onTint} strokeWidth={2.4} />
        </View>
        <Text variant="label" numberOfLines={1} style={styles.label}>
          {t('home.actionAdvisor')}
        </Text>
      </PressableScale>
      {ACTIONS.map((a) => {
        const Icon = a.icon;
        return (
          <PressableScale
            key={a.key}
            onPress={() =>
              a.key === 'actionScanCard'
                ? router.push('/cards/edit?scan=1')
                : a.key === 'actionPrivateCamera'
                  ? router.push('/photos/camera')
                  : a.key === 'actionScanDocument'
                    ? router.push('/docs/new?scan=1')
                    : a.key === 'actionNewNote'
                      ? router.push('/notes/edit')
                      : router.push({ pathname: '/category/[id]', params: { id: a.category } })
            }
            scaleTo={1.06}
            haptic="press"
            accessibilityRole="button"
            accessibilityLabel={t(`home.${a.key}`)}
            style={styles.pill}
          >
            <View style={[styles.dot, { backgroundColor: tints[a.gradient as keyof typeof tints] }]}>
              <Icon size={15} color={colors.onTint} strokeWidth={2.4} />
            </View>
            <Text variant="label" numberOfLines={1} style={styles.label}>
              {t(`home.${a.key}`)}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { marginHorizontal: -spacing.gutter },
  row: { paddingHorizontal: spacing.gutter, gap: spacing.sm, paddingVertical: spacing.xs },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 46,
    paddingLeft: 6,
    paddingRight: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.sm,
  },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.semibold },
});
