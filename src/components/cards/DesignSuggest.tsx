import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Image, ScrollView, StyleSheet, View } from 'react-native';

import { ChoiceChip, PressableScale, Text } from '@/components/ui';
import { banksWithCards, brandFor, suggestionsFor } from '@/features/cards/brands';
import { cardArtUrl } from '@/features/cards/catalog';
import type { CardKind } from '@/features/cards/model';
import { colors, fonts, spacing } from '@/theme';

const THUMB_W = 112;
const THUMB_H = Math.round(THUMB_W / 1.586);

/**
 * One-tap card designs, right where the card is being described: once the
 * bank is known, that bank's cards of this kind as pictures; before that, the
 * banks that have pictures. Nothing once a card has been picked.
 */
export function DesignSuggest({
  kind,
  issuer,
  variant,
  onPickBank,
  onPickCard,
  onBrowse,
}: {
  kind: CardKind;
  issuer: string;
  variant?: string;
  onPickBank: (name: string) => void;
  onPickCard: (id: string) => void;
  onBrowse: () => void;
}) {
  const { t } = useTranslation();
  if (variant) return null;
  const brand = brandFor(issuer);

  if (!brand) {
    const banks = banksWithCards(kind);
    if (!banks.length) return null;
    return (
      <View style={styles.block}>
        <View>
          <Text variant="bodyStrong">{t('cards.suggest.bank')}</Text>
          <Text variant="caption" tone="muted">
            {t('cards.suggest.bankHint')}
          </Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {banks.map((b) => (
            <ChoiceChip key={b.id} label={b.name} onPress={() => onPickBank(b.name)} />
          ))}
        </ScrollView>
      </View>
    );
  }

  const cards = suggestionsFor(brand, kind);
  if (!cards.length) return null;
  const short = cards[0]!.bank.short ?? brand.name;
  return (
    <View style={styles.block}>
      <View>
        <Text variant="bodyStrong">{t('cards.suggest.which', { bank: short })}</Text>
        <Text variant="caption" tone="muted">
          {t('cards.suggest.hint', { bank: short })}
        </Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {cards.map(({ bank, card }) => {
          const uri = cardArtUrl(card.id, true);
          return (
            <PressableScale
              key={card.id}
              onPress={() => onPickCard(card.id)}
              haptic="select"
              scaleTo={0.94}
              accessibilityRole="button"
              accessibilityLabel={`${bank.short ?? bank.name} ${card.name}`}
              style={styles.item}
            >
              <View style={[styles.thumb, { backgroundColor: card.colors[0] }]}>
                {uri ? (
                  <Image
                    source={{ uri }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                    accessibilityIgnoresInvertColors
                  />
                ) : null}
              </View>
              <Text numberOfLines={2} style={styles.name}>
                {card.name}
              </Text>
            </PressableScale>
          );
        })}
        <PressableScale
          onPress={onBrowse}
          haptic="select"
          scaleTo={0.94}
          accessibilityRole="button"
          accessibilityLabel={t('cards.suggest.moreLabel')}
          style={styles.item}
        >
          <View style={[styles.thumb, styles.more]}>
            <ChevronRight size={20} color={colors.textMuted} strokeWidth={2.2} />
          </View>
          <Text numberOfLines={1} style={styles.name}>
            {t('cards.suggest.more')}
          </Text>
        </PressableScale>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
  row: { gap: spacing.sm, paddingRight: spacing.lg },
  item: { width: THUMB_W, gap: 6 },
  thumb: {
    width: THUMB_W,
    height: THUMB_H,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
  },
  more: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.glassStrong },
  name: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 15, color: colors.textSecondary },
});
