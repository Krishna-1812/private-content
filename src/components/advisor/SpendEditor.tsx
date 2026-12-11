import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TextInput, View } from 'react-native';

import { Button, PressableScale, SegmentedControl, Switch, Text } from '@/components/ui';
import type { Spend } from '@/features/advisor/calc';
import { SYMBOL } from '@/features/advisor/format';
import type { RulesFile } from '@/features/advisor/types';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radii, spacing } from '@/theme';

import { AdvisorSheet } from './AdvisorSheet';
import { CategoryGlyph } from './categoryIcons';

type Where = 'online' | 'offline' | 'unsure';

/** The everyday spends, shown first; the rest sit behind "All categories". */
const COMMON = ['general', 'online_shopping', 'groceries', 'dining', 'food_delivery', 'movies', 'flights', 'fuel', 'utilities'];

function Choice({ label, icon, on, onPress }: { label: string; icon?: string; on: boolean; onPress: () => void }) {
  return (
    <PressableScale
      onPress={() => {
        haptics.select();
        onPress();
      }}
      scaleTo={0.95}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      style={[styles.choice, on && styles.choiceOn]}
    >
      {icon ? <CategoryGlyph id={icon} size={15} color={on ? colors.onInk : colors.textSecondary} /> : null}
      <Text variant="label" style={on ? styles.choiceTextOn : undefined}>
        {label}
      </Text>
    </PressableScale>
  );
}

const inputWidth = (v: string) => {
  const digits = (v || '0').replace(/[,.]/g, '').length;
  const marks = (v.match(/[,.]/g) ?? []).length;
  return digits * 29 + marks * 13 + 6;
};

/** Picking a spend by hand (or changing what the AI understood). */
export function SpendEditor({
  visible,
  initial,
  file,
  onClose,
  onDone,
}: {
  visible: boolean;
  initial: Spend;
  file: RulesFile;
  onClose: () => void;
  onDone: (spend: Spend) => void;
}) {
  const { t } = useTranslation();
  // The sheet is remounted (new key) each time it opens, so it starts from what was asked.
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount) : '');
  const [category, setCategory] = useState(initial.category);
  const [merchant, setMerchant] = useState<string | null>(initial.merchant ?? null);
  const [where, setWhere] = useState<Where>(initial.channel ?? 'unsure');
  const [intl, setIntl] = useState(!!initial.intl);
  const [upi, setUpi] = useState(!!initial.upi);
  const [allCats, setAllCats] = useState(!COMMON.includes(initial.category));

  const shownCats = allCats ? file.categories : file.categories.filter((c) => COMMON.includes(c.id));
  const merchants = useMemo(() => file.merchants.filter((m) => m.cat === category), [file, category]);
  const value = Number(amount.replace(/[,\s]/g, ''));
  const ok = Number.isFinite(value) && value > 0 && value < 1e9;

  return (
    <AdvisorSheet
      visible={visible}
      onClose={onClose}
      header={
        <Text variant="title" align="center">
          {t('advisor.editor.title')}
        </Text>
      }
      footer={
        <Button
          label={t('advisor.editor.compare')}
          fullWidth
          disabled={!ok}
          onPress={() =>
            onDone({
              amount: Math.round(value * 100) / 100,
              cur: initial.cur,
              category,
              merchant,
              channel: where === 'unsure' ? null : where,
              intl: intl || undefined,
              upi: (initial.cur === 'INR' && upi) || undefined,
            })
          }
        />
      }
    >
      <View style={styles.amount}>
        <Text style={styles.symbol}>{SYMBOL[initial.cur]}</Text>
        <TextInput
          value={amount}
          onChangeText={(v) => setAmount(v.replace(/[^\d.,]/g, ''))}
          placeholder="0"
          placeholderTextColor={colors.textFaint}
          keyboardType="decimal-pad"
          autoFocus={!initial.amount}
          // Sized to the digits, so the currency sign sits right beside them.
          style={[styles.amountInput, styles.noOutline, { width: inputWidth(amount) }]}
          accessibilityLabel={t('advisor.editor.amount')}
          maxLength={12}
        />
      </View>

      <View style={styles.group}>
        <Text variant="overline" tone="muted">
          {t('advisor.editor.category')}
        </Text>
        <View style={styles.wrap}>
          {shownCats.map((c) => (
            <Choice
              key={c.id}
              label={c.label}
              icon={c.id}
              on={c.id === category}
              onPress={() => {
                setCategory(c.id);
                setMerchant(null);
              }}
            />
          ))}
          {allCats ? null : (
            <Choice
              label={t('advisor.editor.allCategories', { count: file.categories.length })}
              on={false}
              onPress={() => setAllCats(true)}
            />
          )}
        </View>
      </View>

      {merchants.length ? (
        <View style={styles.group}>
          <Text variant="overline" tone="muted">
            {t('advisor.editor.merchant')}
          </Text>
          <View style={styles.wrap}>
            <Choice label={t('advisor.editor.anyMerchant')} on={!merchant} onPress={() => setMerchant(null)} />
            {merchants.map((m) => (
              <Choice key={m.id} label={m.label} on={m.id === merchant} onPress={() => setMerchant(m.id)} />
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.group}>
        <Text variant="overline" tone="muted">
          {t('advisor.editor.where')}
        </Text>
        <SegmentedControl<Where>
          segments={[
            { value: 'online', label: t('advisor.editor.online') },
            { value: 'offline', label: t('advisor.editor.offline') },
            { value: 'unsure', label: t('advisor.editor.unsure') },
          ]}
          value={where}
          onChange={setWhere}
          accessibilityLabel={t('advisor.editor.where')}
        />
        <View style={styles.toggle}>
          <Text variant="callout" style={styles.flex}>
            {t('advisor.editor.abroad')}
          </Text>
          <Switch value={intl} onValueChange={setIntl} accessibilityLabel={t('advisor.editor.abroad')} />
        </View>
        {initial.cur === 'INR' ? (
          <View style={styles.toggle}>
            <Text variant="callout" style={styles.flex}>
              {t('advisor.editor.upi')}
            </Text>
            <Switch value={upi} onValueChange={setUpi} accessibilityLabel={t('advisor.editor.upi')} />
          </View>
        ) : null}
      </View>
    </AdvisorSheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  amount: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: spacing.sm,
  },
  symbol: { fontFamily: fonts.displayHeavy, fontSize: 36, color: colors.textMuted, marginTop: 4 },
  amountInput: {
    fontFamily: fonts.displayHeavy,
    fontSize: 48,
    letterSpacing: -1.4,
    color: colors.text,
    paddingVertical: 0,
    textAlign: 'center',
  },
  noOutline: { outlineWidth: 0 },
  group: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 13,
    borderRadius: radii.pill,
    backgroundColor: colors.hairline,
  },
  choiceOn: { backgroundColor: colors.ink },
  choiceTextOn: { color: colors.onInk },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
});
