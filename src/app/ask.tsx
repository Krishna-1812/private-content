import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  LockKeyhole,
  RotateCcw,
  SquarePen,
  Sparkles,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  FadeInUp,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AI_GOLD, AI_INK, AiMark } from '@/components/ai/AiMark';
import { EntryIcon } from '@/components/search/EntryIcon';
import { AuroraBackground, Button, GlassCard, IconButton, PressableScale, Text, toast } from '@/components/ui';
import { useSessionAi } from '@/features/ai/account';
import { parseAnswer, useAsk, type AskTurn } from '@/features/ai/ask';
import { secretLabel, secretValue, type ToolActivity } from '@/features/ai/vaultTools';
import { useItems } from '@/features/vault/items';
import { useRecents } from '@/features/vault/recents';
import { buildSearchEntries, type SearchEntry } from '@/features/vault/search';
import { useSearchIndex } from '@/features/vault/useSearchIndex';
import { haptics } from '@/lib/haptics';
import { copySecret } from '@/lib/secureClipboard';
import { colors, fonts, isDark, layout, radii, shadows, spacing } from '@/theme';

/** The mark, breathing gently while the AI works. */
function Breathing({ active, size }: { active: boolean; size: number }) {
  const s = useSharedValue(1);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!active || reduce) {
      cancelAnimation(s);
      s.set(withTiming(1));
      return;
    }
    s.set(
      withRepeat(
        withSequence(
          withTiming(1.12, { duration: 700, easing: Easing.inOut(Easing.quad) }),
          withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }),
        ),
        -1,
      ),
    );
  }, [active, reduce, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Animated.View style={style}>
      <AiMark size={size} />
    </Animated.View>
  );
}

function ItemChip({ entry }: { entry: SearchEntry }) {
  return (
    <PressableScale
      onPress={() => {
        useRecents.getState().record(entry.id);
        router.push(entry.href as never);
      }}
      scaleTo={0.97}
      accessibilityRole="button"
      accessibilityLabel={`${entry.title}, ${entry.subtitle}`}
      style={styles.itemChip}
    >
      <EntryIcon entry={entry} size={34} />
      <View style={styles.flex}>
        <Text variant="label" numberOfLines={1}>
          {entry.title}
        </Text>
        {entry.subtitle ? (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {entry.subtitle}
          </Text>
        ) : null}
      </View>
      <ChevronRight size={16} color={colors.textFaint} strokeWidth={2.2} />
    </PressableScale>
  );
}

/** A hidden value the answer points to: shown and copied here, never sent to AI. */
function SecretChip({ id, field }: { id: string; field: string }) {
  const { t } = useTranslation();
  const items = useItems((s) => s.items);
  const item = items.find((i) => i.id === id);
  const value = secretValue(item, field);
  const name = secretLabel(item, field, { items, label: (k) => t(k as never) as string });
  const [shown, setShown] = useState(false);
  if (!value) return null;
  return (
    <View style={styles.secret}>
      <LockKeyhole size={16} color={AI_GOLD} strokeWidth={2.2} />
      <View style={styles.flex}>
        <Text variant="caption" style={styles.secretLabel}>
          {name ?? field}
        </Text>
        <Text style={styles.secretValue} selectable={shown} numberOfLines={shown ? 6 : 1}>
          {shown ? value : '•'.repeat(Math.min(12, Math.max(6, value.length)))}
        </Text>
      </View>
      <IconButton
        icon={shown ? EyeOff : Eye}
        size={36}
        accessibilityLabel={shown ? t('ai.ask.hide') : t('ai.ask.show')}
        onPress={() => {
          haptics.select();
          setShown((v) => !v);
        }}
      />
      <IconButton
        icon={Copy}
        size={36}
        accessibilityLabel={t('ai.ask.copy')}
        onPress={() => {
          void copySecret(value).then(() => toast(t('ai.ask.copied')));
        }}
      />
    </View>
  );
}

function activityText(a: ToolActivity, t: (k: string, o?: Record<string, unknown>) => string) {
  switch (a.kind) {
    case 'search':
      return t('ai.ask.searching', { query: a.query });
    case 'list':
      return a.section === 'all'
        ? t('ai.ask.listingAll')
        : t('ai.ask.listing', { section: t(`categories.${a.section}.short`) });
    case 'open':
      return t('ai.ask.opening', { title: a.title });
    case 'expiring':
      return t('ai.ask.expiring');
  }
}

function Answer({ turn, byId, onRetry }: { turn: AskTurn; byId: Map<string, SearchEntry>; onRetry: () => void }) {
  const { t } = useTranslation();
  const tt = (k: string, o?: Record<string, unknown>) => String(t(k as never, o as never));
  if (turn.state === 'thinking') {
    const last = turn.activity.at(-1);
    return (
      <Animated.View entering={FadeInUp.duration(220)} style={styles.thinking}>
        <Breathing active size={26} />
        <Text variant="callout" tone="secondary" numberOfLines={1} style={styles.flex}>
          {last ? activityText(last, tt) : t('ai.ask.thinking')}
        </Text>
      </Animated.View>
    );
  }
  if (turn.state === 'error') {
    return (
      <Animated.View entering={FadeInUp.duration(220)} style={styles.answerWrap}>
        <GlassCard padding={spacing.lg} radius={22} style={styles.answer}>
          <Text variant="callout" tone="secondary">
            {turn.error}
          </Text>
          <Button label={t('ai.scan.again')} icon={RotateCcw} size="md" variant="secondary" onPress={onRetry} />
        </GlassCard>
      </Animated.View>
    );
  }
  const parts = parseAnswer(turn.answer ?? '');
  const seen = new Set<string>();
  return (
    <Animated.View entering={FadeInDown.springify().damping(18)} style={styles.answerWrap}>
      <GlassCard variant="strong" padding={spacing.lg} radius={22} style={styles.answer}>
        {parts.map((p, i) => {
          if (p.kind === 'text') {
            const text = p.text.trim();
            return text.trim() ? (
              <Text key={i} variant="body" style={styles.answerText}>
                {text}
              </Text>
            ) : null;
          }
          if (p.kind === 'item') {
            const entry = byId.get(p.id);
            if (!entry || seen.has(p.id)) return null;
            seen.add(p.id);
            return <ItemChip key={i} entry={entry} />;
          }
          return <SecretChip key={i} id={p.id} field={p.field} />;
        })}
      </GlassCard>
    </Animated.View>
  );
}

/** Ask My Wallet: questions answered from the vault, with secrets kept on the phone. */
export default function AskScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const ai = useSessionAi();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const turns = useAsk((s) => s.turns);
  const busy = useAsk((s) => s.busy);
  const entries = useSearchIndex();
  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const [text, setText] = useState('');
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const asked = useRef(false);

  const label = (k: string) => String(t(k as never));
  const send = (question: string) => {
    if (!question.trim() || busy) return;
    haptics.press();
    setText('');
    void useAsk.getState().ask(question, () => {
      const items = useItems.getState().items;
      return { items, entries: buildSearchEntries(items, label), label };
    });
  };

  // Opened from search with a question already typed.
  useEffect(() => {
    if (!q || asked.current || !ai) return;
    asked.current = true;
    send(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, ai]);

  useEffect(() => {
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(id);
  }, [turns]);

  const suggestions = [t('ai.ask.suggest1'), t('ai.ask.suggest2'), t('ai.ask.suggest3'), t('ai.ask.suggest4')];

  return (
    <View style={styles.root}>
      <AuroraBackground world="home" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
          <IconButton icon={ChevronLeft} accessibilityLabel={t('common.back')} onPress={() => router.back()} />
          <View style={styles.barTitle}>
            <AiMark size={24} />
            <Text variant="headline" numberOfLines={1}>
              {t('ai.ask.title')}
            </Text>
          </View>
          {turns.length ? (
            <IconButton
              icon={SquarePen}
              accessibilityLabel={t('ai.ask.newChat')}
              onPress={() => {
                if (busy) return;
                haptics.select();
                useAsk.getState().reset();
              }}
            />
          ) : (
            <View style={styles.barSpacer} />
          )}
        </View>

        {!ai ? (
          <View style={styles.offWrap}>
            <GlassCard variant="strong" padding={spacing.xl} style={styles.offCard}>
              <AiMark size={48} />
              <Text variant="headline" align="center">
                {t('ai.ask.offTitle')}
              </Text>
              <Text variant="callout" tone="secondary" align="center">
                {t('ai.ask.offBody')}
              </Text>
              <Button label={t('ai.setUp')} icon={Sparkles} fullWidth onPress={() => router.push('/ai')} />
            </GlassCard>
          </View>
        ) : (
          <>
            <ScrollView
              ref={scroll}
              contentContainerStyle={[styles.content, !turns.length && styles.contentEmpty]}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
            >
              {!turns.length ? (
                <View style={styles.empty}>
                  <Animated.View entering={FadeInDown.springify().damping(16)} style={styles.emptyHead}>
                    <Breathing active={false} size={64} />
                    <Text variant="title" align="center">
                      {t('ai.ask.emptyTitle')}
                    </Text>
                    <Text variant="callout" tone="secondary" align="center">
                      {t('ai.ask.emptyBody')}
                    </Text>
                  </Animated.View>
                  <View style={styles.suggestions}>
                    {suggestions.map((s, i) => (
                      <Animated.View key={s} entering={FadeInDown.delay(120 + i * 60).springify().damping(18)}>
                        <PressableScale
                          onPress={() => send(s)}
                          scaleTo={0.97}
                          accessibilityRole="button"
                          style={styles.suggestion}
                        >
                          <Sparkles size={15} color={colors.textMuted} strokeWidth={2.2} />
                          <Text variant="label" style={styles.flex}>
                            {s}
                          </Text>
                        </PressableScale>
                      </Animated.View>
                    ))}
                  </View>
                </View>
              ) : (
                turns.map((turn) => (
                  <View key={turn.id} style={styles.turn}>
                    <Animated.View entering={FadeInUp.duration(200)} style={styles.question}>
                      <Text variant="body" style={styles.questionText}>
                        {turn.question}
                      </Text>
                    </Animated.View>
                    <Answer turn={turn} byId={byId} onRetry={() => send(turn.question)} />
                  </View>
                ))
              )}
              {turns.length ? (
                <Text variant="caption" tone="muted" align="center" style={styles.footer}>
                  {t('ai.ask.footer')}
                </Text>
              ) : null}
            </ScrollView>

            <View style={[styles.composerWrap, { paddingBottom: insets.bottom + spacing.md }]}>
              <View style={styles.composer}>
                <TextInput
                  value={text}
                  onChangeText={setText}
                  placeholder={t('ai.ask.placeholder')}
                  placeholderTextColor={colors.textFaint}
                  multiline
                  maxLength={500}
                  style={[styles.input, styles.noOutline]}
                  accessibilityLabel={t('ai.ask.placeholder')}
                  onSubmitEditing={() => send(text)}
                  // In the browser, Enter sends and Shift+Enter starts a new line.
                  onKeyPress={(e) => {
                    const key = e.nativeEvent as { key?: string; shiftKey?: boolean };
                    if (Platform.OS === 'web' && key.key === 'Enter' && !key.shiftKey) {
                      e.preventDefault();
                      send(text);
                    }
                  }}
                  submitBehavior="submit"
                  returnKeyType="send"
                />
                <PressableScale
                  onPress={() => send(text)}
                  disabled={!text.trim() || busy}
                  scaleTo={0.9}
                  accessibilityRole="button"
                  accessibilityLabel={t('ai.ask.send')}
                  style={[styles.sendBtn, (!text.trim() || busy) && styles.sendOff]}
                >
                  <ArrowUp size={20} color={colors.onInk} strokeWidth={2.6} />
                </PressableScale>
              </View>
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.sm,
  },
  barTitle: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  barSpacer: { width: 44 },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.xl,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  contentEmpty: { flexGrow: 1, justifyContent: 'center' },
  empty: { gap: spacing.xxl },
  emptyHead: { alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  suggestions: { gap: spacing.sm },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderRadius: radii.lg,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  turn: { gap: spacing.md },
  question: {
    alignSelf: 'flex-end',
    maxWidth: '84%',
    backgroundColor: colors.ink,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: 22,
    borderBottomRightRadius: 8,
  },
  questionText: { color: colors.onInk },
  thinking: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  answerWrap: { alignSelf: 'stretch' },
  answer: { gap: spacing.md, borderBottomLeftRadius: 8 },
  answerText: { lineHeight: 23 },
  itemChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  secret: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    borderRadius: 16,
    backgroundColor: isDark ? '#2A2620' : AI_INK,
  },
  secretLabel: { color: 'rgba(246,243,238,0.62)' },
  secretValue: { color: '#F6F3EE', fontFamily: 'DMMono_500Medium', fontSize: 15, letterSpacing: 0.5 },
  footer: { marginTop: spacing.sm },
  offWrap: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.gutter },
  offCard: { alignItems: 'center', gap: spacing.md },
  composerWrap: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    minHeight: 54,
    paddingLeft: spacing.lg,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: 27,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.md,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  input: {
    flex: 1,
    maxHeight: 120,
    paddingVertical: 10,
    fontFamily: fonts.medium,
    fontSize: 16,
    color: colors.text,
  },
  noOutline: { outlineWidth: 0 },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendOff: { opacity: 0.35 },
});
