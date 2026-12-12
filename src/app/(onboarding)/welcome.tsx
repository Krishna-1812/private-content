import { router } from 'expo-router';
import { ChevronRight, Cloud, HardDriveDownload, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  dragFade,
  GlassModal,
  MorphPanel,
  SheetGrip,
  useMorphPresence,
  useSheetDrag,
} from '@/components/glass';
import { Button, FadeIn, GradientIcon, PressableScale, Text, AuroraBackground } from '@/components/ui';
import { InstallHint } from '@/components/web/InstallHint';
import { cloudAvailable } from '@/features/cloud/api';
import { useOnboarding } from '@/features/security/onboarding';
import { haptics } from '@/lib/haptics';
import { colors, fonts, isDark, layout, palette, radii, spacing, type GradientName } from '@/theme';

/**
 * The first screen anyone sees: three cards fanning out, the name, one line,
 * one button. Restoring lives behind a single quiet link.
 */
const CARD_W = 236;
const CARD_H = 150;
const FAN: { color: string; rotate: number; x: number; y: number }[] = [
  { color: palette.slate, rotate: -14, x: -34, y: 14 },
  { color: palette.sage, rotate: -4, x: -18, y: 0 },
  { color: '#1A1916', rotate: 6, x: 0, y: -10 },
];
const FAN_AT = 250;
const STAGGER = 120;

function FanCard({ i }: { i: number }) {
  const reduceMotion = useReducedMotion();
  const card = FAN[i]!;
  const open = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    open.set(withDelay(FAN_AT + i * STAGGER, withSpring(1, { damping: 13, stiffness: 150, mass: 0.9 })));
  }, [i, open, reduceMotion]);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, open.value * 2),
    transform: [
      { translateX: card.x * open.value },
      { translateY: card.y * open.value + (1 - open.value) * 40 },
      { rotate: `${card.rotate * open.value}deg` },
      { scale: 0.86 + open.value * 0.14 },
    ],
  }));
  const front = i === FAN.length - 1;
  return (
    <Animated.View style={[styles.card, { backgroundColor: card.color }, isDark && styles.cardRim, style]}>
      {front ? (
        <>
          <View style={styles.chip}>
            <View style={styles.chipLine} />
            <View style={[styles.chipLine, styles.chipLine2]} />
          </View>
          <Text style={styles.last4}>•• 4242</Text>
        </>
      ) : null}
    </Animated.View>
  );
}

/** The fan, drifting gently once it has opened. */
function CardFan() {
  const reduceMotion = useReducedMotion();
  const drift = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    const landed = FAN_AT + FAN.length * STAGGER + 260;
    drift.set(
      withDelay(
        landed,
        withRepeat(withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }), -1, true),
      ),
    );
    const timer = setTimeout(() => haptics.press(), landed - 160);
    return () => clearTimeout(timer);
  }, [drift, reduceMotion]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: drift.value * -6 }, { rotate: `${drift.value * 1.2}deg` }],
  }));
  return (
    <Animated.View
      style={[styles.fan, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {FAN.map((_, i) => (
        <FanCard key={i} i={i} />
      ))}
    </Animated.View>
  );
}

function RestoreOption({
  icon,
  gradient,
  title,
  hint,
  onPress,
}: {
  icon: LucideIcon;
  gradient: GradientName;
  title: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={styles.option}
    >
      <GradientIcon icon={icon} gradient={gradient} size={44} iconSize={20} />
      <View style={styles.flex}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" tone="muted">
          {hint}
        </Text>
      </View>
      <ChevronRight size={18} color={colors.textFaint} strokeWidth={2.2} />
    </PressableScale>
  );
}

/** "I already have a vault": from a backup file, or from the cloud. */
function RestoreSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const progress = useSharedValue(0);
  const { mounted, anchor, onClosed } = useMorphPresence(visible);
  const { drag, gesture } = useSheetDrag(visible, onClose);
  const backdrop = useAnimatedStyle(() => ({ opacity: Math.min(1, progress.value) * dragFade(drag) }));
  const go = (path: '/restore' | '/restore-cloud') => {
    onClose();
    router.push(path);
  };
  return (
    <GlassModal visible={mounted} onRequestClose={onClose}>
      {mounted && (
        <View style={styles.flex}>
          <Animated.View style={[styles.backdrop, backdrop]}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => {
                haptics.tap();
                onClose();
              }}
              accessibilityLabel={t('common.cancel')}
            />
          </Animated.View>
          <MorphPanel
            open={visible}
            anchor={anchor}
            progress={progress}
            variant="thick"
            radius={radii.xxl + 4}
            onClosed={onClosed}
            drag={drag}
            style={[styles.sheet, { bottom: Math.max(insets.bottom, spacing.sm) }]}
          >
            <SheetGrip gesture={gesture}>
              <Text variant="headline" align="center" style={styles.sheetTitle}>
                {t('onboarding.restoreTitle')}
              </Text>
            </SheetGrip>
            <View style={styles.options}>
              <RestoreOption
                icon={HardDriveDownload}
                gradient="mint"
                title={t('onboarding.restoreBackup')}
                hint={t('onboarding.restoreBackupHint')}
                onPress={() => go('/restore')}
              />
              <RestoreOption
                icon={Cloud}
                gradient="cards"
                title={t('onboarding.restoreCloud')}
                hint={t('onboarding.restoreCloudHint')}
                onPress={() => go('/restore-cloud')}
              />
            </View>
          </MorphPanel>
        </View>
      )}
    </GlassModal>
  );
}

export default function Welcome() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reset = useOnboarding((s) => s.reset);
  const [restoring, setRestoring] = useState(false);
  const cloud = cloudAvailable();

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <View
        style={[
          styles.content,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.lg },
        ]}
      >
        <View style={styles.hero}>
          <CardFan />
          <FadeIn index={6} style={styles.words}>
            <Text style={styles.title} accessibilityRole="header">
              {t('onboarding.welcomeTitle')}
            </Text>
            <Text variant="body" tone="secondary" align="center" style={styles.tagline}>
              {t('onboarding.welcomeTagline')}
            </Text>
          </FadeIn>
        </View>

        <FadeIn index={8} style={styles.actions}>
          <InstallHint />
          <Button
            label={t('onboarding.start')}
            size="lg"
            fullWidth
            onPress={() => {
              reset();
              router.push(cloud ? '/account' : '/create-pin');
            }}
          />
          <Button
            label={t('onboarding.haveVault')}
            variant="ghost"
            fullWidth
            onPress={() => (cloud ? setRestoring(true) : router.push('/restore'))}
          />
        </FadeIn>
      </View>
      <RestoreSheet visible={restoring} onClose={() => setRestoring(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: {
    flex: 1,
    paddingHorizontal: spacing.gutter,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xxxl },
  fan: { width: CARD_W + 40, height: CARD_H + 60, alignItems: 'center', justifyContent: 'center' },
  card: {
    position: 'absolute',
    width: CARD_W,
    height: CARD_H,
    borderRadius: 20,
    boxShadow: isDark ? '0px 22px 44px rgba(0,0,0,0.55)' : '0px 20px 40px rgba(26,25,22,0.24)',
  },
  cardRim: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)' },
  chip: {
    position: 'absolute',
    left: 22,
    top: 26,
    width: 40,
    height: 30,
    borderRadius: 7,
    backgroundColor: '#CDB98F',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  chipLine: { height: 1.5, borderRadius: 1, backgroundColor: 'rgba(26,25,22,0.22)' },
  chipLine2: { width: '60%' },
  last4: {
    position: 'absolute',
    right: 22,
    bottom: 18,
    fontFamily: fonts.semibold,
    fontSize: 14,
    letterSpacing: 2,
    color: 'rgba(242,239,233,0.6)',
  },
  words: { alignItems: 'center', gap: spacing.sm },
  title: {
    fontFamily: fonts.displayHeavy,
    fontSize: 42,
    lineHeight: 46,
    letterSpacing: -1.4,
    color: colors.text,
    textAlign: 'center',
  },
  tagline: { maxWidth: 300 },
  actions: { gap: spacing.xs },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  sheet: {
    position: 'absolute',
    left: spacing.sm,
    right: spacing.sm,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  sheetTitle: { marginVertical: spacing.md },
  options: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
});
