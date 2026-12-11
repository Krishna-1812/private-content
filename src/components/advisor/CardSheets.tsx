import * as WebBrowser from 'expo-web-browser';
import { Clock3, ExternalLink, ShieldCheck } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, PressableScale, Text } from '@/components/ui';
import { cash, count, type CardAdvice, type Outcome, type Spend } from '@/features/advisor/calc';
import {
  SYMBOL,
  dateText,
  money,
  moneyExact,
  rateText,
  reasonText,
  routeText,
  siteOf,
} from '@/features/advisor/format';
import type { CardRules, RulesFile } from '@/features/advisor/types';
import type { WalletCard } from '@/features/advisor/wallet';
import { colors, fonts, isDark, palette, spacing } from '@/theme';

import { AdvisorSheet } from './AdvisorSheet';
import { CardArt } from './CardArt';

function Head({ card, sub }: { card: WalletCard; sub: string }) {
  return (
    <View style={styles.head}>
      <CardArt art={card.art} catalogId={card.catalogId} width={68} />
      <View style={styles.flex}>
        <Text variant="headline" style={styles.display} numberOfLines={2}>
          {card.model ?? card.title}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={2}>
          {sub}
        </Text>
      </View>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="overline" tone="muted">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Splits "Base rate 4 per ₹200 → 16 points" into what happened and what it gave. */
function splitStep(step: string): [string, string | null] {
  for (const sep of [' → ', ' = ', ': ']) {
    const i = step.lastIndexOf(sep);
    if (i > 0) return [step.slice(0, i), step.slice(i + sep.length)];
  }
  return [step, null];
}

function Sources({ rules }: { rules: CardRules }) {
  const { t } = useTranslation();
  return (
    <View style={styles.sources}>
      <View style={styles.row}>
        <ShieldCheck size={14} color={colors.textMuted} strokeWidth={2.2} />
        <Text variant="caption" tone="muted">
          {t('advisor.checked', { date: dateText(rules.checked) })}
        </Text>
      </View>
      {rules.sources.map((s) => (
        <PressableScale
          key={s.url}
          onPress={() => void WebBrowser.openBrowserAsync(s.url)}
          scaleTo={0.98}
          accessibilityRole="link"
          accessibilityLabel={s.title}
          style={styles.source}
        >
          <View style={styles.flex}>
            <Text variant="label" numberOfLines={1}>
              {s.title}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {siteOf(s.url)}
            </Text>
          </View>
          <ExternalLink size={15} color={colors.textFaint} strokeWidth={2.2} />
        </PressableScale>
      ))}
    </View>
  );
}

/** "How it's worked out": every step of the sum, the limits, and other ways to pay. */
export function WorkingSheet({
  visible,
  onClose,
  card,
  advice,
  spend,
  file,
  onBenefits,
}: {
  visible: boolean;
  onClose: () => void;
  card: WalletCard | null;
  advice: CardAdvice | null;
  spend: Spend;
  file: RulesFile;
  onBenefits: () => void;
}) {
  const { t } = useTranslation();
  const rules = card?.rules;
  const o = advice?.best;
  if (!card || !rules || !o) return <AdvisorSheet visible={false} onClose={onClose}>{null}</AdvisorSheet>;
  const cat = file.categories.find((c) => c.id === spend.category)?.label ?? spend.category;
  const sub = `${SYMBOL[spend.cur]}${cash(spend.amount, spend.cur)} · ${cat} · ${routeText(o, spend, file)}`;
  const tips = [o.rule?.note, o.offer?.how].filter(Boolean) as string[];
  return (
    <AdvisorSheet
      visible={visible}
      onClose={onClose}
      header={<Head card={card} sub={sub} />}
      footer={<Button label={t('advisor.benefits')} variant="secondary" fullWidth onPress={onBenefits} />}
    >
      <Section title={t('advisor.howWorked')}>
        <View>
          {o.steps.map((step, i) => {
            const [what, value] = splitStep(step);
            return (
              <View key={i} style={[styles.step, i > 0 && styles.rule]}>
                <View style={styles.num}>
                  <Text style={styles.numText}>{i + 1}</Text>
                </View>
                <Text variant="callout" style={styles.flex}>
                  {what}
                </Text>
                {value ? (
                  <Text variant="label" style={styles.value} numberOfLines={2}>
                    {value}
                  </Text>
                ) : null}
              </View>
            );
          })}
          <View style={styles.total}>
            <Text variant="headline" style={[styles.display, styles.flex]}>
              {t('advisor.youGet')}
            </Text>
            <Text style={styles.totalValue}>{moneyExact(o.total, rules.cur)}</Text>
          </View>
          {o.totalBest > o.total + 0.005 && rules.unit.bestHow ? (
            <Text variant="caption" tone="secondary">
              {t('advisor.upToHow', { value: money(o.totalBest, rules.cur), how: rules.unit.bestHow })}
            </Text>
          ) : null}
        </View>
      </Section>

      {o.caps.length ? (
        <View style={styles.caps}>
          <Clock3 size={17} color={isDark ? palette.warning : '#7A5320'} strokeWidth={2.2} />
          <View style={[styles.flex, styles.capList]}>
            {o.caps.map((c) => (
              <Text key={c} variant="caption" style={styles.capText}>
                {c}
              </Text>
            ))}
          </View>
        </View>
      ) : null}

      {advice.others.length ? (
        <Section title={t('advisor.alsoPossible')}>
          {advice.others.map((x: Outcome, i) => (
            <View key={i} style={[styles.step, i > 0 && styles.rule]}>
              <View style={styles.flex}>
                <Text variant="label">{routeText(x, spend, file)}</Text>
                <Text variant="caption" tone="muted" numberOfLines={2}>
                  {reasonText(x, rules)}
                </Text>
              </View>
              <Text variant="label">{money(x.total, rules.cur)}</Text>
            </View>
          ))}
        </Section>
      ) : null}

      {tips.length ? (
        <Section title={t('advisor.good')}>
          {tips.map((tip) => (
            <Text key={tip} variant="callout" tone="secondary">
              {tip}
            </Text>
          ))}
        </Section>
      ) : null}

      <Sources rules={rules} />
    </AdvisorSheet>
  );
}

function Bullet({ children, trailing }: { children: ReactNode; trailing?: string | null }) {
  return (
    <View style={styles.bullet}>
      <View style={styles.dot} />
      <Text variant="callout" style={styles.flex}>
        {children}
      </Text>
      {trailing ? (
        <Text variant="caption" tone="muted">
          {trailing}
        </Text>
      ) : null}
    </View>
  );
}

/** Everything we know about a card: what it earns, what points are worth, fees and perks. */
export function BenefitsSheet({
  visible,
  onClose,
  card,
  file,
}: {
  visible: boolean;
  onClose: () => void;
  card: WalletCard | null;
  file: RulesFile;
}) {
  const { t } = useTranslation();
  const rules = card?.rules;
  if (!card || !rules) return <AdvisorSheet visible={false} onClose={onClose}>{null}</AdvisorSheet>;
  const cur = rules.cur;
  const s = SYMBOL[cur];
  const catLabel = (id: string) => file.categories.find((c) => c.id === id)?.label ?? id;
  const unit = rules.unit;
  const fee = (n: number) => (n ? `${s}${count(n, cur)}` : t('advisor.sheet.free'));
  const now = new Date().toISOString().slice(0, 10);
  const live = rules.rules.filter((r) => !(r.until && r.until < now));
  return (
    <AdvisorSheet
      visible={visible}
      onClose={onClose}
      header={
        <Head
          card={card}
          sub={[rules.open === false ? t('advisor.sheet.closed') : null, card.title !== card.model ? card.title : null]
            .filter(Boolean)
            .join(' · ') || unit.name}
        />
      }
    >
      <Section title={t('advisor.sheet.rewards')}>
        <View style={styles.worth}>
          <Text style={styles.worthBig}>
            {unit.kind === 'cashback' ? unit.name : t('advisor.sheet.worth', { unit: unit.name.replace(/s$/, ''), value: `${s}${cash(unit.usual, cur)}` })}
          </Text>
          {unit.kind !== 'cashback' ? (
            <Text variant="caption" tone="secondary">
              {unit.usualHow}
            </Text>
          ) : null}
          {unit.best && unit.best > unit.usual ? (
            <Text variant="caption" tone="accent">
              {t('advisor.sheet.worthBest', { value: `${s}${cash(unit.best, cur)}`, how: unit.bestHow ?? '' })}
            </Text>
          ) : null}
        </View>
      </Section>

      <Section title={t('advisor.sheet.earn')}>
        {live.map((r) => (
          <Bullet
            key={r.id}
            trailing={
              r.from && r.from > now
                ? t('advisor.sheet.fromDate', { date: dateText(r.from) })
                : r.until
                  ? t('advisor.sheet.untilDate', { date: dateText(r.until) })
                  : null
            }
          >
            {r.label}
          </Bullet>
        ))}
        <Bullet>{`${t('advisor.sheet.base')}: ${rateText(rules.base, rules)}`}</Bullet>
      </Section>

      {rules.offers?.length ? (
        <Section title={t('advisor.sheet.offers')}>
          {rules.offers.map((o) => (
            <Bullet key={o.id}>{[o.label, o.how, o.needs].filter(Boolean).join(' · ')}</Bullet>
          ))}
        </Section>
      ) : null}

      {rules.none.length ? (
        <Section title={t('advisor.sheet.none')}>
          <View style={styles.tags}>
            {rules.none.map((n) => (
              <View key={n} style={styles.tag}>
                <Text variant="caption" tone="secondary">
                  {catLabel(n)}
                </Text>
              </View>
            ))}
          </View>
        </Section>
      ) : null}

      {rules.fee || rules.forex != null || rules.fuel ? (
        <Section title={t('advisor.sheet.fees')}>
          {rules.fee ? (
            <>
              <Bullet trailing={fee(rules.fee.joining)}>{t('advisor.sheet.joining')}</Bullet>
              <Bullet trailing={fee(rules.fee.annual)}>{t('advisor.sheet.annual')}</Bullet>
              {rules.fee.waiver ? <Bullet>{rules.fee.waiver}</Bullet> : null}
            </>
          ) : null}
          {rules.forex != null ? <Bullet trailing={`${rules.forex}%`}>{t('advisor.sheet.forex')}</Bullet> : null}
          {rules.fuel ? (
            <Bullet trailing={`${rules.fuel.pct}%`}>
              {`${t('advisor.sheet.fuel')} (${s}${count(rules.fuel.min, cur)}–${s}${count(rules.fuel.max, cur)}${
                rules.fuel.capPerMonth ? `, up to ${s}${count(rules.fuel.capPerMonth, cur)} a month` : ''
              })`}
            </Bullet>
          ) : null}
        </Section>
      ) : null}

      {rules.perks?.length ? (
        <Section title={t('advisor.sheet.perks')}>
          {rules.perks.map((p) => (
            <Bullet key={p}>{p}</Bullet>
          ))}
        </Section>
      ) : null}
      {rules.milestones?.length ? (
        <Section title={t('advisor.sheet.milestones')}>
          {rules.milestones.map((p) => (
            <Bullet key={p}>{p}</Bullet>
          ))}
        </Section>
      ) : null}
      {rules.notes?.length ? (
        <Section title={t('advisor.sheet.notes')}>
          {rules.notes.map((p) => (
            <Bullet key={p}>{p}</Bullet>
          ))}
        </Section>
      ) : null}

      <Sources rules={rules} />
    </AdvisorSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  display: { fontFamily: fonts.display },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  section: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 11 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairlineStrong },
  num: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.accentDeep },
  value: { maxWidth: '42%', textAlign: 'right', fontFamily: fonts.semibold },
  total: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    borderTopWidth: 1.5,
    borderTopColor: colors.text,
    marginTop: spacing.xs,
  },
  totalValue: { fontFamily: fonts.displayHeavy, fontSize: 26, color: colors.text, letterSpacing: -0.6 },
  caps: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 16,
    backgroundColor: isDark ? '#3A2D18' : '#F3E8D8',
  },
  capList: { gap: 4 },
  capText: { color: isDark ? palette.warning : '#7A5320' },
  sources: { gap: spacing.sm, marginTop: spacing.xs },
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 14,
    backgroundColor: colors.hairline,
  },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.accent, marginTop: 9 },
  worth: { gap: 4 },
  worthBig: { fontFamily: fonts.display, fontSize: 20, color: colors.text, letterSpacing: -0.4 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: colors.hairline },
});
