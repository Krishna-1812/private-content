import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, spacing, type GradientName } from '@/theme';

import { GradientIcon } from './GradientIcon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface ListRowProps {
  icon?: LucideIcon;
  gradient?: GradientName;
  title: string;
  subtitle?: string;
  value?: string;
  onPress?: () => void;
  /** Replaces the chevron (e.g. a Switch or checkmark). */
  right?: ReactNode;
  last?: boolean;
  tone?: 'default' | 'danger' | 'accent';
}

export function ListRow({
  icon,
  gradient = 'brand',
  title,
  subtitle,
  value,
  onPress,
  right,
  last,
  tone = 'default',
}: ListRowProps) {
  const body = (
    <>
      {icon && <GradientIcon icon={icon} gradient={gradient} size={36} glow={false} />}
      <View style={[styles.body, !icon && styles.bodyNoIcon, !last && styles.divider]}>
        <View style={styles.titles}>
          <Text
            variant="bodyStrong"
            numberOfLines={1}
            tone={tone === 'danger' ? 'danger' : tone === 'accent' ? 'accent' : 'default'}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text variant="caption" tone="muted" numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {value ? (
          <Text variant="callout" tone="muted" numberOfLines={1} style={styles.value}>
            {value}
          </Text>
        ) : null}
        {right ?? (onPress ? <ChevronRight size={18} color={colors.textFaint} strokeWidth={2.2} /> : null)}
      </View>
    </>
  );

  if (!onPress) {
    return (
      <View style={styles.row} accessible accessibilityLabel={value ? `${title}, ${value}` : title}>
        {body}
      </View>
    );
  }
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      haptic="select"
      accessibilityLabel={value ? `${title}, ${value}` : title}
      style={styles.row}
    >
      {body}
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
    minHeight: 60,
  },
  bodyNoIcon: { paddingLeft: 2 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairlineStrong },
  titles: { flex: 1, gap: 2 },
  value: { maxWidth: '50%' },
});
