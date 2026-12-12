import { router } from 'expo-router';
import { HeartPulse, Info, Plus, UserPlus } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { LivingItem } from '@/components/motion/Living';
import { useHeroReturn } from '@/components/motion/Hero';
import { ContactRow } from '@/components/medical/ContactRow';
import { MedicalCard } from '@/components/medical/MedicalCard';
import {
  Button,
  EmptyState,
  FadeIn,
  GlassCard,
  IconButton,
  PressableScale,
  Screen,
  SectionHeader,
  Text,
} from '@/components/ui';
import { selectContacts, selectMedical } from '@/features/medical/model';
import { useItems } from '@/features/vault/items';
import { colors, layout, spacing } from '@/theme';
import { MedKitArt } from '@/components/illustrations';

export default function MedicalScreen() {
  const { t } = useTranslation();
  // Opened from its Home tile: going back shrinks this page into the tile.
  useHeroReturn('tile-medical');
  const { width } = useWindowDimensions();
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const profiles = useMemo(() => selectMedical(items), [items]);
  const contacts = useMemo(() => selectContacts(items), [items]);
  const cardW = Math.min(Math.min(width, layout.maxContentWidth) - spacing.gutter * 2, 400);
  const empty = profiles.length === 0 && contacts.length === 0;

  return (
    <Screen
      world="medical"
      back
      title={t('medical.title')}
      subtitle={t('medical.subtitle')}
      headerRight={
        <IconButton
          icon={Plus}
          accessibilityLabel={t('medical.addProfile')}
          onPress={() => router.push('/medical/edit')}
        />
      }
    >
      {status !== 'ready' ? null : empty ? (
        <FadeIn index={1}>
          <EmptyState
            art={<MedKitArt />}
            icon={HeartPulse}
            gradient="medical"
            title={t('medical.emptyTitle')}
            body={t('medical.emptyBody')}
            ctaLabel={t('medical.addProfile')}
            onCta={() => router.push('/medical/edit')}
          />
          <Button
            label={t('medical.addContact')}
            icon={UserPlus}
            variant="ghost"
            onPress={() => router.push('/medical/contact')}
            style={styles.center}
          />
        </FadeIn>
      ) : (
        <>
          <FadeIn index={1}>
            <SectionHeader
              title={t('medical.medicalIds')}
              actionLabel={t('common.add')}
              onAction={() => router.push('/medical/edit')}
            />
          </FadeIn>
          <View style={styles.cards}>
            {profiles.map((p, i) => (
              <Animated.View
                key={p.id}
                entering={FadeInDown.delay(80 + i * 70)
                  .springify()
                  .damping(18)}
                style={styles.centerItems}
              >
                <PressableScale
                  onPress={() => router.push({ pathname: '/medical/[id]', params: { id: p.id } })}
                  scaleTo={0.97}
                  accessibilityLabel={p.data.person || t('medical.me')}
                >
                  <MedicalCard data={p.data} width={cardW} />
                </PressableScale>
              </Animated.View>
            ))}
            {profiles.length === 0 && (
              <Button
                label={t('medical.addProfile')}
                icon={Plus}
                variant="secondary"
                onPress={() => router.push('/medical/edit')}
              />
            )}
          </View>

          <FadeIn index={3} style={styles.block}>
            <SectionHeader
              title={t('medical.contacts')}
              actionLabel={t('common.add')}
              onAction={() => router.push('/medical/contact')}
            />
            <View style={styles.list}>
              {contacts.map((c, i) => (
                <LivingItem key={c.id} index={i}>
                  <ContactRow
                    contact={c}
                    onPress={() => router.push({ pathname: '/medical/contact', params: { id: c.id } })}
                  />
                </LivingItem>
              ))}
              {contacts.length === 0 && (
                <Button
                  label={t('medical.addContact')}
                  icon={UserPlus}
                  variant="secondary"
                  onPress={() => router.push('/medical/contact')}
                />
              )}
            </View>
          </FadeIn>

          <FadeIn index={4}>
            <GlassCard variant="strong" style={styles.note}>
              <Info size={16} color={colors.accentDeep} strokeWidth={2.4} />
              <Text variant="caption" tone="secondary" style={styles.flex}>
                {t('medical.lockNote')}
              </Text>
            </GlassCard>
          </FadeIn>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { alignSelf: 'center' },
  centerItems: { alignItems: 'center' },
  cards: { gap: spacing.lg, marginBottom: spacing.xxl },
  block: { marginBottom: spacing.xl },
  list: { gap: spacing.sm },
  note: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
});
