import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useHeroReturn } from '@/components/motion/Hero';
import { BankCard } from '@/components/bank/BankCard';
import { Button, FadeIn, IconButton, PressableScale, Screen, Text } from '@/components/ui';
import { bankTitle, emptyBank, selectBanks } from '@/features/bank/model';
import { useItems } from '@/features/vault/items';
import { layout, spacing } from '@/theme';

export default function BankScreen() {
  const { t } = useTranslation();
  // Opened from its Home tile: going back shrinks this page into the tile.
  useHeroReturn('tile-bank');
  const { width } = useWindowDimensions();
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const banks = useMemo(() => selectBanks(items), [items]);
  const cardW = Math.min(Math.min(width, layout.maxContentWidth) - spacing.gutter * 2, 400);

  return (
    <Screen
      world="bank"
      back
      title={t('bank.title')}
      subtitle={banks.length ? t('bank.count', { count: banks.length }) : t('bank.subtitle')}
      headerRight={
        <IconButton
          icon={Plus}
          accessibilityLabel={t('bank.add')}
          onPress={() => router.push('/bank/edit')}
        />
      }
    >
      {status !== 'ready' ? null : banks.length === 0 ? (
        <FadeIn index={1}>
          <View style={styles.demo}>
            {(['plum', 'teal', 'ocean'] as const).map((theme, i) => (
              <Animated.View
                key={theme}
                entering={FadeInDown.delay(100 + i * 90)
                  .springify()
                  .damping(16)}
                style={{ position: 'absolute', top: i * 30, transform: [{ rotate: `${[-6, 4, -1][i]}deg` }] }}
              >
                <BankCard
                  width={cardW * 0.82}
                  data={{
                    ...emptyBank(),
                    theme,
                    bank: ['ICICI Bank', 'Axis Bank', 'HDFC Bank'][i]!,
                    holder: 'Anaya Sharma',
                    accountNumber: ['000401512345', '917010048812', '50100234567891'][i]!,
                    ifsc: ['ICIC0000004', 'UTIB0000123', 'HDFC0001234'][i]!,
                  }}
                />
              </Animated.View>
            ))}
          </View>
          <View style={styles.copy}>
            <Text variant="title" align="center">
              {t('bank.emptyTitle')}
            </Text>
            <Text variant="body" tone="secondary" align="center" style={styles.body}>
              {t('bank.emptyBody')}
            </Text>
            <Button
              label={t('bank.add')}
              icon={Plus}
              onPress={() => router.push('/bank/edit')}
              style={styles.cta}
            />
          </View>
        </FadeIn>
      ) : (
        <View style={styles.list}>
          {banks.map((b, i) => (
            <Animated.View
              key={b.id}
              entering={FadeInDown.delay(80 + i * 70)
                .springify()
                .damping(18)}
              style={styles.center}
            >
              <PressableScale
                onPress={() => router.push({ pathname: '/bank/[id]', params: { id: b.id } })}
                scaleTo={0.97}
                accessibilityLabel={bankTitle(b.data)}
              >
                <BankCard data={b.data} width={cardW} />
              </PressableScale>
            </Animated.View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  demo: { height: 250, alignItems: 'center', marginTop: spacing.md },
  copy: { alignItems: 'center' },
  body: { marginTop: spacing.sm, marginBottom: spacing.xxl, maxWidth: 330 },
  cta: { minWidth: 220 },
  list: { gap: spacing.lg },
  center: { alignItems: 'center' },
});
