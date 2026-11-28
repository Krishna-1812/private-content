import { router } from 'expo-router';
import { CalendarClock, ChevronRight, Lock, Sparkles } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { HushMark } from '@/components/brand/HushLogo';
import { CardSurface } from '@/components/cards/PaymentCardArt';
import { CategoryTile } from '@/components/home/CategoryTile';
import { QuickActions } from '@/components/home/QuickActions';
import { VaultStatusHero } from '@/components/home/VaultStatusHero';
import {
  FadeIn,
  GlassCard,
  GradientIcon,
  IconButton,
  PressableScale,
  Screen,
  SearchBar,
  SectionHeader,
  Text,
} from '@/components/ui';
import { expiryStatus, lastFour } from '@/features/cards/cardNumber';
import { cardTitle, selectCards } from '@/features/cards/model';
import { useExpiryLabel } from '@/features/cards/useExpiryLabel';
import { TemplateBadge } from '@/components/docs/TemplateBadge';
import { useDocExpiryLabel } from '@/components/docs/useDocExpiry';
import { docExpiry, selectDocs } from '@/features/docs/model';
import { isBankItem } from '@/features/bank/model';
import { isSecretItem } from '@/features/passwords/model';
import { isPhotoItem } from '@/features/photos/model';
import { CATEGORY_LIST, type CategoryId } from '@/features/vault/categories';
import { useItems } from '@/features/vault/items';
import { useSession } from '@/features/security/session';
import { greetingKeyForHour } from '@/lib/greeting';
import { colors, spacing } from '@/theme';

export default function HomeScreen() {
  const { t } = useTranslation();
  const lock = useSession((s) => s.lock);
  const greetingKey = useMemo(() => greetingKeyForHour(new Date().getHours()), []);
  const items = useItems((s) => s.items);
  const expiryLabel = useExpiryLabel();
  const cards = useMemo(() => selectCards(items), [items]);
  const photoCount = useMemo(() => items.filter(isPhotoItem).length, [items]);
  const docs = useMemo(() => selectDocs(items), [items]);
  const docLabel = useDocExpiryLabel();
  const secretCount = useMemo(() => items.filter(isSecretItem).length, [items]);
  const bankCount = useMemo(() => items.filter(isBankItem).length, [items]);
  const counts: Partial<Record<CategoryId, number>> = {
    cards: cards.length,
    photos: photoCount,
    ids: docs.length,
    passwords: secretCount,
    bank: bankCount,
  };
  const expiring = useMemo(
    () =>
      cards
        .filter((c) => {
          const s = expiryStatus(c.data.expiry);
          return s === 'soon' || s === 'expired';
        })
        .slice(0, 3),
    [cards],
  );
  const expiringDocs = useMemo(
    () =>
      docs
        .filter((d) => {
          const s = docExpiry(d.data).state;
          return s === 'soon' || s === 'expired';
        })
        .slice(0, 3),
    [docs],
  );

  // Pair categories into rows of two for the grid.
  const rows = useMemo(() => {
    const out: (typeof CATEGORY_LIST)[] = [];
    for (let i = 0; i < CATEGORY_LIST.length; i += 2) out.push(CATEGORY_LIST.slice(i, i + 2));
    return out;
  }, []);

  return (
    <Screen withTabBar>
      <FadeIn index={0}>
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <HushMark size={38} />
            <View>
              <Text variant="caption" tone="muted">
                {t(greetingKey)}
              </Text>
              <Text variant="headline">{t('common.appName')}</Text>
            </View>
          </View>
          <IconButton icon={Lock} accessibilityLabel={t('security.lockNow')} onPress={lock} />
        </View>
      </FadeIn>

      <FadeIn index={1} style={styles.block}>
        <VaultStatusHero />
      </FadeIn>

      <FadeIn index={2} style={styles.block}>
        <SearchBar placeholder={t('home.searchPlaceholder')} />
      </FadeIn>

      <FadeIn index={3} style={styles.block}>
        <SectionHeader title={t('home.quickActions')} />
        <QuickActions />
      </FadeIn>

      <FadeIn index={4} style={styles.block}>
        <SectionHeader title={t('home.yourVault')} />
        <View style={styles.grid}>
          {rows.map((row, i) => (
            <View key={i} style={styles.gridRow}>
              {row.map((c) => (
                <CategoryTile key={c.id} category={c} count={counts[c.id] ?? 0} wide={row.length === 1} />
              ))}
            </View>
          ))}
        </View>
      </FadeIn>

      <FadeIn index={5} style={styles.block}>
        <SectionHeader title={t('home.expiringSoon')} />
        {expiring.length === 0 && expiringDocs.length === 0 ? (
          <GlassCard style={styles.expiring}>
            <GradientIcon icon={CalendarClock} gradient="mint" size={44} />
            <View style={styles.flex}>
              <Text variant="bodyStrong">{t('home.expiringEmptyTitle')}</Text>
              <Text variant="caption" tone="muted">
                {t('home.expiringEmptyBody')}
              </Text>
            </View>
          </GlassCard>
        ) : (
          <GlassCard padding={0} style={styles.expiringList}>
            {expiring.map((c, i) => {
              const info = expiryLabel(c.data);
              return (
                <PressableScale
                  key={c.id}
                  onPress={() => router.push({ pathname: '/cards/[id]', params: { id: c.id } })}
                  scaleTo={0.98}
                  accessibilityLabel={cardTitle(c.data, t('cards.title'))}
                  style={[styles.expiringRow, i > 0 && styles.rowDivider]}
                >
                  <CardSurface width={52} theme={c.data.theme} />
                  <View style={styles.flex}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {cardTitle(c.data, t('cards.title'))} •• {lastFour(c.data.number)}
                    </Text>
                    <Text variant="caption" tone={info?.status === 'expired' ? 'danger' : 'muted'}>
                      {info?.label}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={colors.textFaint} strokeWidth={2.2} />
                </PressableScale>
              );
            })}
            {expiringDocs.map((d, i) => {
              const info = docLabel(d.data);
              const name = d.data.title || t(`docs.templates.${d.data.template}.name` as 'docs.templates.custom.name');
              return (
                <PressableScale
                  key={d.id}
                  onPress={() => router.push({ pathname: '/docs/[id]', params: { id: d.id } })}
                  scaleTo={0.98}
                  accessibilityLabel={name}
                  style={[styles.expiringRow, (i > 0 || expiring.length > 0) && styles.rowDivider]}
                >
                  <TemplateBadge template={d.data.template} size={40} />
                  <View style={styles.flex}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {name}
                    </Text>
                    <Text variant="caption" tone={info?.state === 'expired' ? 'danger' : 'muted'}>
                      {info?.label}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={colors.textFaint} strokeWidth={2.2} />
                </PressableScale>
              );
            })}
          </GlassCard>
        )}
      </FadeIn>

      <FadeIn index={6} style={styles.block}>
        <GlassCard variant="subtle" elevated={false} style={styles.tip}>
          <Sparkles size={18} color="#1D84D4" strokeWidth={2.2} />
          <Text variant="caption" tone="secondary" style={styles.flex}>
            <Text variant="caption" tone="accent" style={styles.tipLabel}>
              {t('home.tipTitle')}
              {'  '}
            </Text>
            {t('home.tipBody')}
          </Text>
        </GlassCard>
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xl,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  block: { marginBottom: spacing.xxl },
  grid: { gap: spacing.md },
  gridRow: { flexDirection: 'row', gap: spacing.md },
  expiring: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  expiringList: { overflow: 'hidden' },
  expiringRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.lg },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairlineStrong },
  flex: { flex: 1 },
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.lg },
  tipLabel: { fontFamily: 'PlusJakartaSans_700Bold' },
});
