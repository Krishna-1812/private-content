import { router } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { AnimatedNumber, PressableScale, Text } from '@/components/ui';
import { useCloud } from '@/features/cloud/sync';
import { colors, fonts, radii, shadows, spacing } from '@/theme';

/** "Sealed · 184 things · on this phone", with a softly breathing light. */
export function SealedPill({ count }: { count: number }) {
  const { t } = useTranslation();
  const cloudOn = useCloud((s) => !!s.config);
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (!reduceMotion)
      pulse.set(withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), -1));
  }, [pulse, reduceMotion]);
  const ring = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 1.6 }],
  }));

  return (
    <PressableScale
      onPress={() => router.push('/security/center')}
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={t('home.sealedA11y', { count })}
      style={styles.pill}
    >
      <View style={styles.light}>
        <Animated.View style={[styles.ring, ring]} />
        <View style={styles.dot} />
      </View>
      <ShieldCheck size={14} color={colors.accentDeep} strokeWidth={2.4} />
      <Text variant="caption" style={styles.strong}>
        {t('home.sealed')}
      </Text>
      <Text variant="caption" tone="muted">
        ·
      </Text>
      <AnimatedNumber
        value={count}
        delay={200}
        variant="caption"
        tone="secondary"
        format={(n) => t('home.sealedThings', { count: n })}
      />
      <Text variant="caption" tone="muted">
        · {cloudOn ? t('home.sealedCloud') : t('home.sealedLocal')}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    height: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.xs,
    marginBottom: spacing.xl,
  },
  light: { width: 8, height: 8, alignItems: 'center', justifyContent: 'center', marginRight: 2 },
  ring: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: colors.positive },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.positive },
  strong: { fontFamily: fonts.semibold, color: colors.accentDeep },
});
