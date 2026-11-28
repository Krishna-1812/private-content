import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { colors, spacing, type GradientName } from '@/theme';

import { GradientIcon } from './GradientIcon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface ListRowProps {
  icon: LucideIcon;
  gradient?: GradientName;
  title: string;
  value?: string;
  onPress?: () => void;
  last?: boolean;
}

export function ListRow({ icon, gradient = 'brand', title, value, onPress, last }: ListRowProps) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      haptic="select"
      accessibilityLabel={value ? `${title}, ${value}` : title}
      style={styles.row}
    >
      <GradientIcon icon={icon} gradient={gradient} size={36} glow={false} />
      <View style={[styles.body, !last && styles.divider]}>
        <Text variant="bodyStrong" style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {value ? (
          <Text variant="callout" tone="muted" numberOfLines={1} style={styles.value}>
            {value}
          </Text>
        ) : null}
        <ChevronRight size={18} color={colors.textFaint} strokeWidth={2.2} />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md + 2,
    paddingLeft: spacing.lg,
  },
  body: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    paddingRight: spacing.lg,
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairlineStrong },
  title: { flex: 1 },
  value: { maxWidth: '55%' },
});
