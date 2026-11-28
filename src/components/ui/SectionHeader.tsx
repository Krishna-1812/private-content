import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.row}>
      <Text variant="headline" accessibilityRole="header">
        {title}
      </Text>
      {actionLabel && (
        <PressableScale onPress={onAction} hitSlop={10} accessibilityLabel={actionLabel}>
          <Text variant="label" tone="accent">
            {actionLabel}
          </Text>
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    marginTop: spacing.xs,
  },
});
