import { getLocales } from 'expo-localization';
import { router } from 'expo-router';
import { ArrowUp, ChevronLeft, ChevronRight, CircleAlert, Pencil, Plus, Sparkles } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AiMark } from '@/components/ai/AiMark';
import { CardArt } from '@/components/advisor/CardArt';
import { BenefitsSheet, WorkingSheet } from '@/components/advisor/CardSheets';
import { RankRow, Spotlight, type Ranked } from '@/components/advisor/Results';
import { SpendEditor } from '@/components/advisor/SpendEditor';
import { categoryIcon } from '@/components/advisor/categoryIcons';
import { AuroraBackground, Button, GlassCard, IconButton, PressableScale, Text } from '@/components/ui';
import { useSessionAi } from '@/features/ai/account';
import { track } from '@/features/analytics/track';
import { advise, cash, type Spend } from '@/features/advisor/calc';
import { SYMBOL, dateText } from '@/features/advisor/format';
import { loadRules, useRules } from '@/features/advisor/rules';
import { QUICK_CATEGORIES, presets, readQuestion, spendLabels } from '@/features/advisor/spend';
import { homeCurrency, walletCards, type WalletCard } from '@/features/advisor/wallet';
import { CloudError, cloudAvailable } from '@/features/cloud/api';
import { useItems } from '@/features/vault/items';
import { haptics } from '@/lib/haptics';
import { colors, fonts, isDark, layout, palette, radii, shadows, spacing } from '@/theme';

type Phase =
  | { kind: 'ask' }
  | { kind: 'reading'; question: string }
  | { kind: 'result'; question: string | null; spend: Spend };

type Sheet = { kind: 'working' | 'benefits'; cardId: string } | null;

function locale(): string | undefined {
  try {
    return getLocales()[0]?.languageTag;
  } catch {
    return undefined;
  }
}

function Composer({
  value,
  onChange,
  onSend,
  placeholder,
  busy,
  floating,
}: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  placeholder: string;
  busy: boolean;
  floating?: boolean;
}) {
  const { t } = useTranslation();
  const off = !value.trim() || busy;
  return (
    <View style={[styles.composer, floating ? styles.composerFloating : styles.composerInline]}>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textFaint}
        multiline
        maxLength={500}
        style={[styles.input, !floating && styles.inputTall, styles.noOutline]}
        accessibilityLabel={placeholder}
        onSubmitEditing={onSend}
        onKeyPress={(e) => {
          const key = e.nativeEvent as { key?: string; shiftKey?: boolean };
          if (Platform.OS === 'web' && key.key === 'Enter' && !key.shiftKey) {
            e.preventDefault();
            onSend();
          }
        }}
        submitBehavior="submit"
        returnKeyType="send"
      />
      <PressableScale
        onPress={onSend}
        disabled={off}
        scaleTo={0.9}
        accessibilityRole="button"
        accessibilityLabel={t('advisor.send')}
        style={[styles.sendBtn, off && styles.sendOff]}
      >
        <ArrowUp size={20} color={colors.onInk} strokeWidth={2.6} />
      </PressableScale>
    </View>
  );
}

function Notice({ text }: { text: string }) {
  return (
    <Animated.View entering={FadeIn.duration(200)} style={styles.notice}>
      <CircleAlert size={17} color={isDark ? palette.warning : '#7A5320'} strokeWidth={2.2} />
      <Text variant="callout" style={[styles.flex, styles.noticeText]}>
        {text}
      </Text>
    </Animated.View>
  );
}

/** Cards the advisor can't use yet: "Which card is it?" and the ones not researched. */
function NeedsPick({ cards, prominent }: { cards: WalletCard[]; prominent: boolean }) {
  const { t } = useTranslation();
  if (!cards.length) return null;
  return (
    <GlassCard variant={prominent ? 'strong' : 'default'} padding={0} radius={22}>
      <View style={styles.pickCard}>
        {prominent ? (
          <View style={styles.pickHead}>
            <Text variant="headline" style={styles.display}>
              {t('advisor.pickTitle')}
            </Text>
            <Text variant="callout" tone="secondary">
              {t('advisor.pickBody')}
            </Text>
          </View>
        ) : null}
        {cards.map((c, i) => (
          <PressableScale
            key={c.item.id}
            disabled={c.status !== 'pick'}
            onPress={() => router.push({ pathname: '/cards/edit', params: { id: c.item.id, design: '1' } })}
            scaleTo={0.98}
            haptic="tap"
            accessibilityRole="button"
            accessibilityLabel={`${c.title}, ${c.status === 'pick' ? t('advisor.pickRow') : t('advisor.unknownRow')}`}
            style={[styles.pickRow, (i > 0 || prominent) && styles.rule]}
          >
            <CardArt art={c.art} catalogId={c.catalogId} width={44} />
            <View style={styles.flex}>
              <Text variant="label" style={styles.semibold} numberOfLines={1}>
                {c.model ?? c.title}
              </Text>
              <Text variant="caption" tone={c.status === 'pick' ? 'accent' : 'muted'}>
                {c.status === 'pick' ? t('advisor.pickRow') : t('advisor.unknownRow')}
              </Text>
            </View>
            {c.status === 'pick' ? (
              <ChevronRight size={16} color={colors.textFaint} strokeWidth={2.2} />
            ) : null}
          </PressableScale>
        ))}
      </View>
    </GlassCard>
  );
}

/** "Which card?": the best of your cards for a spend, worked out from each card's published rules. */
export default function AdvisorScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, layout.maxContentWidth) - spacing.gutter * 2;
  const ai = useSessionAi();
  const file = useRules((s) => s.file);
  const items = useItems((s) => s.items);
  const cards = useMemo(() => walletCards(items, file, t('cards.title')), [items, file, t]);
  const ready = useMemo(() => cards.filter((c) => c.status === 'ready'), [cards]);
  const waiting = useMemo(() => cards.filter((c) => c.status !== 'ready'), [cards]);
  const cur = homeCurrency(cards);
  const [phase, setPhase] = useState<Phase>({ kind: 'ask' });
  const [text, setText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ open: boolean; initial: Spend; key: number }>({
    open: false,
    initial: { amount: 0, cur, category: 'movies' },
    key: 0,
  });
  const [sheet, setSheet] = useState<Sheet>(null);
  const run = useRef(0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    void loadRules();
  }, []);

  const show = (spend: Spend, question: string | null) => {
    haptics.success();
    setNotice(null);
    setPhase({ kind: 'result', question, spend });
    track('advisor_result', { typed: !!question });
  };

  // A new answer starts at the top.
  useEffect(() => {
    if (phase.kind === 'result') scroll.current?.scrollTo({ y: 0, animated: false });
  }, [phase]);

  const ask = async (raw: string) => {
    const question = raw.trim();
    if (!question || phase.kind === 'reading') return;
    haptics.press();
    const id = ++run.current;
    setText('');
    setNotice(null);
    setPhase({ kind: 'reading', question });
    try {
      const { spend } = await readQuestion(question, cur, file, locale());
      if (id !== run.current) return;
      if (spend) show(spend, question);
      else {
        setPhase({ kind: 'ask' });
        setText(question);
        setNotice(t('advisor.notUnderstood'));
      }
    } catch (e) {
      if (id !== run.current) return;
      setPhase({ kind: 'ask' });
      setText(question);
      setNotice(
        e instanceof CloudError && (e.status === 503 || e.status === 404)
          ? t('advisor.unavailable')
          : (e as Error).message,
      );
    }
  };

  const openEditor = (initial: Spend) => {
    haptics.tap();
    setEditor((e) => ({ open: true, initial, key: e.key + 1 }));
  };

  const spend = phase.kind === 'result' ? phase.spend : null;
  const ranked = useMemo(() => {
    if (!spend) return { comparable: [] as Ranked[], other: [] as Ranked[] };
    const byId = new Map(ready.map((c) => [c.catalogId!, c]));
    const all = advise(
      spend,
      ready.map((c) => c.rules!),
      file,
    ).map((advice) => ({ advice, card: byId.get(advice.cardId)! }));
    return {
      comparable: all.filter((r) => r.advice.comparable && r.advice.best),
      other: all.filter((r) => !r.advice.comparable),
    };
  }, [spend, ready, file]);

  const sheetCard = sheet ? (ready.find((c) => c.catalogId === sheet.cardId) ?? null) : null;
  const sheetAdvice = sheet
    ? (ranked.comparable.find((r) => r.card.catalogId === sheet.cardId)?.advice ?? null)
    : null;
  const openSheet = (kind: 'working' | 'benefits', cardId: string) => {
    haptics.tap();
    setSheet({ kind, cardId });
  };

  const presetList = presets(cur);
  const resultView = () => {
    if (!spend) return null;
    const labels = spendLabels(spend, file);
    const [top, ...rest] = ranked.comparable;
    const max = top?.advice.best?.total ?? 0;
    const chips = [
      `${SYMBOL[spend.cur]}${cash(spend.amount, spend.cur)}`,
      labels.merchant ? `${labels.category} · ${labels.merchant}` : labels.category,
      spend.channel === 'online'
        ? t('advisor.editor.online')
        : spend.channel === 'offline'
          ? t('advisor.editor.offline')
          : null,
      spend.intl ? t('advisor.editor.abroad') : null,
      spend.upi ? 'UPI' : null,
    ].filter(Boolean) as string[];
    const CatIcon = categoryIcon(spend.category);
    return (
      <>
        {phase.kind === 'result' && phase.question ? (
          <Animated.View entering={FadeInUp.duration(200)} style={styles.question}>
            <Text variant="body" style={styles.questionText}>
              {phase.question}
            </Text>
          </Animated.View>
        ) : null}
        <View style={styles.chipRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.flex}
            contentContainerStyle={styles.chipScroll}
          >
            {chips.map((c, i) => (
              <PressableScale
                key={c}
                onPress={() => openEditor(spend)}
                scaleTo={0.95}
                accessibilityRole="button"
                accessibilityLabel={`${c}, ${t('advisor.edit')}`}
                style={styles.chip}
              >
                {i === 1 ? <CatIcon size={14} color={colors.textSecondary} strokeWidth={2.2} /> : null}
                <Text variant="label" numberOfLines={1}>
                  {c}
                </Text>
              </PressableScale>
            ))}
          </ScrollView>
          <PressableScale
            onPress={() => openEditor(spend)}
            scaleTo={0.92}
            accessibilityRole="button"
            accessibilityLabel={t('advisor.edit')}
            style={[styles.chip, styles.chipIcon]}
          >
            <Pencil size={14} color={colors.textSecondary} strokeWidth={2.2} />
          </PressableScale>
        </View>

        {top ? (
          <Spotlight
            top={top}
            runnerUp={rest[0] ?? null}
            spend={spend}
            file={file}
            width={contentWidth}
            onWorking={() => openSheet('working', top.advice.cardId)}
            onBenefits={() => openSheet('benefits', top.advice.cardId)}
          />
        ) : (
          <Notice text={t('advisor.noneBill', { asked: spend.cur })} />
        )}

        {rest.length ? (
          <View style={styles.block}>
            <Text variant="overline" tone="muted">
              {t('advisor.others')}
            </Text>
            <GlassCard variant="strong" padding={0} radius={22}>
              <View style={styles.list}>
                {rest.map((r, i) => (
                  <RankRow
                    key={r.advice.cardId}
                    item={r}
                    max={max}
                    spend={spend}
                    file={file}
                    first={i === 0}
                    index={i}
                    onPress={() => openSheet('working', r.advice.cardId)}
                  />
                ))}
              </View>
            </GlassCard>
          </View>
        ) : null}

        {ranked.other.length ? (
          <Text variant="caption" tone="muted">
            {ranked.other
              .map(
                (r) =>
                  `${r.card.model ?? r.card.title}: ${t('advisor.otherCurrency', { cur: r.card.rules!.cur })}`,
              )
              .join('\n')}
          </Text>
        ) : null}
        <NeedsPick cards={waiting} prominent={false} />
        <Text variant="caption" tone="muted" align="center" style={styles.footer}>
          {t('advisor.rankedBy')}
          {'\n'}
          {t('advisor.checked', { date: dateText(file.version) })}
        </Text>
      </>
    );
  };

  const askView = () => (
    <>
      <Animated.View entering={FadeInDown.springify().damping(16)} style={styles.hero}>
        <Text variant="display">{t('advisor.askTitle')}</Text>
        <Text variant="callout" tone="secondary">
          {t('advisor.askBody', { count: ready.length })}
        </Text>
      </Animated.View>

      {notice ? <Notice text={notice} /> : null}

      {ai ? (
        <Animated.View entering={FadeInDown.delay(60).springify().damping(18)}>
          <Composer
            value={text}
            onChange={setText}
            onSend={() => void ask(text)}
            placeholder={cur === 'INR' ? t('advisor.placeholder') : t('advisor.placeholderUSD')}
            busy={false}
          />
        </Animated.View>
      ) : cloudAvailable() ? (
        <PressableScale onPress={() => router.push('/ai')} scaleTo={0.98} haptic="tap" style={styles.aiOff}>
          <AiMark size={34} />
          <View style={styles.flex}>
            <Text variant="label" style={styles.semibold}>
              {t('advisor.aiOffTitle')}
            </Text>
            <Text variant="caption" tone="secondary">
              {t('advisor.aiOffBody')}
            </Text>
          </View>
          <ChevronRight size={16} color={colors.textFaint} strokeWidth={2.2} />
        </PressableScale>
      ) : null}

      <View style={styles.block}>
        <Text variant="overline" tone="muted">
          {t('advisor.try')}
        </Text>
        <View style={styles.chips}>
          {presetList.map((p, i) => {
            const Icon = categoryIcon(p.icon);
            return (
              <Animated.View
                key={p.label}
                entering={FadeInDown.delay(100 + i * 40)
                  .springify()
                  .damping(18)}
              >
                <PressableScale
                  onPress={() => show(p.spend, null)}
                  scaleTo={0.95}
                  haptic="tap"
                  accessibilityRole="button"
                  accessibilityLabel={p.label}
                  style={styles.chip}
                >
                  <Icon size={15} color={colors.textSecondary} strokeWidth={2.2} />
                  <Text variant="label">{p.label}</Text>
                </PressableScale>
              </Animated.View>
            );
          })}
        </View>
      </View>

      <View style={styles.block}>
        <Text variant="overline" tone="muted">
          {t('advisor.pickYourself')}
        </Text>
        <View style={styles.grid}>
          {[...QUICK_CATEGORIES, 'more' as const].map((id, i) => {
            const Icon = id === 'more' ? Sparkles : categoryIcon(id);
            const tile = (contentWidth - 9 * 3) / 4;
            return (
              <Animated.View
                key={id}
                entering={FadeInDown.delay(160 + i * 30)
                  .springify()
                  .damping(18)}
              >
                <PressableScale
                  onPress={() => openEditor({ amount: 0, cur, category: id === 'more' ? 'general' : id })}
                  scaleTo={0.94}
                  accessibilityRole="button"
                  accessibilityLabel={id === 'more' ? t('advisor.more') : t(`advisor.quick.${id}`)}
                  style={[styles.tile, { width: tile }]}
                >
                  <Icon size={20} color={colors.text} strokeWidth={2} />
                  <Text variant="caption" style={styles.semibold} numberOfLines={1}>
                    {id === 'more' ? t('advisor.more') : t(`advisor.quick.${id}`)}
                  </Text>
                </PressableScale>
              </Animated.View>
            );
          })}
        </View>
      </View>

      {ready.length ? (
        <View style={styles.strip}>
          <View style={styles.fan}>
            {ready.slice(0, 6).map((c, i) => (
              <CardArt
                key={c.item.id}
                art={c.art}
                catalogId={c.catalogId}
                width={50}
                style={[styles.fanCard, { marginLeft: i ? -16 : 0, zIndex: 10 - i }]}
              />
            ))}
          </View>
          <Text variant="caption" tone="secondary" style={styles.flex}>
            {t('advisor.comparing', { count: ready.length })}
          </Text>
        </View>
      ) : null}
      <NeedsPick cards={waiting} prominent={false} />
    </>
  );

  const empty = cards.length === 0;
  const onlyWaiting = !empty && ready.length === 0;

  return (
    <View style={styles.root}>
      <AuroraBackground world="cards" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
          <IconButton
            icon={ChevronLeft}
            accessibilityLabel={t('common.back')}
            onPress={() => router.back()}
          />
          <Text variant="headline" align="center" numberOfLines={1} style={[styles.flex, styles.display]}>
            {t('advisor.title')}
          </Text>
          {phase.kind === 'result' ? (
            <IconButton
              icon={Plus}
              accessibilityLabel={t('advisor.newQuestion')}
              onPress={() => {
                haptics.select();
                run.current++;
                setPhase({ kind: 'ask' });
              }}
            />
          ) : (
            <View style={styles.barSpacer} />
          )}
        </View>

        <ScrollView
          ref={scroll}
          contentContainerStyle={[styles.content, (empty || onlyWaiting) && styles.contentCenter]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {empty ? (
            <GlassCard variant="strong" padding={spacing.xl} radius={28} style={styles.emptyCard}>
              <Text variant="title" align="center">
                {t('advisor.noCardsTitle')}
              </Text>
              <Text variant="callout" tone="secondary" align="center">
                {t('advisor.noCardsBody')}
              </Text>
              <Button label={t('advisor.addCard')} icon={Plus} onPress={() => router.push('/cards/edit')} />
            </GlassCard>
          ) : onlyWaiting ? (
            <NeedsPick cards={waiting} prominent />
          ) : phase.kind === 'reading' ? (
            <>
              <View style={styles.question}>
                <Text variant="body" style={styles.questionText}>
                  {phase.question}
                </Text>
              </View>
              <Animated.View entering={FadeInUp.duration(220)} style={styles.thinking}>
                <AiMark size={26} />
                <Text variant="callout" tone="secondary">
                  {t('advisor.reading')}
                </Text>
              </Animated.View>
            </>
          ) : phase.kind === 'result' ? (
            resultView()
          ) : (
            askView()
          )}
        </ScrollView>

        {phase.kind === 'result' && ai ? (
          <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.md }]}>
            <Composer
              value={text}
              onChange={setText}
              onSend={() => void ask(text)}
              placeholder={t('advisor.another')}
              busy={false}
              floating
            />
          </View>
        ) : null}
      </KeyboardAvoidingView>

      <SpendEditor
        key={editor.key}
        visible={editor.open}
        initial={editor.initial}
        file={file}
        onClose={() => setEditor((e) => ({ ...e, open: false }))}
        onDone={(s) => {
          setEditor((e) => ({ ...e, open: false }));
          show(s, null);
        }}
      />
      <WorkingSheet
        visible={sheet?.kind === 'working'}
        onClose={() => setSheet(null)}
        card={sheetCard}
        advice={sheetAdvice}
        spend={spend ?? editor.initial}
        file={file}
        onBenefits={() => sheet && setSheet({ kind: 'benefits', cardId: sheet.cardId })}
      />
      <BenefitsSheet
        visible={sheet?.kind === 'benefits'}
        onClose={() => setSheet(null)}
        card={sheetCard}
        file={file}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  display: { fontFamily: fonts.display },
  semibold: { fontFamily: fonts.semibold },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.sm,
  },
  barSpacer: { width: 44 },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl * 2,
    gap: spacing.lg,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  contentCenter: { flexGrow: 1, justifyContent: 'center' },
  hero: { gap: spacing.sm, marginTop: spacing.sm },
  block: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chipScroll: { gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 13,
    borderRadius: radii.pill,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  chipIcon: { width: 36, paddingHorizontal: 0, justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  tile: {
    height: 74,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.xs,
  },
  strip: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fan: { flexDirection: 'row' },
  fanCard: { borderWidth: 1.5, borderColor: colors.background },
  aiOff: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 22,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  notice: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 18,
    backgroundColor: isDark ? '#3A2D18' : '#F3E8D8',
  },
  noticeText: { color: isDark ? palette.warning : '#7A5320' },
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
  thinking: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  list: { paddingHorizontal: spacing.lg, paddingVertical: 2 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairlineStrong },
  pickCard: { paddingHorizontal: spacing.lg },
  pickHead: { gap: 4, paddingVertical: spacing.lg },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12 },
  emptyCard: { alignItems: 'center', gap: spacing.md },
  footer: { marginTop: spacing.sm, lineHeight: 18 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: 6,
    paddingVertical: 6,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.md,
  },
  composerInline: { borderRadius: 24, minHeight: 112, paddingTop: spacing.sm },
  composerFloating: {
    borderRadius: 27,
    minHeight: 54,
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
  inputTall: { minHeight: 92, textAlignVertical: 'top', fontSize: 17 },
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
  bottom: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm },
});
