import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Camera, ImagePlus, RotateCcw, Sparkles, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AI_GOLD, AiMark } from '@/components/ai/AiMark';
import { AuroraBackground, Button, FadeIn, GlassCard, IconButton, Text, toast } from '@/components/ui';
import { celebrate } from '@/components/ui/Celebration';
import { useSessionAi } from '@/features/ai/account';
import { smartScan } from '@/features/ai/scan';
import type { AttachmentSource } from '@/features/docs/attachments';
import { useDocDraft } from '@/features/docs/draftStore';
import { localeTag } from '@/features/docs/locale';
import { pickImages, takePhoto } from '@/features/docs/pickers';
import { haptics } from '@/lib/haptics';
import { colors, palette, radii, spacing } from '@/theme';

const PREVIEW_W = 260;
const PREVIEW_H = 172;

const uriOf = (p: AttachmentSource) =>
  'base64' in p ? `data:${p.mime ?? 'image/jpeg'};base64,${p.base64}` : p.uri;

/** A light sweeping down the photo while the AI reads it. */
function ScanSweep({ active }: { active: boolean }) {
  const y = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!active || reduce) return;
    y.set(withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }), -1, true));
    return () => cancelAnimation(y);
  }, [active, reduce, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * (PREVIEW_H - 3) }] }));
  if (!active) return null;
  return <Animated.View pointerEvents="none" style={[styles.sweep, style]} />;
}

/** Smart scan: photograph a document, AI fills in the editor for you to check. */
export default function SmartScanScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const ai = useSessionAi();
  const [pages, setPages] = useState<AttachmentSource[]>([]);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/docs'));

  const add = async (from: 'camera' | 'library') => {
    setError(null);
    try {
      const got = from === 'camera' ? await takePhoto() : ((await pickImages(false))?.[0] ?? null);
      if (got) setPages((p) => [...p, got].slice(0, 2));
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    }
  };

  const read = async () => {
    if (!pages.length) return;
    setReading(true);
    setError(null);
    try {
      const label = (k: string) => t(k as never) as string;
      const draft = await smartScan(pages, label, localeTag());
      useDocDraft.getState().set(pages, draft);
      celebrate({ x: 0.5, y: 0.3 });
      router.replace({ pathname: '/docs/edit', params: { template: draft.template } });
    } catch (e) {
      haptics.warning();
      setError(e instanceof Error ? e.message : String(e));
      setReading(false);
    }
  };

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
        <FadeIn index={0} style={styles.head}>
          <AiMark size={44} />
          <Text variant="display">{t('ai.scan.title')}</Text>
          <Text variant="callout" tone="secondary" align="center">
            {t('ai.scan.cardBody')}
          </Text>
        </FadeIn>

        {!ai ? (
          <FadeIn index={1}>
            <GlassCard variant="strong" padding={spacing.xl} style={styles.card}>
              <Text variant="bodyStrong">{t('ai.needsOn')}</Text>
              <Text variant="callout" tone="secondary">
                {t('ai.offBody')}
              </Text>
              <Button label={t('ai.setUp')} icon={Sparkles} fullWidth onPress={() => router.push('/ai')} />
            </GlassCard>
          </FadeIn>
        ) : (
          <>
            <FadeIn index={1} style={styles.stage}>
              {pages.length ? (
                <View style={styles.stack}>
                  {pages.map((p, i) => (
                    <View
                      key={i}
                      style={[
                        styles.photo,
                        pages.length > 1 && { transform: [{ rotate: i ? '4deg' : '-4deg' }], marginTop: i ? -PREVIEW_H + 22 : 0 },
                      ]}
                    >
                      <Image source={{ uri: uriOf(p) }} style={styles.img} contentFit="cover" cachePolicy="none" />
                      {i === pages.length - 1 ? <ScanSweep active={reading} /> : null}
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.frame}>
                  <View style={[styles.corner, styles.tl]} />
                  <View style={[styles.corner, styles.tr]} />
                  <View style={[styles.corner, styles.bl]} />
                  <View style={[styles.corner, styles.br]} />
                  <Text variant="caption" tone="muted" align="center" style={styles.tip}>
                    {t('ai.scan.tip')}
                  </Text>
                </View>
              )}
            </FadeIn>

            {reading ? (
              <FadeIn index={2} style={styles.status}>
                <Text variant="headline">{t('ai.scan.reading')}</Text>
                <Text variant="caption" tone="muted">
                  {t('ai.scan.readingHint')}
                </Text>
              </FadeIn>
            ) : (
              <FadeIn index={2} style={styles.actions}>
                {error ? (
                  <GlassCard padding={spacing.lg} style={styles.card}>
                    <Text variant="bodyStrong">{t('ai.scan.failed')}</Text>
                    <Text variant="callout" tone="secondary">
                      {error}
                    </Text>
                  </GlassCard>
                ) : null}
                {pages.length ? (
                  <>
                    <Button
                      label={error ? t('ai.scan.again') : t('ai.scan.title')}
                      icon={error ? RotateCcw : Sparkles}
                      size="lg"
                      fullWidth
                      onPress={() => void read()}
                    />
                    {pages.length < 2 ? (
                      <Button
                        label={t('ai.scan.addBack')}
                        icon={Camera}
                        variant="secondary"
                        fullWidth
                        onPress={() => void add('camera')}
                      />
                    ) : null}
                    <Button
                      label={t('common.cancel')}
                      variant="ghost"
                      fullWidth
                      onPress={() => {
                        setPages([]);
                        setError(null);
                      }}
                    />
                  </>
                ) : (
                  <>
                    <Button label={t('ai.scan.take')} icon={Camera} size="lg" fullWidth onPress={() => void add('camera')} />
                    <Button
                      label={t('ai.scan.choose')}
                      icon={ImagePlus}
                      variant="secondary"
                      fullWidth
                      onPress={() => void add('library')}
                    />
                  </>
                )}
                <Text variant="caption" tone="muted" align="center">
                  {t('ai.scan.sends')}
                </Text>
              </FadeIn>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const CORNER = 26;

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { paddingHorizontal: spacing.gutter },
  content: { paddingHorizontal: spacing.gutter, paddingTop: spacing.lg, gap: spacing.xl },
  head: { alignItems: 'center', gap: spacing.sm },
  card: { gap: spacing.md },
  stage: { alignItems: 'center', paddingVertical: spacing.md },
  stack: { alignItems: 'center' },
  photo: {
    width: PREVIEW_W,
    height: PREVIEW_H,
    borderRadius: radii.lg,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: colors.surface,
    backgroundColor: palette.canvasDeep,
  },
  img: { width: '100%', height: '100%' },
  sweep: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 3,
    backgroundColor: AI_GOLD,
    opacity: 0.95,
  },
  frame: {
    width: PREVIEW_W,
    height: PREVIEW_H,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: colors.text },
  tl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 14 },
  tr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 14 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 14 },
  br: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 14 },
  tip: { maxWidth: 200 },
  status: { alignItems: 'center', gap: spacing.xs },
  actions: { gap: spacing.sm },
});
