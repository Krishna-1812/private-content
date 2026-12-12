import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { glide, leave } from '@/components/motion/Living';
import { useHeroSource } from '@/components/motion/Hero';
import { PressableScale } from '@/components/ui';
import { cardDesign } from '@/features/cards/brands';
import { NETWORKS, lastFour } from '@/features/cards/cardNumber';
import { cardTitle, type CardItem } from '@/features/cards/model';

import { CARD_ASPECT, PaymentCardArt } from './PaymentCardArt';
import { cardArtFor } from '@/features/cards/cardArt';

/**
 * Cards fanned like a physical wallet: each one peeks out above the next,
 * and the last (your top card) is fully visible.
 */
/** One card in the stack. It lifts out and flies into its page when tapped. */
function StackCard({
  card,
  index,
  width,
  top,
}: {
  card: CardItem;
  index: number;
  width: number;
  top: number;
}) {
  const { t } = useTranslation();
  const network = card.data.network ? NETWORKS[card.data.network] : null;
  const title = cardTitle(card.data, network?.label ?? t('cards.title'));
  const face = (glare: boolean) => (
    <PaymentCardArt
      width={width}
      theme={card.data.theme}
      design={cardDesign(card.data)}
      art={cardArtFor(card.data)}
      bankName={title}
      holder={card.data.holder || ' '}
      number={card.data.number}
      expiry={card.data.expiry || '—'}
      network={card.data.network}
      kind={t(`cards.kind.${card.data.kind}`)}
      topRight={`•• ${lastFour(card.data.number)}`}
      glare={glare}
    />
  );
  const { attach, launch, hiddenStyle } = useHeroSource(card.id, {
    kind: 'card',
    radius: (22 * width) / 340,
    render: () => face(false),
  });

  return (
    <Animated.View
      ref={attach}
      entering={FadeInDown.delay(80 + index * 70)
        .springify()
        .damping(18)}
      exiting={leave}
      layout={glide}
      style={[{ position: 'absolute', top, left: 0 }, hiddenStyle]}
    >
      <PressableScale
        onPress={() => launch(() => router.push({ pathname: '/cards/[id]', params: { id: card.id } }))}
        scaleTo={0.97}
        accessibilityLabel={`${title}, ${t(`cards.kind.${card.data.kind}`)}, •• ${lastFour(card.data.number)}`}
      >
        {face(true)}
      </PressableScale>
    </Animated.View>
  );
}

export function WalletStack({ cards, width }: { cards: CardItem[]; width: number }) {
  const s = width / 340;
  const height = width / CARD_ASPECT;
  const peek = Math.round((cards.length > 5 ? 48 : 54) * s);
  // Draw the most important card last so it sits on top.
  const ordered = [...cards].reverse();

  return (
    <View style={{ height: height + peek * (ordered.length - 1), width, alignSelf: 'center' }}>
      {ordered.map((card, i) => (
        <StackCard key={card.id} card={card} index={i} width={width} top={i * peek} />
      ))}
    </View>
  );
}
