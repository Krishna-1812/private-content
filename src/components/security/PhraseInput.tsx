import { useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { FadeIn, PressableScale, Text } from '@/components/ui';
import {
  RECOVERY_WORD_COUNT,
  isRecoveryWord,
  normalizePhrase,
  qrPayloadToPhrase,
  suggestWords,
} from '@/features/security/crypto/recovery';
import { colors, fonts, radii, shadows, spacing } from '@/theme';

/** Text + parsed words for the 12-word Recovery Kit input. */
export function usePhrase() {
  const [text, setText] = useState('');
  const words = useMemo(() => qrPayloadToPhrase(text) ?? normalizePhrase(text), [text]);
  return { text, setText, words, complete: words.length === RECOVERY_WORD_COUNT };
}

/** The Recovery Kit entry: free typing (or a pasted QR payload), word suggestions and a 12-cell check grid. */
export function PhraseInput({
  text,
  words,
  onChangeText,
  accessibilityLabel,
  startIndex = 1,
}: {
  text: string;
  words: string[];
  onChangeText: (v: string) => void;
  accessibilityLabel: string;
  startIndex?: number;
}) {
  const typing = /[a-z]$/i.test(text) ? (words[words.length - 1] ?? '') : '';
  const suggestions = typing && !isRecoveryWord(typing) ? suggestWords(typing) : [];

  const accept = (w: string) => {
    const base = text.replace(/[a-z]+$/i, '');
    onChangeText(`${base}${w} `);
  };

  return (
    <>
      <FadeIn index={startIndex} style={styles.block}>
        <TextInput
          value={text}
          onChangeText={onChangeText}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          importantForAutofill="no"
          placeholder="ocean · velvet · harbor · …"
          placeholderTextColor={colors.textFaint}
          style={styles.input}
          accessibilityLabel={accessibilityLabel}
        />
        <View style={styles.suggestions}>
          {suggestions.map((s) => (
            <PressableScale
              key={s}
              onPress={() => accept(s)}
              style={styles.suggestion}
              accessibilityLabel={s}
            >
              <Text variant="label" tone="accent">
                {s}
              </Text>
            </PressableScale>
          ))}
        </View>
      </FadeIn>

      <FadeIn index={startIndex + 1} style={styles.grid}>
        {Array.from({ length: RECOVERY_WORD_COUNT }, (_, i) => {
          const w = words[i];
          const ok = w ? isRecoveryWord(w) : false;
          return (
            <View key={i} style={[styles.cell, w && !ok && styles.cellBad, w && ok && styles.cellOk]}>
              <Text style={styles.num}>{String(i + 1).padStart(2, '0')}</Text>
              <Text style={[styles.word, !w && { color: colors.textFaint }]} numberOfLines={1}>
                {w ?? '—'}
              </Text>
            </View>
          );
        })}
      </FadeIn>
    </>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: spacing.xl },
  input: {
    minHeight: 120,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.sm,
    fontFamily: fonts.semibold,
    fontSize: 17,
    lineHeight: 26,
    color: colors.text,
    textAlignVertical: 'top',
    outlineStyle: 'none',
  } as object,
  suggestions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, minHeight: 36 },
  suggestion: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  cell: {
    width: '31%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  cellOk: { borderColor: 'rgba(18,176,136,0.35)', backgroundColor: 'rgba(214,247,236,0.6)' },
  cellBad: { borderColor: 'rgba(239,95,108,0.5)', backgroundColor: 'rgba(253,230,232,0.7)' },
  num: { fontFamily: fonts.mono, fontSize: 11, color: colors.textMuted },
  word: { flex: 1, fontFamily: fonts.bold, fontSize: 14, color: colors.text },
});
