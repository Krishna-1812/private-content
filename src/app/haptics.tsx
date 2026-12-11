import {
  CircleAlert,
  Copy,
  Hand,
  Lock,
  LockOpen,
  Trash2,
  Vibrate,
  VibrateOff,
  type LucideIcon,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ClearGlass } from '@/components/glass/ClearGlass';
import { FadeIn, GlassCard, GradientIcon, PressableScale, Screen, SegmentedControl, Text } from '@/components/ui';
import { haptics, setHapticLevel, type HapticLevel, type HapticName } from '@/lib/haptics';
import { useHapticLevel } from '@/lib/useHapticLevel';
import { radii, spacing, type GradientName } from '@/theme';

/** The moments people can feel here, each with its own pattern. */
const SAMPLES: { name: HapticName; icon: LucideIcon; tint: GradientName }[] = [
  { name: 'tap', icon: Hand, tint: 'cards' },
  { name: 'copy', icon: Copy, tint: 'passwords' },
  { name: 'unlock', icon: LockOpen, tint: 'ids' },
  { name: 'lock', icon: Lock, tint: 'bank' },
  { name: 'delete', icon: Trash2, tint: 'medical' },
  { name: 'error', icon: CircleAlert, tint: 'notes' },
];

export default function HapticsScreen() {
  const { t } = useTranslation();
  const level = useHapticLevel();
  const off = level === 'off';

  const choose = (next: HapticLevel) => {
    setHapticLevel(next);
    // Let people feel the new strength straight away.
    if (next !== 'off') haptics.preview('press', next);
  };

  return (
    <Screen back world="settings" title={t('haptics.title')} subtitle={t('haptics.subtitle')}>
      <FadeIn index={1}>
        <SegmentedControl<HapticLevel>
          accessibilityLabel={t('haptics.title')}
          value={level}
          onChange={choose}
          segments={[
            { value: 'off', label: t('haptics.off'), icon: VibrateOff },
            { value: 'soft', label: t('haptics.soft'), icon: Vibrate },
            { value: 'full', label: t('haptics.full'), icon: Vibrate },
          ]}
        />
        <Text variant="callout" tone="secondary" style={styles.hint}>
          {t(`haptics.${level}Hint`)}
        </Text>
      </FadeIn>

      <FadeIn index={2}>
        <Text variant="overline" tone="muted" style={styles.groupTitle}>
          {t('haptics.feel')}
        </Text>
        <View style={styles.grid}>
          {SAMPLES.map((s) => (
            <PressableScale
              key={s.name}
              haptic="none"
              disabled={off}
              accessibilityRole="button"
              accessibilityLabel={t(`haptics.sample_${s.name}`)}
              onPress={() => haptics.preview(s.name, level)}
              style={styles.cell}
            >
              <ClearGlass variant="regular" radius={radii.lg} style={styles.tile}>
                <GradientIcon icon={s.icon} gradient={s.tint} size={34} />
                <Text variant="label" numberOfLines={1}>
                  {t(`haptics.sample_${s.name}`)}
                </Text>
              </ClearGlass>
            </PressableScale>
          ))}
        </View>
      </FadeIn>

      <FadeIn index={3}>
        <GlassCard padding={spacing.lg} radius={radii.lg}>
          <Text variant="caption" tone="muted">
            {t('haptics.note')}
          </Text>
        </GlassCard>
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hint: { marginTop: spacing.md, marginBottom: spacing.xl, marginHorizontal: spacing.xs },
  groupTitle: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xl },
  cell: { width: '31.5%', flexGrow: 1 },
  tile: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg, paddingHorizontal: spacing.sm },
});
