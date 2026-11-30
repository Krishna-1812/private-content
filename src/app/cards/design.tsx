import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PaymentCardArt } from '@/components/cards/PaymentCardArt';
import { AuroraBackground, FadeIn, IconButton, PressableScale, Text } from '@/components/ui';
import {
  CATALOG,
  cardArtUrl,
  designFor,
  findBank,
  findCatalogCard,
  searchCatalog,
  type CatalogBank,
  type CatalogCard,
} from '@/features/cards/catalog';
import { useDesignPick } from '@/features/cards/designPick';
import { haptics } from '@/lib/haptics';
import { colors, fonts, layout, radii, shadows, spacing } from '@/theme';

const REGION_ORDER: { key: 'india' | 'world'; match: (b: CatalogBank) => boolean }[] = [
  { key: 'india', match: (b) => b.region === 'IN' },
  { key: 'world', match: (b) => b.region !== 'IN' },
];

function CardTile({
  bank,
  card,
  width,
  selected,
  onPress,
}: {
  bank: CatalogBank;
  card: CatalogCard;
  width: number;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.96}
      accessibilityRole="button"
      accessibilityLabel={`${bank.name} ${card.name}`}
      accessibilityState={{ selected }}
      style={[styles.tile, { width }]}
    >
      <View style={[styles.tileArt, selected && styles.tileArtOn]}>
        <PaymentCardArt
          width={width}
          design={designFor(card.id)}
          art={cardArtUrl(card.id, true)}
          topRight=" "
          bankName={bank.short ?? bank.name}
          holder="YOUR NAME"
          last4="4242"
          expiry="12/29"
          network={card.networks?.[0] ?? null}
          kind={card.kind}
        />
      </View>
      <Text variant="label" numberOfLines={1}>
        {card.name}
      </Text>
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {bank.short ?? bank.name}
      </Text>
    </PressableScale>
  );
}

/** "Which card is it?": an optional look-alike design for the real card. */
export default function CardDesignScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { current } = useLocalSearchParams<{ current?: string }>();
  const [query, setQuery] = useState('');
  const [bankId, setBankId] = useState<string | null>(() => findCatalogCard(current)?.bank.id ?? null);
  const bank = findBank(bankId);
  const results = useMemo(() => searchCatalog(query).slice(0, 60), [query]);

  const contentWidth = Math.min(width, layout.maxContentWidth) - spacing.gutter * 2;
  const tileWidth = Math.floor((contentWidth - spacing.md) / 2);

  const pick = (id: string | null) => {
    haptics.select();
    useDesignPick.getState().set(id);
    router.back();
  };

  const grid = (list: { bank: CatalogBank; card: CatalogCard }[]) => (
    <View style={styles.grid}>
      {list.map(({ bank: b, card }) => (
        <CardTile
          key={card.id}
          bank={b}
          card={card}
          width={tileWidth}
          selected={card.id === current}
          onPress={() => pick(card.id)}
        />
      ))}
    </View>
  );

  return (
    <View style={styles.root}>
      <AuroraBackground world="cards" />
      <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
        <IconButton
          icon={bank && !query ? ChevronLeft : X}
          accessibilityLabel={bank && !query ? t('common.back') : t('common.close')}
          onPress={() => (bank && !query ? setBankId(null) : router.back())}
        />
        <Text variant="headline" style={styles.barTitle} numberOfLines={1}>
          {bank && !query ? bank.name : t('cards.design.title')}
        </Text>
        <View style={styles.barSpacer} />
      </View>

      <View style={styles.searchWrap}>
        <Search size={18} color={colors.textMuted} strokeWidth={2.2} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('cards.design.search')}
          placeholderTextColor={colors.textFaint}
          autoCorrect={false}
          style={[styles.input, styles.noOutline]}
          accessibilityLabel={t('cards.design.search')}
        />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {query.trim() ? (
          results.length ? (
            grid(results)
          ) : (
            <Text variant="callout" tone="muted" align="center" style={styles.empty}>
              {t('cards.design.none')}
            </Text>
          )
        ) : bank ? (
          grid(bank.cards.map((card) => ({ bank, card })))
        ) : (
          <>
            <FadeIn index={0}>
              <Text variant="callout" tone="secondary" style={styles.intro}>
                {t('cards.design.intro')}
              </Text>
            </FadeIn>
            {REGION_ORDER.map(({ key, match }, gi) => (
              <FadeIn key={key} index={gi + 1} style={styles.group}>
                <Text variant="overline" tone="muted" style={styles.groupTitle}>
                  {t(`cards.design.region_${key}`)}
                </Text>
                <View style={styles.list}>
                  {CATALOG.filter(match).map((b) => (
                    <PressableScale
                      key={b.id}
                      onPress={() => setBankId(b.id)}
                      scaleTo={0.98}
                      accessibilityRole="button"
                      accessibilityLabel={b.name}
                      style={styles.bankRow}
                    >
                      <View style={styles.bankThumb}>
                        <PaymentCardArt
                          width={56}
                          design={designFor(b.cards[0]!.id)}
                          art={cardArtUrl(b.cards[0]!.id, true)}
                          topRight=" "
                          bankName=""
                          holder=""
                          last4=""
                          expiry=""
                          network={null}
                          kind=""
                        />
                      </View>
                      <View style={styles.flex}>
                        <Text variant="bodyStrong" numberOfLines={1}>
                          {b.name}
                        </Text>
                        <Text variant="caption" tone="muted">
                          {t('cards.design.count', { count: b.cards.length })}
                        </Text>
                      </View>
                      <ChevronRight size={16} color={colors.textFaint} strokeWidth={2.2} />
                    </PressableScale>
                  ))}
                </View>
              </FadeIn>
            ))}
            <Text variant="caption" tone="muted" align="center" style={styles.note}>
              {t('cards.design.note')}
            </Text>
          </>
        )}
        {current ? (
          <PressableScale onPress={() => pick(null)} scaleTo={0.97} accessibilityRole="button" style={styles.clear}>
            <Text variant="label" tone="danger">
              {t('cards.design.clear')}
            </Text>
          </PressableScale>
        ) : null}
      </ScrollView>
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
  barTitle: { flex: 1, textAlign: 'center' },
  barSpacer: { width: 44 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 48,
    marginHorizontal: spacing.gutter,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.sm,
    maxWidth: layout.maxContentWidth - spacing.gutter * 2,
    alignSelf: 'center',
    width: '100%',
  },
  input: { flex: 1, height: '100%', fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  noOutline: { outlineWidth: 0 },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  intro: { marginBottom: spacing.lg },
  group: { marginBottom: spacing.xl },
  groupTitle: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  list: { gap: spacing.sm },
  bankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  bankThumb: { width: 56, height: 36, borderRadius: 6, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  tile: { gap: 4, marginBottom: spacing.sm },
  tileArt: { borderRadius: 16, marginBottom: spacing.xs },
  tileArtOn: { boxShadow: `0 0 0 3px ${colors.ink}` },
  empty: { marginTop: spacing.xxl },
  note: { marginTop: spacing.md, paddingHorizontal: spacing.lg },
  clear: { alignSelf: 'center', padding: spacing.lg, marginTop: spacing.md },
});
