import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { FlowShell } from '@/components/security/FlowShell';
import { Button, FadeIn, PressableScale, Text } from '@/components/ui';
import { randomWords } from '@/features/security/crypto/recovery';
import { randomInt } from '@/features/security/crypto/random';
import { ONBOARDING_STEPS, useOnboarding } from '@/features/security/onboarding';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radii, shadows, spacing } from '@/theme';

const ROUNDS = 3;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Three random positions, each with the right word + three decoys. */
function buildQuiz(words: string[]) {
  const positions = shuffle(words.map((_, i) => i))
    .slice(0, ROUNDS)
    .sort((a, b) => a - b);
  return positions.map((pos) => ({
    pos,
    answer: words[pos]!,
    options: shuffle([words[pos]!, ...randomWords(3, words)]),
  }));
}

export default function VerifyKit() {
  const { t } = useTranslation();
  const words = useOnboarding((s) => s.words);
  const quiz = useMemo(() => (words ? buildQuiz(words) : []), [words]);
  const [round, setRound] = useState(0);
  const [wrong, setWrong] = useState<string | null>(null);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }));

  if (!words) return null;
  const q = quiz[round]!;

  const pick = (w: string) => {
    if (w === q.answer) {
      setWrong(null);
      if (round + 1 >= ROUNDS) {
        // The next screen celebrates the sealed vault; a buzz is enough here.
        haptics.success();
        router.replace('/ready');
        return;
      }
      haptics.success();
      setRound(round + 1);
      return;
    }
    haptics.error();
    setWrong(w);
    shake.set(
      withSequence(
        withTiming(-10, { duration: 50 }),
        withTiming(10, { duration: 70 }),
        withTiming(-6, { duration: 60 }),
        withTiming(0, { duration: 60 }),
      ),
    );
  };

  return (
    <FlowShell step={5} total={ONBOARDING_STEPS}>
      <View style={styles.body}>
        <FadeIn index={0}>
          <Text variant="overline" tone="accent">
            {t('onboarding.verifyRound', { n: round + 1, total: ROUNDS })}
          </Text>
          <Text variant="display" style={styles.title}>
            {t('onboarding.verifyTitle')}
          </Text>
          <Text variant="body" tone="secondary">
            {t('onboarding.verifyBody', { n: q.pos + 1 })}
          </Text>
        </FadeIn>

        <Animated.View key={round} entering={FadeInDown.springify().damping(18)} style={[styles.numberWrap]}>
          <Text style={styles.number}>#{q.pos + 1}</Text>
        </Animated.View>

        <Animated.View
          key={`o${round}`}
          entering={FadeInDown.delay(80).springify().damping(18)}
          style={[styles.options, shakeStyle]}
        >
          {q.options.map((w) => (
            <PressableScale
              key={w}
              onPress={() => pick(w)}
              scaleTo={0.95}
              accessibilityLabel={w}
              style={[styles.option, wrong === w && styles.optionWrong]}
            >
              <Text variant="bodyStrong" style={wrong === w ? { color: colors.danger } : undefined}>
                {w}
              </Text>
            </PressableScale>
          ))}
        </Animated.View>

        <View style={styles.footer}>
          <Text variant="caption" tone="danger" align="center" style={styles.wrong}>
            {wrong ? t('onboarding.verifyWrong') : ' '}
          </Text>
          <Button label={t('onboarding.verifyShowKit')} variant="ghost" onPress={() => router.back()} />
        </View>
      </View>
    </FlowShell>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, justifyContent: 'space-between' },
  title: { marginTop: spacing.xs, marginBottom: spacing.sm },
  numberWrap: { alignItems: 'center' },
  number: {
    fontFamily: fonts.extrabold,
    fontSize: 72,
    lineHeight: 80,
    color: colors.accent,
    letterSpacing: -2,
  },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  option: {
    width: '47%',
    flexGrow: 1,
    height: 64,
    borderRadius: radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.sm,
  },
  optionWrong: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  footer: { alignItems: 'center', gap: spacing.xs },
  wrong: { minHeight: 18 },
});
