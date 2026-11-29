import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Images,
  Lock,
  Settings2,
  ShieldCheck,
  Trash2,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProgressRing } from '@/components/photos/ProgressRing';
import { AuroraBackground, Button, GlassCard, GradientIcon, IconButton, Text } from '@/components/ui';
import { useImport } from '@/features/photos/importer';
import { useItems } from '@/features/vault/items';
import {
  canDeleteOriginals,
  deleteOriginals,
  openAppSettings,
  openPhotosApp,
  type DeleteOriginalsResult,
} from '@/features/photos/originals';
import { colors, palette, radii, shadows, spacing } from '@/theme';

type RemoveState = 'offer' | 'working' | Exclude<DeleteOriginalsResult, 'cancelled'> | 'kept';

function Step({ n, label }: { n: number; label: string }) {
  return (
    <View style={styles.step}>
      <View style={styles.stepNum}>
        <Text variant="label" tone="accent">
          {n}
        </Text>
      </View>
      <Text variant="callout" style={styles.flex}>
        {label}
      </Text>
    </View>
  );
}

function Notice({ icon: Icon, text, tone }: { icon: LucideIcon; text: string; tone: string }) {
  return (
    <View style={styles.notice}>
      <Icon size={16} color={tone} strokeWidth={2.4} />
      <Text variant="caption" tone="secondary" style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

export default function ImportScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const s = useImport();
  const [remove, setRemove] = useState<RemoveState>('offer');
  const [stopping, setStopping] = useState(false);

  const running = s.phase === 'running';
  const items = useItems((st) => st.items);
  const hasVideo = items.some(
    (i) => s.imported.includes(i.id) && (i.data as { kind?: string }).kind === 'video',
  );
  const imported = s.imported.length;
  const progress = s.total ? (s.done + s.failed + s.current) / s.total : 0;
  const offerOriginals = !running && imported > 0 && s.originals.length > 0 && canDeleteOriginals();

  const close = () => {
    if (!running) useImport.getState().reset();
    if (router.canGoBack()) router.back();
    else router.replace('/photos');
  };

  const view = () => {
    const albumId = s.albumId;
    useImport.getState().reset();
    // Returns to the album (or Photos tab) already in the stack instead of stacking a copy.
    if (albumId) router.dismissTo({ pathname: '/photos/album/[id]', params: { id: albumId } });
    else router.dismissTo('/photos');
  };

  const removeOriginals = async () => {
    setRemove('working');
    const result = await deleteOriginals(s.originals);
    setRemove(result === 'cancelled' ? 'offer' : result);
  };

  return (
    <View style={styles.root}>
      <AuroraBackground world="photos" />
      <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
        <IconButton icon={ChevronDown} accessibilityLabel={t('common.close')} onPress={close} />
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxxl }]}
        showsVerticalScrollIndicator={false}
      >
        {running ? (
          <Animated.View entering={FadeIn.duration(300)} style={styles.center}>
            <ProgressRing size={220} stroke={12} progress={progress}>
              <View style={styles.previewWrap}>
                {s.preview ? (
                  <Animated.View
                    key={s.preview.length + s.done}
                    entering={ZoomIn.springify().damping(16)}
                    style={styles.preview}
                  >
                    <Image
                      source={{ uri: s.preview }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                      cachePolicy="none"
                    />
                  </Animated.View>
                ) : (
                  <View style={[styles.preview, styles.previewEmpty]}>
                    <Images size={40} color={colors.textFaint} strokeWidth={1.8} />
                  </View>
                )}
                <View style={styles.lockBadge}>
                  <Lock size={16} color="#FFFFFF" strokeWidth={2.6} />
                </View>
              </View>
            </ProgressRing>
            <Text variant="title" align="center" style={styles.heading}>
              {t('photos.import_flow.title')}
            </Text>
            <Text variant="display" align="center" style={styles.counter}>
              {t('photos.import_flow.progress', {
                done: Math.min(s.done + s.failed + 1, s.total),
                total: s.total,
              })}
            </Text>
            <Text variant="callout" tone="secondary" align="center" style={styles.body}>
              {t('photos.import_flow.keepOpen')}
            </Text>
            <Button
              label={stopping ? t('photos.import_flow.stopping') : t('photos.import_flow.cancel')}
              variant="ghost"
              disabled={stopping}
              onPress={() => {
                setStopping(true);
                useImport.getState().cancel();
              }}
            />
          </Animated.View>
        ) : imported === 0 ? (
          <Animated.View entering={FadeInDown.springify().damping(18)} style={styles.center}>
            <GradientIcon icon={AlertTriangle} gradient="notes" size={84} radius={30} />
            <Text variant="title" align="center" style={styles.heading}>
              {t('photos.import_flow.nothingTitle')}
            </Text>
            <Text variant="callout" tone="secondary" align="center" style={styles.body}>
              {s.stopped ? t('photos.import_flow.stoppedCancelled') : t('photos.import_flow.nothingBody')}
            </Text>
            <Button label={t('photos.import_flow.done')} onPress={close} style={styles.wide} />
          </Animated.View>
        ) : (
          <>
            <Animated.View entering={ZoomIn.springify().damping(14)} style={styles.center}>
              <View style={styles.success}>
                <GradientIcon icon={Check} gradient="mint" size={96} radius={48} glow />
              </View>
              <Text variant="title" align="center" style={styles.heading}>
                {t(hasVideo ? 'photos.import_flow.doneTitleMixed' : 'photos.import_flow.doneTitle', {
                  count: imported,
                })}
              </Text>
              <Text variant="callout" tone="secondary" align="center" style={styles.body}>
                {t('photos.import_flow.doneBody')}
              </Text>
            </Animated.View>

            {s.failed > 0 && (
              <Notice
                icon={AlertTriangle}
                tone={colors.warning}
                text={t('photos.import_flow.failed', { count: s.failed })}
              />
            )}
            {s.stopped && (
              <Notice
                icon={ShieldCheck}
                tone={colors.positive}
                text={
                  s.stopped === 'locked'
                    ? t('photos.import_flow.stoppedLocked')
                    : t('photos.import_flow.stoppedCancelled')
                }
              />
            )}

            {offerOriginals && (remove === 'offer' || remove === 'working') && (
              <Animated.View entering={FadeInDown.delay(250).springify().damping(18)}>
                <GlassCard variant="strong" style={styles.card}>
                  <View style={styles.cardHead}>
                    <GradientIcon icon={Trash2} gradient="medical" size={44} radius={16} />
                    <Text variant="headline" style={styles.flex}>
                      {t('photos.import_flow.removeTitle')}
                    </Text>
                  </View>
                  <Text variant="callout" tone="secondary">
                    {t('photos.import_flow.removeBody', { count: s.originals.length })}
                  </Text>
                  <Button
                    label={t('photos.import_flow.removeCta', { count: s.originals.length })}
                    icon={Trash2}
                    onPress={removeOriginals}
                    loading={remove === 'working'}
                    fullWidth
                  />
                  <Button
                    label={t('photos.import_flow.keep')}
                    variant="ghost"
                    onPress={() => setRemove('kept')}
                    fullWidth
                  />
                  <Text variant="caption" tone="muted" align="center">
                    {t('photos.import_flow.removeNote')}
                  </Text>
                </GlassCard>
              </Animated.View>
            )}

            {remove === 'deleted' && Platform.OS === 'ios' && (
              <Animated.View entering={FadeInDown.springify().damping(18)}>
                <GlassCard variant="strong" style={styles.card}>
                  <View style={styles.cardHead}>
                    <GradientIcon icon={Trash2} gradient="sky" size={44} radius={16} />
                    <Text variant="headline" style={styles.flex}>
                      {t('photos.import_flow.guideTitle')}
                    </Text>
                  </View>
                  <Text variant="callout" tone="secondary">
                    {t('photos.import_flow.guideBody')}
                  </Text>
                  <View style={styles.steps}>
                    <Step n={1} label={t('photos.import_flow.guide1')} />
                    <Step n={2} label={t('photos.import_flow.guide2')} />
                    <Step n={3} label={t('photos.import_flow.guide3')} />
                  </View>
                  <Button
                    label={t('photos.import_flow.openPhotos')}
                    icon={Images}
                    variant="secondary"
                    onPress={() => void openPhotosApp()}
                    fullWidth
                  />
                </GlassCard>
              </Animated.View>
            )}

            {remove === 'denied' && (
              <GlassCard variant="strong" style={styles.card}>
                <Notice icon={AlertTriangle} tone={colors.warning} text={t('photos.import_flow.denied')} />
                <Button
                  label={t('photos.import_flow.openSettings')}
                  icon={Settings2}
                  variant="secondary"
                  onPress={openAppSettings}
                  fullWidth
                />
              </GlassCard>
            )}
            {remove === 'limited' && (
              <Notice icon={AlertTriangle} tone={colors.warning} text={t('photos.import_flow.limited')} />
            )}
            {remove === 'failed' && (
              <Notice
                icon={AlertTriangle}
                tone={colors.warning}
                text={t('photos.import_flow.failedDelete')}
              />
            )}

            <View style={styles.actions}>
              <Button label={t('photos.import_flow.view')} icon={Images} onPress={view} fullWidth />
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  bar: { flexDirection: 'row', paddingHorizontal: spacing.gutter },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.xl,
    gap: spacing.lg,
    maxWidth: 560,
    width: '100%',
    alignSelf: 'center',
  },
  center: { alignItems: 'center' },
  previewWrap: { width: 168, height: 168, alignItems: 'center', justifyContent: 'center' },
  preview: {
    width: 168,
    height: 168,
    borderRadius: 84,
    overflow: 'hidden',
    backgroundColor: palette.canvasDeep,
    borderWidth: 4,
    borderColor: colors.surface,
    boxShadow: shadows.md,
  },
  previewEmpty: { alignItems: 'center', justifyContent: 'center' },
  lockBadge: {
    position: 'absolute',
    bottom: 4,
    right: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.accent,
    borderWidth: 3,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: shadows.glow,
  },
  heading: { marginTop: spacing.xxl },
  counter: { marginTop: spacing.xs, color: colors.accentDeep },
  body: { marginTop: spacing.sm, marginBottom: spacing.xl, maxWidth: 320 },
  wide: { minWidth: 220 },
  success: { marginTop: spacing.xl },
  card: { gap: spacing.md },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  steps: { gap: spacing.sm, marginVertical: spacing.xs },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.glassStrong,
  },
  actions: { marginTop: spacing.sm },
});
