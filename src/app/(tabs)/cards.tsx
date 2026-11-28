import { router } from 'expo-router';
import { Plus, ScanLine } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { PaymentCardArt, type CardThemeName } from '@/components/cards/PaymentCardArt';
import { Button, Chip, FadeIn, IconButton, Screen, Text } from '@/components/ui';
import { layout, spacing } from '@/theme';

const DEMO: { theme: CardThemeName; bank: string; last4: string; network: string; kind: string }[] = [
  { theme: 'aurora', bank: 'Northwind', last4: '8821', network: 'mastercard', kind: 'Credit' },
  { theme: 'mint', bank: 'Evergreen', last4: '3307', network: 'rupay', kind: 'Debit' },
  { theme: 'sky', bank: 'Hush Bank', last4: '4291', network: 'visa', kind: 'Credit' },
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

export default function CardsScreen() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width, layout.maxContentWidth) - spacing.gutter * 2 - 8;

  return (
    <Screen
      withTabBar
      title={t('cards.title')}
      subtitle={t('cards.subtitle')}
      headerRight={<IconButton icon={ScanLine} accessibilityLabel={t('home.actionScanCard')} />}
    >
      <FadeIn index={1}>
        <DemoStack width={cardWidth} />
      </FadeIn>
      <FadeIn index={2} style={styles.copy}>
        <Chip label={t('common.phase', { n: 3 })} tone="accent" dot style={styles.chip} />
        <Text variant="title" align="center">
          {t('categoryEmpty.cards.title')}
        </Text>
        <Text variant="body" tone="secondary" align="center" style={styles.body}>
          {t('categoryEmpty.cards.body')}
        </Text>
        <Button
          label={t('categoryEmpty.cards.cta')}
          icon={Plus}
          onPress={() => router.push('/add')}
          style={styles.cta}
        />
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  copy: { alignItems: 'center', marginTop: spacing.xxxl, paddingHorizontal: spacing.sm },
  chip: { alignSelf: 'center', marginBottom: spacing.md },
  body: { marginTop: spacing.sm, marginBottom: spacing.xxl, maxWidth: 330 },
  cta: { minWidth: 240 },
});
