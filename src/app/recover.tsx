import { router } from 'expo-router';
import { KeyRound } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View } from 'react-native';

import { FlowShell } from '@/components/security/FlowShell';
import { Button, FadeIn, PressableScale, Text } from '@/components/ui';
import {
  RECOVERY_WORD_COUNT,
  isRecoveryWord,
  isValidPhrase,
  normalizePhrase,
  qrPayloadToPhrase,
  suggestWords,
} from '@/features/security/crypto/recovery';
import { getVault, useSession } from '@/features/security/session';
import { colors, fonts, radii, shadows, spacing } from '@/theme';

export default function Recover() {
  const { t } = useTranslation();
  const setPendingRecovery = useSession((s) => s.setPendingRecovery);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const words = useMemo(() => qrPayloadToPhrase(text) ?? normalizePhrase(text), [text]);
  const typing = /[a-z]$/i.test(text) ? (words[words.length - 1] ?? '') : '';
  const suggestions = typing && !isRecoveryWord(typing) ? suggestWords(typing) : [];

  const accept = (w: string) => {
    const base = text.replace(/[a-z]+$/i, '');
    setText(`${base}${w} `);
  };

  const submit = async () => {
    setError(null);
    if (!isValidPhrase(words)) {
      setError(t('recover.invalid'));
      return;
    }
    setBusy(true);
    const { service } = await getVault();
    const session = await service.unlockWithRecovery(words);
    setBusy(false);
    if (!session) {
      setError(t('recover.wrong'));
      return;
    }
    setPendingRecovery(session);
    router.replace('/recover-pin');
  };

  return (
    <FlowShell scroll>
      <FadeIn index={0}>
        <Text variant="display">{t('recover.title')}</Text>
        <Text variant="body" tone="secondary" style={styles.lead}>
          {t('recover.body')}
        </Text>
      </FadeIn>

      <FadeIn index={1} style={styles.block}>
        <TextInput
          value={text}
          onChangeText={(v) => {
            setText(v);
            setError(null);
          }}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          importantForAutofill="no"
          placeholder="ocean · velvet · harbor · …"
          placeholderTextColor={colors.textFaint}
          style={styles.input}
          accessibilityLabel={t('recover.body')}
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

      <FadeIn index={2} style={styles.grid}>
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

      <FadeIn index={3} style={styles.block}>
        <Text variant="caption" tone="danger" align="center" style={styles.error}>
          {error ?? ' '}
        </Text>
        <Button
          label={t('recover.submit')}
          icon={KeyRound}
          onPress={submit}
          loading={busy}
          disabled={words.length !== RECOVERY_WORD_COUNT}
        />
      </FadeIn>
    </FlowShell>
  );
}

const styles = StyleSheet.create({
  lead: { marginTop: spacing.sm },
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
  error: { marginBottom: spacing.md, minHeight: 18 },
});
