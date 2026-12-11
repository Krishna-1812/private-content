import { Check, Info, Sparkles } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { AnimatedNumber, GlassCard, PressableScale, Text } from '@/components/ui';
import type { CardAdvice, Spend } from '@/features/advisor/calc';
import { money, percent, reasonText, routeText } from '@/features/advisor/format';
import type { RulesFile } from '@/features/advisor/types';
import type { WalletCard } from '@/features/advisor/wallet';
import { colors, fonts, isDark, radii, shadows, spacing } from '@/theme';

import { CardArt } from './CardArt';

export interface Ranked {
  card: WalletCard;
  advice: CardAdvice;
}

function Pill({ label, icon = true }: { label: string; icon?: boolean }) {
  return (
    <View style={styles.pill}>
      {icon ? <Check size={13} color={colors.accentDeep} strokeWidth={2.8} /> : null}
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

function SmallButton({ label, icon, onPress }: { label: string; icon?: boolean; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.96} haptic="tap" accessibilityRole="button" style={styles.smallBtn}>
      {icon ? <Info size={15} color={colors.text} strokeWidth={2.2} /> : null}
      <Text variant="label" style={styles.smallBtnText} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** The winning card, big: its real picture, what you get back and how to pay. */
export function Spotlight({
  top,
  runnerUp,
  spend,
  file,
  width,
  onWorking,
  onBenefits,
}: {
  top: Ranked;
  runnerUp: Ranked | null;
  spend: Spend;
  file: RulesFile;
  width: number;
  onWorking: () => void;
  onBenefits: () => void;
}) {
  const { t } = useTranslation();
  const o = top.advice.best!;
  const rules = top.card.rules!;
  const cur = rules.cur;
  const artWidth = Math.min(260, width * 0.68);
  const tied = runnerUp?.advice.best && Math.abs(runnerUp.advice.best.total - o.total) < 0.005;

  if (o.total <= 0) {
    return (
      <GlassCard variant="strong" radius={30} padding={spacing.xl} style={styles.nothing}>
        <Sparkles size={26} color={colors.textMuted} strokeWidth={2} />
        <Text variant="headline" align="center" style={styles.display}>
          {t('advisor.nothingTitle')}
        </Text>
        <Text variant="callout" tone="secondary" align="center">
          {t('advisor.nothingBody')}
        </Text>
      </GlassCard>
    );
  }

  return (
    <Animated.View entering={FadeInDown.springify().damping(18)}>
      <GlassCard variant="strong" radius={30} padding={spacing.lg}>
        <View style={styles.topRow}>
          <Pill label={t('advisor.best')} />
          <Text variant="caption" tone="muted">
            {t('advisor.back', { pct: percent(o.pct) })}
          </Text>
        </View>
        <Animated.View entering={ZoomIn.delay(120).springify().damping(14)} style={styles.artWrap}>
          <View style={styles.artShadow}>
            <CardArt art={top.card.art} catalogId={top.card.catalogId} width={artWidth} radius={14} />
          </View>
        </Animated.View>
        <View style={styles.center}>
          <Text variant="callout" tone="muted" numberOfLines={1}>
            {top.card.model ?? top.card.title}
          </Text>
          <AnimatedNumber
            value={Math.round(o.total * 100)}
            delay={180}
            duration={800}
            format={(n) => money(n / 100, cur)}
            style={styles.amount}
            accessibilityLabel={money(o.total, cur)}
          />
          {o.totalBest > o.total + 0.005 ? (
            <Text variant="caption" tone="accent">
              {t('advisor.upTo', { value: money(o.totalBest, cur) })}
              {rules.unit.bestHow ? ` · ${rules.unit.bestHow}` : ''}
            </Text>
          ) : null}
          <Text variant="callout" tone="secondary" align="center" style={styles.how}>
            <Text variant="callout" style={styles.strong}>
              {routeText(o, spend, file)}
            </Text>
            {` · ${reasonText(o, rules)}`}
          </Text>
          {tied && runnerUp ? (
            <Text variant="caption" tone="muted">
              {t('advisor.tiedWith', { name: runnerUp.card.model ?? runnerUp.card.title })}
            </Text>
          ) : null}
        </View>
        <View style={styles.btnRow}>
          <SmallButton label={t('advisor.howWorked')} icon onPress={onWorking} />
          <SmallButton label={t('advisor.benefits')} onPress={onBenefits} />
        </View>
      </GlassCard>
    </Animated.View>
  );
}

/** One of the other cards: picture, how to pay, a bar against the winner, and its value. */
export function RankRow({
  item,
  max,
  spend,
  file,
  first,
  index,
  onPress,
}: {
  item: Ranked;
  max: number;
  spend: Spend;
  file: RulesFile;
  first: boolean;
  index: number;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const o = item.advice.best!;
  const rules = item.card.rules!;
  const share = max > 0 ? Math.max(0.03, Math.min(1, o.total / max)) : 0;
  return (
    <Animated.View entering={FadeInDown.delay(220 + index * 60).springify().damping(18)}>
      <PressableScale
        onPress={onPress}
        scaleTo={0.98}
        haptic="tap"
        accessibilityRole="button"
        accessibilityLabel={`${item.card.model ?? item.card.title}, ${money(o.total, rules.cur)}`}
        style={[styles.rank, !first && styles.rule]}
      >
        <CardArt art={item.card.art} catalogId={item.card.catalogId} width={50} />
        <View style={styles.flex}>
          <Text variant="label" style={styles.strong} numberOfLines={1}>
            {item.card.model ?? item.card.title}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {o.total > 0 ? routeText(o, spend, file) : (o.excluded ?? reasonText(o, rules))}
          </Text>
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${share * 100}%` }]} />
          </View>
        </View>
        <View style={styles.right}>
          <Text style={styles.rankValue}>{money(o.total, rules.cur)}</Text>
          {o.totalBest > o.total + 0.005 ? (
            <Text variant="caption" tone="muted">
              {t('advisor.upTo', { value: money(o.totalBest, rules.cur) })}
            </Text>
          ) : null}
        </View>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  display: { fontFamily: fonts.display },
  strong: { fontFamily: fonts.semibold, color: colors.text },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
  },
  pillText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.accentDeep },
  artWrap: { alignItems: 'center', marginTop: spacing.lg, transform: [{ rotate: '-3deg' }] },
  artShadow: {
    borderRadius: 14,
    boxShadow: isDark ? '0px 18px 34px rgba(0,0,0,0.55)' : '0px 18px 30px rgba(26,25,22,0.28)',
  },
  center: { alignItems: 'center', marginTop: spacing.lg, gap: 4 },
  amount: {
    fontFamily: fonts.displayHeavy,
    fontSize: 50,
    lineHeight: 56,
    letterSpacing: -1.6,
    color: colors.text,
  },
  how: { marginTop: 2, paddingHorizontal: spacing.sm },
  btnRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  smallBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.xs,
  },
  smallBtnText: { fontFamily: fonts.semibold },
  nothing: { alignItems: 'center', gap: spacing.sm },
  rank: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 12 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairlineStrong },
  bar: { height: 5, borderRadius: 3, backgroundColor: colors.hairline, marginTop: 7, overflow: 'hidden', width: '92%' },
  barFill: { height: '100%', borderRadius: 3, backgroundColor: colors.accent },
  right: { alignItems: 'flex-end', minWidth: 54 },
  rankValue: { fontFamily: fonts.displayHeavy, fontSize: 18, color: colors.text, letterSpacing: -0.3 },
});
