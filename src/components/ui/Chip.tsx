import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, isDark, palette, radii, spacing } from '@/theme';

import { Text } from './Text';

type Tone = 'accent' | 'positive' | 'neutral' | 'warning' | 'glass';

const toneStyles: Record<Tone, { bg: string; fg: string; border?: string }> = {
  accent: { bg: palette.skySoft, fg: palette.skyDeep },
  positive: { bg: palette.mintSoft, fg: palette.mintDeep },
  neutral: { bg: colors.hairline, fg: palette.inkSoft },
  warning: { bg: isDark ? '#3A2D18' : '#FFF1DA', fg: isDark ? '#E2B064' : '#B9771A' },
  glass: { bg: colors.glassStrong, fg: palette.ink, border: colors.glassBorder },
};

export interface ChipProps {
  label: string;
  tone?: Tone;
  icon?: LucideIcon;
  dot?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Chip({ label, tone = 'accent', icon: Icon, dot, style }: ChipProps) {
  const t = toneStyles[tone];
  return (
    <View style={[styles.base, { backgroundColor: t.bg, borderColor: t.border ?? 'transparent' }, style]}>
      {dot && <View style={[styles.dot, { backgroundColor: t.fg }]} />}
      {Icon && <Icon size={13} color={t.fg} strokeWidth={2.4} />}
      <Text variant="caption" color={t.fg} style={styles.label}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  label: { fontFamily: 'Geist_600SemiBold', fontSize: 12 },
});
