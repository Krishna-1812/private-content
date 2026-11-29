import { router } from 'expo-router';
import { Camera, FileText, NotebookPen, ScanLine, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { GradientIcon, PressableScale, Text } from '@/components/ui';
import type { CategoryId } from '@/features/vault/categories';
import { spacing, type GradientName } from '@/theme';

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

export function QuickActions() {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      {ACTIONS.map((a) => (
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
          scaleTo={0.9}
          accessibilityLabel={t(`home.${a.key}`)}
          style={styles.action}
        >
          <View style={styles.bubble}>
            <GradientIcon icon={a.icon} gradient={a.gradient} size={50} radius={18} />
          </View>
          <Text variant="caption" tone="secondary" align="center" numberOfLines={2} style={styles.label}>
            {t(`home.${a.key}`)}
          </Text>
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  action: { flex: 1, alignItems: 'center', gap: spacing.sm },
  bubble: {
    padding: 6,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,1)',
    boxShadow: '0px 8px 20px rgba(29,92,140,0.08)',
  },
  label: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 12, lineHeight: 15 },
});
