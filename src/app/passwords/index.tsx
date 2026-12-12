import { router } from 'expo-router';
import { ChevronRight, Dices, KeyRound, Plus, ShieldAlert, ShieldCheck } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { LivingItem, Swap } from '@/components/motion/Living';
import { useHeroReturn } from '@/components/motion/Hero';
import { ProgressRing } from '@/components/photos/ProgressRing';
import { SecretBadge } from '@/components/passwords/SecretBadge';
import {
  Button,
  ChoiceChip,
  EmptyState,
  FadeIn,
  GlassCard,
  IconButton,
  PressableScale,
  Screen,
  SearchBar,
  Text,
} from '@/components/ui';
import {
  SECRET_KINDS,
  healthScore,
  hostOf,
  passwordInsights,
  secretTitle,
  selectSecrets,
  type SecretItem,
  type SecretKind,
} from '@/features/passwords/model';
import { useItems } from '@/features/vault/items';
import { colors, fonts, radii, shadows, spacing } from '@/theme';
import { KeyringArt } from '@/components/illustrations';
import { glassFace } from '@/components/glass/ClearGlass';

function Row({ s, flagged, onPress }: { s: SecretItem; flagged: boolean; onPress: () => void }) {
  const { t } = useTranslation();
  const d = s.data;
  const title = secretTitle(d) || t(`passwords.kinds.${d.kind}`);
  const sub =
    d.kind === 'login'
      ? [d.username, hostOf(d.url)].filter(Boolean).join(' · ')
      : d.kind === 'codes'
        ? t('passwords.codes.left', { left: d.codes.filter((c) => !c.used).length, total: d.codes.length })
        : d.kind === 'seed'
          ? `${d.words.length} words`
          : t(`passwords.kinds.${d.kind}`);
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      accessibilityLabel={`${title}, ${sub}`}
      style={styles.row}
    >
      <SecretBadge data={d} size={44} />
      <View style={styles.flex}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {title}
        </Text>
        {sub ? (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      {flagged && <ShieldAlert size={16} color={colors.warning} strokeWidth={2.4} />}
      <ChevronRight size={18} color={colors.textFaint} strokeWidth={2.2} />
    </PressableScale>
  );
}

export default function PasswordsScreen() {
  const { t } = useTranslation();
  // Opened from its Home tile: going back shrinks this page into the tile.
  useHeroReturn('tile-passwords');
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const secrets = useMemo(() => selectSecrets(items), [items]);
  const insights = useMemo(() => passwordInsights(secrets), [secrets]);
  const score = useMemo(() => healthScore(secrets, insights), [secrets, insights]);
  const [kind, setKind] = useState<SecretKind | 'all'>('all');
  const [query, setQuery] = useState('');

  const flagged = useMemo(
    () => new Set([...insights.weak, ...insights.reused.flat(), ...insights.breached].map((s) => s.id)),
    [insights],
  );
  const kinds = SECRET_KINDS.filter((k) => secrets.some((s) => s.data.kind === k));
  const active = kind !== 'all' && kinds.includes(kind) ? kind : 'all';
  const q = query.trim().toLowerCase();
  const visible = secrets.filter(
    (s) =>
      (active === 'all' || s.data.kind === active) &&
      (!q || [secretTitle(s.data), s.data.username, hostOf(s.data.url)].join(' ').toLowerCase().includes(q)),
  );
  const issues =
    insights.weak.length + insights.reused.flat().length + insights.breached.length + insights.old.length;

  const headerRight = (
    <View style={styles.headerActions}>
      <IconButton
        icon={Dices}
        accessibilityLabel={t('passwords.generator')}
        onPress={() => router.push('/passwords/generator')}
      />
      <IconButton
        icon={Plus}
        accessibilityLabel={t('passwords.add')}
        onPress={() => router.push('/passwords/new')}
      />
    </View>
  );

  return (
    <Screen
      world="passwords"
      back
      title={t('passwords.title')}
      subtitle={secrets.length ? t('passwords.count', { count: secrets.length }) : t('passwords.subtitle')}
      headerRight={headerRight}
    >
      {status !== 'ready' ? null : secrets.length === 0 ? (
        <FadeIn index={1}>
          <EmptyState
            art={<KeyringArt />}
            icon={KeyRound}
            gradient="passwords"
            title={t('passwords.emptyTitle')}
            body={t('passwords.emptyBody')}
            ctaLabel={t('passwords.emptyCta')}
            onCta={() => router.push('/passwords/new')}
          />
          <Button
            label={t('passwords.generator')}
            icon={Dices}
            variant="ghost"
            onPress={() => router.push('/passwords/generator')}
            style={styles.genBtn}
          />
        </FadeIn>
      ) : (
        <>
          {score !== null && (
            <FadeIn index={1} style={styles.block}>
              <PressableScale
                onPress={() => router.push('/passwords/insights')}
                scaleTo={0.98}
                accessibilityLabel={t('passwords.insights.title')}
              >
                <GlassCard variant="strong" style={styles.health}>
                  <ProgressRing
                    size={64}
                    stroke={7}
                    progress={score / 100}
                    colors={
                      score >= 80
                        ? ['#5F8270', '#4E7F62']
                        : score >= 50
                          ? ['#C9A66B', '#B8803A']
                          : ['#B5524A', '#B5524A']
                    }
                  >
                    <Text style={styles.score}>{score}</Text>
                  </ProgressRing>
                  <View style={styles.flex}>
                    <Text variant="headline">{t('passwords.insights.title')}</Text>
                    <Text variant="caption" tone="muted">
                      {issues === 0
                        ? t('passwords.insights.allGood')
                        : [
                            insights.weak.length &&
                              `${insights.weak.length} ${t('passwords.insights.weak').toLowerCase()}`,
                            insights.reused.flat().length &&
                              `${insights.reused.flat().length} ${t('passwords.insights.reused').toLowerCase()}`,
                            insights.breached.length &&
                              `${insights.breached.length} ${t('passwords.insights.breached').toLowerCase()}`,
                            insights.old.length &&
                              `${insights.old.length} ${t('passwords.insights.old').toLowerCase()}`,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                    </Text>
                  </View>
                  {issues === 0 ? (
                    <ShieldCheck size={20} color={colors.positive} strokeWidth={2.4} />
                  ) : (
                    <ChevronRight size={18} color={colors.textFaint} strokeWidth={2.2} />
                  )}
                </GlassCard>
              </PressableScale>
            </FadeIn>
          )}

          <FadeIn index={2} style={styles.block}>
            <SearchBar placeholder={t('passwords.search')} value={query} onChangeText={setQuery} />
          </FadeIn>

          {kinds.length > 1 && (
            <FadeIn index={3} style={styles.filterWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filters}
              >
                <ChoiceChip
                  label={t('passwords.filterAll')}
                  selected={active === 'all'}
                  onPress={() => setKind('all')}
                />
                {kinds.map((k) => (
                  <ChoiceChip
                    key={k}
                    label={t(`passwords.kindsPlural.${k}`)}
                    selected={active === k}
                    onPress={() => setKind(k)}
                  />
                ))}
              </ScrollView>
            </FadeIn>
          )}

          <FadeIn index={4} style={styles.list}>
            {visible.length === 0 ? (
              <Swap key="none">
                <Text variant="callout" tone="muted" align="center">
                  {t('passwords.noResults', { query })}
                </Text>
              </Swap>
            ) : (
              visible.map((s, i) => (
                <LivingItem key={s.id} index={i}>
                  <Row
                    s={s}
                    flagged={flagged.has(s.id)}
                    onPress={() => router.push({ pathname: '/passwords/[id]', params: { id: s.id } })}
                  />
                </LivingItem>
              ))
            )}
          </FadeIn>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  headerActions: { flexDirection: 'row', gap: spacing.sm },
  genBtn: { alignSelf: 'center' },
  block: { marginBottom: spacing.lg },
  health: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  score: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.text },
  filterWrap: { marginHorizontal: -spacing.gutter, marginBottom: spacing.lg },
  filters: { paddingHorizontal: spacing.gutter, gap: spacing.sm },
  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    ...glassFace('strong', shadows.xs),
  },
});
