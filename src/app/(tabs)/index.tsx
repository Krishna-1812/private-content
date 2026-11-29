import { router } from 'expo-router';
import {
  CalendarClock,
  ChevronRight,
  HardDriveDownload,
  Lock,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { BrandMark } from '@/components/brand/BrandLogo';
import { CategoryTile } from '@/components/home/CategoryTile';
import { QuickActions } from '@/components/home/QuickActions';
import { VaultStatusHero } from '@/components/home/VaultStatusHero';
import { EntryIcon } from '@/components/search/EntryIcon';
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
import { isBankItem } from '@/features/bank/model';
import { isCardItem } from '@/features/cards/model';
import { isDocItem } from '@/features/docs/model';
import { isContactItem, isMedicalItem } from '@/features/medical/model';
import { isNoteItem } from '@/features/notes/model';
import { isSecretItem } from '@/features/passwords/model';
import { isPhotoItem, isTrashed } from '@/features/photos/model';
import { daysSince } from '@/features/backup/when';
import { useSession } from '@/features/security/session';
import { CATEGORY_LIST, type CategoryId } from '@/features/vault/categories';
import { expiringSoon, type ExpiringEntry } from '@/features/vault/expiring';
import { useItems } from '@/features/vault/items';
import { useRecents } from '@/features/vault/recents';
import type { SearchEntry } from '@/features/vault/search';
import { useSearchIndex } from '@/features/vault/useSearchIndex';
import { greetingKeyForHour } from '@/lib/greeting';
import { colors, fonts, radii, shadows, spacing } from '@/theme';

function FavoriteTile({ e }: { e: SearchEntry }) {
  return (
    <PressableScale
      onPress={() => {
        useRecents.getState().record(e.id);
        router.push(e.href as never);
      }}
      scaleTo={0.94}
      accessibilityLabel={e.title}
      style={styles.fav}
    >
      <EntryIcon entry={e} size={44} />
      <Text variant="label" numberOfLines={1} style={styles.favTitle}>
        {e.title}
      </Text>
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {e.subtitle}
      </Text>
    </PressableScale>
  );
}

export default function HomeScreen() {
  const { t } = useTranslation();
  const lock = useSession((s) => s.lock);
  const alert = useSession((s) => s.alert);
  const setAlert = useSession((s) => s.setAlert);
  const lastBackupAt = useSession((s) => s.prefs.lastBackupAt);
  const greetingKey = useMemo(() => greetingKeyForHour(new Date().getHours()), []);
  const items = useItems((s) => s.items);
  const entries = useSearchIndex();
  const recentIds = useRecents((s) => s.ids);

  const counts = useMemo(() => {
    const c: Partial<Record<CategoryId, number>> = {};
    const bump = (k: CategoryId) => (c[k] = (c[k] ?? 0) + 1);
    for (const i of items) {
      if (isCardItem(i)) bump('cards');
      else if (isPhotoItem(i)) !isTrashed(i) && bump('photos');
      else if (isDocItem(i)) bump('ids');
      else if (isSecretItem(i)) bump('passwords');
      else if (isBankItem(i)) bump('bank');
      else if (isNoteItem(i)) bump('notes');
      else if (isMedicalItem(i) || isContactItem(i)) bump('medical');
    }
    return c;
  }, [items]);

  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const favorites = useMemo(
    () => entries.filter((e) => e.favorite && e.meta.kind !== 'note').slice(0, 10),
    [entries],
  );
  const recents = recentIds
    .map((id) => byId.get(id))
    .filter((e): e is SearchEntry => !!e)
    .slice(0, 4);
  const expiring = useMemo(() => expiringSoon(items, (k) => t(k as never) as string).slice(0, 5), [items, t]);

  const rows = useMemo(() => {
    const out: (typeof CATEGORY_LIST)[] = [];
    for (let i = 0; i < CATEGORY_LIST.length; i += 2) out.push(CATEGORY_LIST.slice(i, i + 2));
    return out;
  }, []);

  const backupDays = lastBackupAt ? daysSince(lastBackupAt) : null;
  // Nudge once there's something worth keeping and no backup in the last 30 days.
  const nudgeBackup = items.length >= 3 && (backupDays === null || backupDays > 30);

  const expiryText = (e: ExpiringEntry) =>
    e.days < 0
      ? t('home.expiredAgo', { count: -e.days })
      : e.days === 0
        ? t('home.expiresToday')
        : t('home.expiresIn', { count: e.days });

  return (
    <Screen withTabBar>
      <FadeIn index={0}>
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <BrandMark size={38} />
            <View>
              <Text variant="caption" tone="muted">
                {t(greetingKey)}
              </Text>
              <Text variant="headline" style={styles.brandName}>
                {t('common.appName')}
              </Text>
            </View>
          </View>
          <IconButton icon={Lock} accessibilityLabel={t('security.lockNow')} onPress={lock} />
        </View>
      </FadeIn>

      {alert && (
        <FadeIn index={1} style={styles.block}>
          <View style={styles.alert} accessibilityRole="alert">
            <View style={styles.alertIcon}>
              <ShieldAlert size={20} color={colors.danger} strokeWidth={2.4} />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong">{t('stealth.alertTitle', { count: alert.failedAttempts })}</Text>
              <Text variant="caption" tone="secondary">
                {t('stealth.alertBody')}
              </Text>
              <Pressable
                onPress={() => {
                  setAlert(null);
                  router.push('/security/activity');
                }}
                accessibilityRole="link"
                hitSlop={8}
              >
                <Text variant="label" tone="danger" style={styles.alertLink}>
                  {t('stealth.alertSee')} →
                </Text>
              </Pressable>
            </View>
            <IconButton
              icon={X}
              size={32}
              accessibilityLabel={t('stealth.alertDismiss')}
              onPress={() => setAlert(null)}
            />
          </View>
        </FadeIn>
      )}

      <FadeIn index={1} style={styles.block}>
        <VaultStatusHero />
      </FadeIn>

      <FadeIn index={2} style={styles.block}>
        <Pressable
          onPress={() => router.push('/search')}
          accessibilityRole="search"
          accessibilityLabel={t('search.placeholder')}
        >
          <View pointerEvents="none">
            <SearchBar placeholder={t('home.searchPlaceholder')} editable={false} />
          </View>
        </Pressable>
      </FadeIn>

      {nudgeBackup && (
        <FadeIn index={3} style={styles.block}>
          <PressableScale
            onPress={() => router.push('/backup')}
            scaleTo={0.98}
            accessibilityRole="button"
            accessibilityLabel={t('backup.nudgeTitle')}
            style={styles.nudge}
          >
            <GradientIcon icon={HardDriveDownload} gradient="mint" size={44} />
            <View style={styles.flex}>
              <Text variant="bodyStrong">{t('backup.nudgeTitle')}</Text>
              <Text variant="caption" tone="secondary">
                {backupDays === null
                  ? t('backup.nudgeBodyNever')
                  : t('backup.nudgeBodyOld', { count: backupDays })}
              </Text>
            </View>
            <View style={styles.nudgeCta}>
              <Text variant="label" style={styles.nudgeCtaText}>
                {t('backup.nudgeCta')}
              </Text>
            </View>
          </PressableScale>
        </FadeIn>
      )}

      <FadeIn index={3} style={styles.block}>
        <SectionHeader title={t('home.quickActions')} />
        <QuickActions />
      </FadeIn>

      {favorites.length > 0 && (
        <FadeIn index={4} style={styles.block}>
          <SectionHeader title={t('home.favorites')} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.favs}
            style={styles.favScroll}
          >
            {favorites.map((e) => (
              <FavoriteTile key={e.id} e={e} />
            ))}
          </ScrollView>
        </FadeIn>
      )}

      {recents.length > 0 && (
        <FadeIn index={5} style={styles.block}>
          <SectionHeader
            title={t('home.recents')}
            actionLabel={t('common.seeAll')}
            onAction={() => router.push('/search')}
          />
          <GlassCard padding={0} style={styles.listCard}>
            {recents.map((e, i) => (
              <PressableScale
                key={e.id}
                onPress={() => {
                  useRecents.getState().record(e.id);
                  router.push(e.href as never);
                }}
                scaleTo={0.98}
                accessibilityLabel={e.title}
                style={[styles.listRow, i > 0 && styles.rowDivider]}
              >
                <EntryIcon entry={e} size={38} />
                <View style={styles.flex}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {e.title}
                  </Text>
                  <Text variant="caption" tone="muted" numberOfLines={1}>
                    {e.subtitle}
                  </Text>
                </View>
                <ChevronRight size={18} color={colors.textFaint} strokeWidth={2.2} />
              </PressableScale>
            ))}
          </GlassCard>
        </FadeIn>
      )}

      <FadeIn index={6} style={styles.block}>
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

      <FadeIn index={7} style={styles.block}>
        <SectionHeader title={t('home.expiringSoon')} />
        {expiring.length === 0 ? (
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
          <GlassCard padding={0} style={styles.listCard}>
            {expiring.map((e, i) => (
              <PressableScale
                key={e.id}
                onPress={() => router.push(e.href as never)}
                scaleTo={0.98}
                accessibilityLabel={`${e.title}, ${expiryText(e)}`}
                style={[styles.listRow, i > 0 && styles.rowDivider]}
              >
                <EntryIcon
                  entry={{
                    title: e.title,
                    meta: { kind: e.kind === 'licence' ? 'secret' : e.kind, extra: e.extra },
                  }}
                  size={38}
                />
                <View style={styles.flex}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {e.title}
                  </Text>
                  <Text variant="caption" tone={e.state === 'expired' ? 'danger' : 'muted'}>
                    {expiryText(e)}
                  </Text>
                </View>
                <View style={[styles.daysPill, e.state === 'expired' ? styles.pillRed : styles.pillAmber]}>
                  <Text
                    style={[styles.daysText, { color: e.state === 'expired' ? colors.danger : '#94672C' }]}
                  >
                    {e.days < 0 ? '!' : `${e.days}d`}
                  </Text>
                </View>
              </PressableScale>
            ))}
          </GlassCard>
        )}
      </FadeIn>

      <FadeIn index={8} style={styles.block}>
        <GlassCard variant="subtle" elevated={false} style={styles.tip}>
          <Sparkles size={18} color="#2F5143" strokeWidth={2.2} />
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
  brandName: { fontFamily: fonts.displayHeavy, fontSize: 21, lineHeight: 25, letterSpacing: -0.5 },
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
  favScroll: { marginHorizontal: -spacing.gutter },
  favs: { paddingHorizontal: spacing.gutter, gap: spacing.md, paddingVertical: spacing.xs },
  fav: {
    width: 128,
    padding: spacing.md,
    gap: 4,
    borderRadius: radii.lg,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.xs,
  },
  favTitle: { marginTop: spacing.xs },
  expiring: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  listCard: { overflow: 'hidden' },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairlineStrong },
  daysPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  pillAmber: { backgroundColor: 'rgba(184,128,58,0.16)' },
  pillRed: { backgroundColor: colors.dangerSoft },
  daysText: { fontFamily: fonts.bold, fontSize: 12 },
  flex: { flex: 1 },
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.lg },
  tipLabel: { fontFamily: fonts.bold },
  alert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: '#FFF4F5',
    borderWidth: 1,
    borderColor: 'rgba(181,82,74,0.28)',
    boxShadow: '0px 10px 26px rgba(181,82,74, 0.16)',
  },
  alertIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertLink: { marginTop: spacing.sm },
  nudge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.sm,
  },
  nudgeCta: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radii.pill,
    backgroundColor: '#D6F7EC',
  },
  nudgeCtaText: { color: '#0E8C6C', fontFamily: fonts.bold },
});
