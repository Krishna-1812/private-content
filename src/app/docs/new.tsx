import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight, ScanLine, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AiMark } from '@/components/ai/AiMark';
import { TemplateBadge } from '@/components/docs/TemplateBadge';
import {
  AuroraBackground,
  FadeIn,
  GlassCard,
  IconButton,
  PressableScale,
  Text,
  toast,
} from '@/components/ui';
import { cloudAvailable } from '@/features/cloud/api';
import { useDocDraft } from '@/features/docs/draftStore';
import { prefersIndia } from '@/features/docs/locale';
import { scanPages } from '@/features/docs/pickers';
import { DOC_GROUPS, templatesIn } from '@/features/docs/templates';
import { colors, fonts, palette, radii, spacing } from '@/theme';

/** Pick what kind of document to add (after scanning it, if you came from "Scan a document"). */
export default function NewDocScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { scan } = useLocalSearchParams<{ scan?: string }>();
  const pending = useDocDraft((s) => s.pending);
  const started = useRef(false);
  const [scanning, setScanning] = useState(scan === '1');
  const india = prefersIndia();

  useEffect(() => {
    if (scan !== '1' || started.current) return;
    started.current = true;
    void (async () => {
      try {
        const pages = await scanPages();
        if (!pages?.length) {
          router.back();
          return;
        }
        useDocDraft.getState().set(pages);
      } catch (e) {
        toast(e instanceof Error ? e.message : String(e));
        router.back();
      } finally {
        setScanning(false);
      }
    })();
  }, [scan]);

  const close = () => {
    useDocDraft.getState().set(null);
    if (router.canGoBack()) router.back();
    else router.replace('/docs');
  };

  const choose = (template: string) => router.replace({ pathname: '/docs/edit', params: { template } });

  return (
    <View style={styles.root}>
      <AuroraBackground world="ids" />
      <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
        <IconButton icon={X} accessibilityLabel={t('common.close')} onPress={close} />
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}
        showsVerticalScrollIndicator={false}
      >
        <FadeIn index={0}>
          <Text variant="display">{t('docs.add')}</Text>
          <Text variant="callout" tone="secondary" style={styles.sub}>
            {t('docs.subtitle')}
          </Text>
        </FadeIn>

        {pending?.length ? (
          <FadeIn index={1}>
            <GlassCard variant="strong" style={styles.scanned}>
              <ScanLine size={18} color={colors.accentDeep} strokeWidth={2.2} />
              <View style={styles.flex}>
                <Text variant="label">{t('docs.scanned', { count: pending.length })}</Text>
                <Text variant="caption" tone="muted">
                  {t('docs.chooseScanned')}
                </Text>
              </View>
              <View style={styles.thumbs}>
                {pending
                  .slice(0, 3)
                  .map((p, i) =>
                    'base64' in p ? (
                      <Image
                        key={i}
                        source={{ uri: `data:image/jpeg;base64,${p.base64}` }}
                        style={[styles.thumb, { marginLeft: i ? -18 : 0 }]}
                        contentFit="cover"
                        cachePolicy="none"
                      />
                    ) : 'uri' in p && p.kind === 'image' ? (
                      <Image
                        key={i}
                        source={{ uri: p.uri }}
                        style={[styles.thumb, { marginLeft: i ? -18 : 0 }]}
                        contentFit="cover"
                        cachePolicy="none"
                      />
                    ) : null,
                  )}
              </View>
            </GlassCard>
          </FadeIn>
        ) : null}

        {!scanning && !pending?.length && cloudAvailable() ? (
          <FadeIn index={1}>
            <PressableScale
              onPress={() => router.replace('/docs/smart-scan')}
              scaleTo={0.98}
              accessibilityRole="button"
              accessibilityLabel={t('ai.scan.cardTitle')}
              style={styles.smart}
            >
              <AiMark size={42} />
              <View style={styles.flex}>
                <Text variant="bodyStrong">{t('ai.scan.cardTitle')}</Text>
                <Text variant="caption" tone="muted">
                  {t('ai.scan.cardBody')}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.textFaint} strokeWidth={2.2} />
            </PressableScale>
          </FadeIn>
        ) : null}

        {!scanning &&
          DOC_GROUPS.map((g, gi) => (
            <FadeIn key={g} index={2 + gi} style={styles.group}>
              <Text variant="overline" tone="muted" style={styles.groupTitle}>
                {t(`docs.groups.${g}`)}
              </Text>
              <View style={styles.grid}>
                {templatesIn(g, india).map((tpl) => (
                  <PressableScale
                    key={tpl.id}
                    onPress={() => choose(tpl.id)}
                    scaleTo={0.96}
                    accessibilityLabel={t(`docs.templates.${tpl.id}.name` as 'docs.templates.custom.name')}
                    style={styles.tile}
                  >
                    <TemplateBadge template={tpl.id} size={42} />
                    <View style={styles.tileText}>
                      <Text variant="label" numberOfLines={2}>
                        {t(`docs.templates.${tpl.id}.name` as 'docs.templates.custom.name')}
                      </Text>
                      <Text variant="caption" tone="muted" numberOfLines={2}>
                        {t(`docs.templates.${tpl.id}.hint` as 'docs.templates.custom.hint')}
                      </Text>
                    </View>
                    {tpl.region === 'in' && (
                      <View style={styles.flag}>
                        <Text style={styles.flagText}>{t('docs.region.in')}</Text>
                      </View>
                    )}
                  </PressableScale>
                ))}
              </View>
            </FadeIn>
          ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  bar: { paddingHorizontal: spacing.gutter },
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.lg, gap: spacing.lg },
  sub: { marginTop: spacing.xs },
  scanned: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  smart: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  thumbs: { flexDirection: 'row' },
  thumb: {
    width: 44,
    height: 56,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: palette.canvasDeep,
  },
  group: { marginTop: spacing.sm },
  groupTitle: { marginBottom: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    width: '48.8%',
    minHeight: 132,
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radii.lg,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  tileText: { gap: 2 },
  flag: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(184,128,58,0.16)',
  },
  flagText: {
    color: colors.warning,
    fontFamily: fonts.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.3,
  },
});
