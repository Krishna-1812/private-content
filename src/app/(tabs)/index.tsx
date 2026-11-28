import { CalendarClock, Lock, Sparkles } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { HushMark } from '@/components/brand/HushLogo';
import { CategoryTile } from '@/components/home/CategoryTile';
import { QuickActions } from '@/components/home/QuickActions';
import { VaultStatusHero } from '@/components/home/VaultStatusHero';
import {
  FadeIn,
  GlassCard,
  GradientIcon,
  IconButton,
  Screen,
  SearchBar,
  SectionHeader,
  Text,
} from '@/components/ui';
import { CATEGORY_LIST } from '@/features/vault/categories';
import { useSession } from '@/features/security/session';
import { greetingKeyForHour } from '@/lib/greeting';
import { spacing } from '@/theme';

export default function HomeScreen() {
  const { t } = useTranslation();
  const lock = useSession((s) => s.lock);
  const greetingKey = useMemo(() => greetingKeyForHour(new Date().getHours()), []);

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
                <CategoryTile key={c.id} category={c} wide={row.length === 1} />
              ))}
            </View>
          ))}
        </View>
      </FadeIn>

      <FadeIn index={5} style={styles.block}>
        <SectionHeader title={t('home.expiringSoon')} actionLabel={t('common.seeAll')} />
        <GlassCard style={styles.expiring}>
          <GradientIcon icon={CalendarClock} gradient="mint" size={44} />
          <View style={styles.flex}>
            <Text variant="bodyStrong">{t('home.expiringEmptyTitle')}</Text>
            <Text variant="caption" tone="muted">
              {t('home.expiringEmptyBody')}
            </Text>
          </View>
        </GlassCard>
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
  flex: { flex: 1 },
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.lg },
  tipLabel: { fontFamily: 'PlusJakartaSans_700Bold' },
});
