import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { estimateStrength } from '@/features/passwords/strength';
import { colors, spacing } from '@/theme';

export const STRENGTH_COLORS = ['#EF5F6C', '#F2843B', '#F2C23B', '#3DC7A0', '#12B088'];

/** Four segments that fill and change colour as the password gets stronger. */
export function StrengthMeter({
  password,
  detail = 'warning',
}: {
  password: string;
  detail?: 'warning' | 'none';
}) {
  const { t } = useTranslation();
  if (!password) return null;
  const s = estimateStrength(password);
  const color = STRENGTH_COLORS[s.score]!;
  return (
    <View style={styles.wrap}>
      <View style={styles.bars}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[
              styles.bar,
              { backgroundColor: i < Math.max(1, s.score) ? color : colors.hairlineStrong },
            ]}
          />
        ))}
      </View>
      <View style={styles.row}>
        <Text variant="caption" style={{ color, fontFamily: 'PlusJakartaSans_700Bold' }}>
          {t(`passwords.strength.${s.score}` as 'passwords.strength.0')}
        </Text>
        {detail === 'warning' && (
          <Text variant="caption" tone="muted">
            {s.warnings[0]
              ? t(`passwords.strength.${s.warnings[0]}` as 'passwords.strength.short')
              : t('passwords.strength.bits', { bits: s.bits })}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 5, borderRadius: 3 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
});
