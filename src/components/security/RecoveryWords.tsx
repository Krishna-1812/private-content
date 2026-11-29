import { BlurView } from 'expo-blur';
import { Eye } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { PressableScale, Text } from '@/components/ui';
import { colors, fonts, isDark, radii, shadows, spacing } from '@/theme';

/** The 12 recovery words in a numbered two-column grid, hidden until tapped. */
export function RecoveryWords({
  words,
  initiallyRevealed = false,
}: {
  words: string[];
  initiallyRevealed?: boolean;
}) {
  const { t } = useTranslation();
  const [revealed, setRevealed] = useState(initiallyRevealed);
  const half = Math.ceil(words.length / 2);
  const columns = [words.slice(0, half), words.slice(half)];

  return (
    <View style={styles.card}>
      <View style={styles.grid}>
        {columns.map((col, ci) => (
          <View key={ci} style={styles.col}>
            {col.map((w, i) => {
              const n = ci * half + i + 1;
              return (
                <View key={n} style={styles.word}>
                  <Text style={styles.num}>{String(n).padStart(2, '0')}</Text>
                  <Text style={styles.text} selectable={false}>
                    {revealed ? w : '•••••'}
                  </Text>
                </View>
              );
            })}
          </View>
        ))}
      </View>
      {!revealed && (
        <Animated.View exiting={FadeOut.duration(250)} entering={FadeIn} style={StyleSheet.absoluteFill}>
          {Platform.OS !== 'android' && (
            <BlurView
              intensity={30}
              tint="light"
              style={[StyleSheet.absoluteFill, { borderRadius: radii.xl }]}
            />
          )}
          <PressableScale
            onPress={() => setRevealed(true)}
            accessibilityLabel={t('onboarding.kitReveal')}
            style={[StyleSheet.absoluteFill, styles.cover]}
          >
            <View style={styles.revealPill}>
              <Eye size={18} color={colors.accentDeep} strokeWidth={2.2} />
              <Text variant="label" tone="accent">
                {t('onboarding.kitReveal')}
              </Text>
            </View>
            <Text variant="caption" tone="muted">
              {t('onboarding.kitRevealHint')}
            </Text>
          </PressableScale>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.xl,
    padding: spacing.lg,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.md,
    overflow: 'hidden',
  },
  grid: { flexDirection: 'row', gap: spacing.md },
  col: { flex: 1, gap: spacing.sm },
  word: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: 'rgba(63,102,86,0.07)',
  },
  num: { fontFamily: fonts.mono, fontSize: 12, color: colors.textMuted, width: 20 },
  text: { fontFamily: fonts.bold, fontSize: 16, color: colors.text, letterSpacing: 0.2 },
  cover: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor:
      Platform.OS === 'android'
        ? isDark
          ? 'rgba(28,26,23,0.97)'
          : 'rgba(242,239,233,0.97)'
        : isDark
          ? 'rgba(0,0,0,0.25)'
          : 'rgba(255,255,255,0.35)',
  },
  revealPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    boxShadow: shadows.md,
  },
});
