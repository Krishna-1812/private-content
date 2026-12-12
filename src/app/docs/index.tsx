import { router } from 'expo-router';
import { AlertTriangle, ChevronRight, Plus, ScanLine, ShieldCheck } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { LivingItem, Swap } from '@/components/motion/Living';
import { useHeroReturn } from '@/components/motion/Hero';
import { DocHero } from '@/components/docs/DocHero';
import { DocRow } from '@/components/docs/DocRow';
import { TemplateBadge } from '@/components/docs/TemplateBadge';
import { useDocExpiryLabel } from '@/components/docs/useDocExpiry';
import {
  Button,
  FadeIn,
  GlassCard,
  IconButton,
  PressableScale,
  Screen,
  SearchBar,
  Text,
} from '@/components/ui';
import { prefersIndia } from '@/features/docs/locale';
import { docExpiry, docSearchText, emptyDoc, selectDocs, type DocData } from '@/features/docs/model';
import { DOC_GROUPS, getTemplate } from '@/features/docs/templates';
import { useItems } from '@/features/vault/items';
import { colors, layout, spacing } from '@/theme';
import { useSessionCloud } from '@/features/cloud/sync';
import { glassFace } from '@/components/glass/ClearGlass';

const POPULAR_IN = ['aadhaar', 'pan', 'passport', 'driving_licence', 'vehicle_rc', 'health_insurance'];
const POPULAR = [
  'passport',
  'driving_licence',
  'national_id',
  'health_insurance',
  'vehicle_insurance',
  'warranty',
];

const SAMPLE: DocData[] = [
  { ...emptyDoc('passport'), fields: { number: 'K8204517', name: 'Anaya Sharma', expiryDate: '2033-04-12' } },
  { ...emptyDoc('aadhaar'), fields: { number: '4825 1196 3307', name: 'Anaya Sharma' } },
  {
    ...emptyDoc('driving_licence'),
    fields: { number: 'MH1420190034567', name: 'Anaya Sharma', expiryDate: '2039-08-02' },
  },
];

function EmptyDocs({ width }: { width: number }) {
  const { t } = useTranslation();
  const popular = prefersIndia() ? POPULAR_IN : POPULAR;
  const cardW = width * 0.72;
  return (
    <>
      <FadeIn index={1}>
        <View style={{ height: cardW / 1.586 + 70, alignItems: 'center' }}>
          {SAMPLE.map((d, i) => (
            <Animated.View
              key={d.template}
              entering={FadeInDown.delay(120 + i * 90)
                .springify()
                .damping(16)}
              style={{
                position: 'absolute',
                top: 10 + i * 26,
                transform: [{ rotate: `${[-8, 5, -1][i]}deg` }, { translateX: [-26, 24, 0][i]! }],
              }}
            >
              <DocHero data={d} width={cardW} />
            </Animated.View>
          ))}
        </View>
      </FadeIn>
      <FadeIn index={2} style={styles.copy}>
        <Text variant="title" align="center">
          {t('docs.emptyTitle')}
        </Text>
        <Text variant="body" tone="secondary" align="center" style={styles.body}>
          {t('docs.emptyBody')}
        </Text>
        <Button
          label={t('docs.scan')}
          icon={ScanLine}
          onPress={() => router.push('/docs/new?scan=1')}
          style={styles.cta}
        />
        <Button
          label={t('docs.add')}
          icon={Plus}
          variant="secondary"
          onPress={() => router.push('/docs/new')}
          style={[styles.cta, styles.ctaSecond]}
        />
      </FadeIn>
      <FadeIn index={3}>
        <Text variant="overline" tone="muted" style={styles.popularTitle}>
          {t('docs.popular')}
        </Text>
        <View style={styles.popular}>
          {popular.map((id) => (
            <PressableScale
              key={id}
              onPress={() => router.push({ pathname: '/docs/edit', params: { template: id } })}
              scaleTo={0.95}
              accessibilityLabel={t(`docs.templates.${id}.name` as 'docs.templates.custom.name')}
              style={styles.popularItem}
            >
              <TemplateBadge template={id} size={40} />
              <Text variant="label" numberOfLines={1} style={styles.flex}>
                {t(`docs.templates.${id}.name` as 'docs.templates.custom.name')}
              </Text>
            </PressableScale>
          ))}
        </View>
      </FadeIn>
    </>
  );
}

export default function DocsScreen() {
  const { t } = useTranslation();
  // Opened from its Home tile: going back shrinks this page into the tile.
  useHeroReturn('tile-ids');
  const cloudOn = !!useSessionCloud();
  const { width } = useWindowDimensions();
  const inner = Math.min(width, layout.maxContentWidth) - spacing.gutter * 2;
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const docs = useMemo(() => selectDocs(items), [items]);
  const [query, setQuery] = useState('');
  const expiryLabel = useDocExpiryLabel();

  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      q
        ? docs.filter((d) =>
            docSearchText(
              d,
              t(`docs.templates.${d.data.template}.name` as 'docs.templates.custom.name'),
            ).includes(q),
          )
        : docs,
    [docs, q, t],
  );
  const attention = docs.filter((d) => {
    const s = docExpiry(d.data).state;
    return s === 'expired' || s === 'soon';
  });

  const open = (id: string) => router.push({ pathname: '/docs/[id]', params: { id } });

  const headerRight = (
    <View style={styles.headerActions}>
      <IconButton
        icon={ScanLine}
        accessibilityLabel={t('docs.scan')}
        onPress={() => router.push('/docs/new?scan=1')}
      />
      <IconButton icon={Plus} accessibilityLabel={t('docs.add')} onPress={() => router.push('/docs/new')} />
    </View>
  );

  return (
    <Screen
      world="ids"
      back
      title={t('docs.title')}
      subtitle={docs.length ? t('docs.count', { count: docs.length }) : t('docs.subtitle')}
      headerRight={headerRight}
    >
      {status !== 'ready' ? null : docs.length === 0 ? (
        <EmptyDocs width={inner} />
      ) : (
        <>
          <FadeIn index={1} style={styles.block}>
            <SearchBar placeholder={t('docs.search')} value={query} onChangeText={setQuery} />
          </FadeIn>

          {attention.length > 0 && !q && (
            <FadeIn index={2} style={styles.block}>
              <GlassCard variant="strong" padding={0}>
                <View style={styles.attentionHead}>
                  <AlertTriangle size={16} color={colors.warning} strokeWidth={2.4} />
                  <Text variant="label">{t('docs.attentionTitle', { count: attention.length })}</Text>
                </View>
                {attention.slice(0, 3).map((d) => (
                  <PressableScale
                    key={d.id}
                    onPress={() => open(d.id)}
                    scaleTo={0.98}
                    accessibilityLabel={
                      d.data.title ||
                      t(`docs.templates.${d.data.template}.name` as 'docs.templates.custom.name')
                    }
                    style={styles.attentionRow}
                  >
                    <TemplateBadge template={d.data.template} size={30} />
                    <Text variant="bodyStrong" numberOfLines={1} style={styles.flex}>
                      {d.data.title ||
                        t(`docs.templates.${d.data.template}.name` as 'docs.templates.custom.name')}
                    </Text>
                    <Text
                      variant="caption"
                      tone={docExpiry(d.data).state === 'expired' ? 'danger' : 'secondary'}
                    >
                      {expiryLabel(d.data)?.label}
                    </Text>
                    <ChevronRight size={16} color={colors.textFaint} strokeWidth={2.2} />
                  </PressableScale>
                ))}
              </GlassCard>
            </FadeIn>
          )}

          {q && visible.length === 0 ? (
            <Swap key="none">
              <Text variant="callout" tone="muted" align="center" style={styles.none}>
                {t('docs.noResults', { query })}
              </Text>
            </Swap>
          ) : (
            DOC_GROUPS.map((g, gi) => {
              const inGroup = visible.filter((d) => getTemplate(d.data.template).group === g);
              if (!inGroup.length) return null;
              return (
                <FadeIn key={g} index={3 + gi} style={styles.block}>
                  <Text variant="overline" tone="muted" style={styles.groupTitle}>
                    {t(`docs.groups.${g}`)}
                  </Text>
                  <View style={styles.list}>
                    {inGroup.map((d, i) => (
                      <LivingItem key={d.id} index={i}>
                        <DocRow
                          doc={d}
                          onPress={() => open(d.id)}
                          onShare={() => router.push({ pathname: '/share', params: { id: d.id } })}
                        />
                      </LivingItem>
                    ))}
                  </View>
                </FadeIn>
              );
            })
          )}

          <FadeIn index={9} style={styles.note}>
            <ShieldCheck size={14} color={colors.positive} strokeWidth={2.4} />
            <Text variant="caption" tone="muted" align="center">
              {t(cloudOn ? 'docs.privacyNoteCloud' : 'docs.privacyNote')}
            </Text>
          </FadeIn>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerActions: { flexDirection: 'row', gap: spacing.sm },
  block: { marginBottom: spacing.xl },
  copy: { alignItems: 'center' },
  body: { marginTop: spacing.sm, marginBottom: spacing.xxl, maxWidth: 330 },
  cta: { minWidth: 240 },
  ctaSecond: { marginTop: spacing.md },
  popularTitle: { marginTop: spacing.xxxl, marginBottom: spacing.md },
  popular: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  popularItem: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: 18,
    ...glassFace('strong'),
  },
  attentionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    paddingBottom: spacing.sm,
  },
  attentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  groupTitle: { marginBottom: spacing.md },
  list: { gap: spacing.md },
  none: { marginTop: spacing.xxl },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
  },
});
