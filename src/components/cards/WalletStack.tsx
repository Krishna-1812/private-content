import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { PressableScale } from '@/components/ui';
import { NETWORKS, lastFour } from '@/features/cards/cardNumber';
import { cardTitle, type CardItem } from '@/features/cards/model';

import { CARD_ASPECT, PaymentCardArt } from './PaymentCardArt';
import { cardArtFor } from '@/features/cards/cardArt';
import { designFor } from '@/features/cards/catalog';

/**
 * Cards fanned like a physical wallet: each one peeks out above the next,
 * and the last (your top card) is fully visible.
 */
export function WalletStack({ cards, width }: { cards: CardItem[]; width: number }) {
  const { t } = useTranslation();
  const s = width / 340;
  const height = width / CARD_ASPECT;
  const peek = Math.round((cards.length > 5 ? 48 : 54) * s);
  // Draw the most important card last so it sits on top.
  const ordered = [...cards].reverse();

  return (
    <View style={{ height: height + peek * (ordered.length - 1), width, alignSelf: 'center' }}>
      {ordered.map((card, i) => {
        const network = card.data.network ? NETWORKS[card.data.network] : null;
        const title = cardTitle(card.data, network?.label ?? t('cards.title'));
        return (
          <Animated.View
            key={card.id}
            entering={FadeInDown.delay(80 + i * 70)
              .springify()
              .damping(18)}
            style={{ position: 'absolute', top: i * peek, left: 0 }}
          >
            <PressableScale
              onPress={() => router.push({ pathname: '/cards/[id]', params: { id: card.id } })}
              scaleTo={0.97}
              accessibilityLabel={`${title}, ${t(`cards.kind.${card.data.kind}`)}, •• ${lastFour(card.data.number)}`}
            >
              <PaymentCardArt
                width={width}
                theme={card.data.theme}
                design={designFor(card.data.variant)}
                art={cardArtFor(card.data)}
                bankName={title}
                holder={card.data.holder || ' '}
                number={card.data.number}
                expiry={card.data.expiry || '—'}
                network={card.data.network}
                kind={t(`cards.kind.${card.data.kind}`)}
                topRight={`•• ${lastFour(card.data.number)}`}
                glare
              />
            </PressableScale>
          </Animated.View>
        );
      })}
    </View>
  );
}
