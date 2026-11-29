import { router } from 'expo-router';
import { AlertTriangle, ChevronRight, Plus, ScanLine } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { PaymentCardArt, type CardThemeName } from '@/components/cards/PaymentCardArt';
import { WalletStack } from '@/components/cards/WalletStack';
import {
  Button,
  ChoiceChip,
  FadeIn,
  GlassCard,
  IconButton,
  PressableScale,
  Screen,
  Text,
} from '@/components/ui';
import { expiryStatus, lastFour } from '@/features/cards/cardNumber';
import { CARD_KINDS, cardTitle, selectCards, type CardKind } from '@/features/cards/model';
import { useExpiryLabel } from '@/features/cards/useExpiryLabel';
import { useItems } from '@/features/vault/items';
import { colors, layout, spacing } from '@/theme';

const DEMO: { theme: CardThemeName; bank: string; last4: string; network: string; kind: string }[] = [
  { theme: 'aurora', bank: 'Northwind', last4: '8821', network: 'mastercard', kind: 'Credit' },
  { theme: 'mint', bank: 'Evergreen', last4: '3307', network: 'rupay', kind: 'Debit' },
  { theme: 'sky', bank: 'Aurora Bank', last4: '4291', network: 'visa', kind: 'Credit' },
];

/** A softly breathing fanned stack of sample cards. */
function DemoStack({ width }: { width: number }) {
  const reduceMotion = useReducedMotion();
  const breathe = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    breathe.set(withRepeat(withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [breathe, reduceMotion]);

  const cardHeight = width / 1.586;
  const back = useAnimatedStyle(() => ({
    transform: [
      { translateY: -breathe.value * 6 },
      { rotate: `${-7 - breathe.value * 1.5}deg` },
      { scale: 0.88 },
    ],
  }));
  const middle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -breathe.value * 3 },
      { rotate: `${4 + breathe.value * 1.2}deg` },
      { scale: 0.94 },
    ],
  }));
  const front = useAnimatedStyle(() => ({
    transform: [{ translateY: breathe.value * 4 }, { rotate: '-1deg' }],
  }));
  const styles3 = [back, middle, front];

  return (
    <View style={{ height: cardHeight + 70, alignItems: 'center', justifyContent: 'flex-end' }}>
      {DEMO.map((c, i) => (
        <Animated.View key={c.last4} style={[{ position: 'absolute', top: i * 24 }, styles3[i]]}>
          <PaymentCardArt
            width={width}
            theme={c.theme}
            bankName={c.bank}
            last4={c.last4}
            network={c.network}
            kind={c.kind}
            holder="ANAYA SHARMA"
            expiry="09/29"
          />
        </Animated.View>
      ))}
    </View>
  );
}

function EmptyWallet({ width }: { width: number }) {
  const { t } = useTranslation();
  return (
    <>
      <FadeIn index={1}>
        <DemoStack width={width} />
      </FadeIn>
      <FadeIn index={2} style={styles.copy}>
        <Text variant="title" align="center">
          {t('categoryEmpty.cards.title')}
        </Text>
        <Text variant="body" tone="secondary" align="center" style={styles.body}>
          {t('categoryEmpty.cards.body')}
        </Text>
        <Button
          label={t('cards.scan')}
          icon={ScanLine}
          onPress={() => router.push('/cards/edit?scan=1')}
          style={styles.cta}
        />
        <Button
          label={t('categoryEmpty.cards.cta')}
          icon={Plus}
          variant="secondary"
          onPress={() => router.push('/cards/edit')}
          style={[styles.cta, styles.ctaSecond]}
        />
      </FadeIn>
    </>
  );
}

export default function CardsScreen() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(Math.min(width, layout.maxContentWidth) - spacing.gutter * 2, 380);
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const cards = useMemo(() => selectCards(items), [items]);
  const [filter, setFilter] = useState<CardKind | 'all'>('all');
  const expiryLabel = useExpiryLabel();

  const kinds = useMemo(() => CARD_KINDS.filter((k) => cards.some((c) => c.data.kind === k)), [cards]);
  const activeFilter = filter !== 'all' && kinds.includes(filter) ? filter : 'all';
  const visible = activeFilter === 'all' ? cards : cards.filter((c) => c.data.kind === activeFilter);
  const attention = cards.filter((c) => {
    const s = expiryStatus(c.data.expiry);
    return s === 'expired' || s === 'soon';
  });

  const headerRight = (
    <View style={styles.headerActions}>
      <IconButton
        icon={ScanLine}
        accessibilityLabel={t('cards.scan')}
        onPress={() => router.push('/cards/edit?scan=1')}
      />
      <IconButton
        icon={Plus}
        accessibilityLabel={t('cards.add')}
        onPress={() => router.push('/cards/edit')}
      />
    </View>
  );

  return (
    <Screen
      world="cards"
      withTabBar
      title={t('cards.title')}
      subtitle={cards.length ? t('cards.count', { count: cards.length }) : t('cards.subtitle')}
      headerRight={headerRight}
    >
      {status !== 'ready' ? null : cards.length === 0 ? (
        <EmptyWallet width={cardWidth - 8} />
      ) : (
        <>
          {attention.length > 0 && (
            <FadeIn index={1} style={styles.block}>
              <GlassCard variant="strong" padding={0} style={styles.attention}>
                <View style={styles.attentionHead}>
                  <AlertTriangle size={16} color={colors.warning} strokeWidth={2.4} />
                  <Text variant="label">{t('cards.attentionTitle', { count: attention.length })}</Text>
                </View>
                {attention.slice(0, 3).map((c) => {
                  const info = expiryLabel(c.data);
                  return (
                    <PressableScale
                      key={c.id}
                      onPress={() => router.push({ pathname: '/cards/[id]', params: { id: c.id } })}
                      scaleTo={0.98}
                      accessibilityLabel={cardTitle(c.data, t('cards.title'))}
                      style={styles.attentionRow}
                    >
                      <Text variant="bodyStrong" numberOfLines={1} style={styles.flex}>
                        {cardTitle(c.data, t('cards.title'))}{' '}
                        <Text variant="callout" tone="muted">
                          •• {lastFour(c.data.number)}
                        </Text>
                      </Text>
                      <Text variant="caption" tone={info?.status === 'expired' ? 'danger' : 'secondary'}>
                        {info?.label}
                      </Text>
                      <ChevronRight size={16} color={colors.textFaint} strokeWidth={2.2} />
                    </PressableScale>
                  );
                })}
              </GlassCard>
            </FadeIn>
          )}

          {kinds.length > 1 && (
            <FadeIn index={2} style={styles.filterWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filters}
              >
                <ChoiceChip
                  label={t('cards.filterAll')}
                  selected={activeFilter === 'all'}
                  onPress={() => setFilter('all')}
                />
                {kinds.map((k) => (
                  <ChoiceChip
                    key={k}
                    label={t(`cards.kind.${k}`)}
                    selected={activeFilter === k}
                    onPress={() => setFilter(k)}
                  />
                ))}
              </ScrollView>
            </FadeIn>
          )}

          <WalletStack key={activeFilter} cards={visible} width={cardWidth} />

          <FadeIn index={4} style={styles.hint}>
            <Text variant="caption" tone="muted" align="center">
              {t('cards.tapHint')}
            </Text>
          </FadeIn>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', gap: spacing.sm },
  copy: { alignItems: 'center', marginTop: spacing.xxxl, paddingHorizontal: spacing.sm },
  body: { marginTop: spacing.sm, marginBottom: spacing.xxl, maxWidth: 330 },
  cta: { minWidth: 240 },
  ctaSecond: { marginTop: spacing.md },
  block: { marginBottom: spacing.xl },
  attention: { overflow: 'hidden' },
  attentionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  attentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairlineStrong,
  },
  flex: { flex: 1 },
  filterWrap: { marginBottom: spacing.xl, marginHorizontal: -spacing.gutter },
  filters: { gap: spacing.sm, paddingHorizontal: spacing.gutter },
  hint: { marginTop: spacing.xl },
});
