import { router } from 'expo-router';
import { CloudOff, LockKeyhole, ScanFace, ShieldCheck, type LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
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

import { BrandMark } from '@/components/brand/BrandLogo';
import { AuroraBackground, Button, FadeIn, GlassCard, Text } from '@/components/ui';
import { InstallHint } from '@/components/web/InstallHint';
import { cloudAvailable } from '@/features/cloud/api';
import { useOnboarding } from '@/features/security/onboarding';
import { CATEGORIES, type CategoryId } from '@/features/vault/categories';
import { haptics } from '@/lib/haptics';
import { colors, fonts, layout, radii, spacing, tints } from '@/theme';

const PROMISES: { icon: LucideIcon; n: 1 | 2 | 3; tint: string }[] = [
  { icon: LockKeyhole, n: 1, tint: tints.cards },
  { icon: ScanFace, n: 2, tint: tints.ids },
  { icon: CloudOff, n: 3, tint: tints.bank },
];

/** The intro bento: where each section's tile lands, in a 4×3 grid of 52pt cells. */
const CELL = 52;
const GAP = 8;
const TILES: { id: CategoryId; col: number; row: number; w: number; h: number }[] = [
  { id: 'cards', col: 0, row: 0, w: 2, h: 2 },
  { id: 'photos', col: 2, row: 0, w: 1, h: 1 },
  { id: 'ids', col: 3, row: 0, w: 1, h: 1 },
  { id: 'passwords', col: 2, row: 1, w: 2, h: 1 },
  { id: 'bank', col: 0, row: 2, w: 1, h: 1 },
  { id: 'notes', col: 1, row: 2, w: 2, h: 1 },
  { id: 'medical', col: 3, row: 2, w: 1, h: 1 },
];
const GRID_W = CELL * 4 + GAP * 3;
const GRID_H = CELL * 3 + GAP * 2;
const STAGGER = 110;
const SEAL_AT = 260 + TILES.length * STAGGER + 180;

function IntroTile({ tile, i }: { tile: (typeof TILES)[number]; i: number }) {
  const reduceMotion = useReducedMotion();
  const drop = useSharedValue(reduceMotion ? 1 : 0);
  const bob = useSharedValue(0);
  const def = CATEGORIES[tile.id];
  const Icon = def.icon;

  useEffect(() => {
    if (reduceMotion) return;
    drop.set(withDelay(260 + i * STAGGER, withSpring(1, { damping: 12, stiffness: 170, mass: 0.8 })));
    bob.set(
      withDelay(
        SEAL_AT + 600 + i * 240,
        withRepeat(withTiming(1, { duration: 2600 + i * 180, easing: Easing.inOut(Easing.sin) }), -1, true),
      ),
    );
  }, [bob, drop, i, reduceMotion]);

  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, drop.value * 1.6),
    transform: [
      { translateY: (1 - drop.value) * -70 + bob.value * -3 },
      { scale: 0.6 + drop.value * 0.4 },
      { rotate: `${(1 - drop.value) * (i % 2 ? 14 : -14)}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.tile,
        {
          left: tile.col * (CELL + GAP),
          top: tile.row * (CELL + GAP),
          width: tile.w * CELL + (tile.w - 1) * GAP,
          height: tile.h * CELL + (tile.h - 1) * GAP,
          backgroundColor: tints[tile.id as keyof typeof tints],
        },
        style,
      ]}
    >
      <Icon size={tile.w * tile.h > 1 ? 20 : 17} color={colors.onTint} strokeWidth={2.2} />
      <View pointerEvents="none" style={styles.tileRim} />
    </Animated.View>
  );
}

/** The seal that stamps onto the bento once every tile has landed. */
function Seal() {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(reduceMotion ? 1 : 2.4);
  const opacity = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    opacity.set(withDelay(SEAL_AT, withTiming(1, { duration: 120 })));
    scale.set(withDelay(SEAL_AT, withSpring(1, { damping: 9, stiffness: 260, mass: 0.7 })));
    const timer = setTimeout(() => haptics.press(), SEAL_AT + 140);
    return () => clearTimeout(timer);
  }, [opacity, reduceMotion, scale]);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }, { rotate: '-8deg' }],
  }));
  return (
    <Animated.View style={[styles.seal, style]}>
      <ShieldCheck size={16} color={colors.onInk} strokeWidth={2.4} />
      <Text variant="label" style={styles.sealText}>
        {t('home.sealed')}
      </Text>
    </Animated.View>
  );
}

function IntroBento() {
  return (
    <View style={styles.bento} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {TILES.map((tile, i) => (
        <IntroTile key={tile.id} tile={tile} i={i} />
      ))}
      <Seal />
    </View>
  );
}

export default function Welcome() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reset = useOnboarding((s) => s.reset);

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View>
          <FadeIn index={0} style={styles.brand}>
            <BrandMark size={34} />
            <Text variant="overline" tone="muted">
              {t('onboarding.welcomeTitle')}
            </Text>
          </FadeIn>

          <IntroBento />

          <FadeIn index={9}>
            <Text style={styles.title} accessibilityRole="header">
              {t('onboarding.welcomeTagline')}
            </Text>
          </FadeIn>

          <FadeIn index={11}>
            <GlassCard padding={spacing.lg} radius={radii.xl} style={styles.promises}>
              {PROMISES.map((p) => {
                const Icon = p.icon;
                return (
                  <View key={p.n} style={styles.promise}>
                    <View style={[styles.promiseIcon, { backgroundColor: p.tint }]}>
                      <Icon size={17} color={colors.onTint} strokeWidth={2.3} />
                    </View>
                    <View style={styles.flex}>
                      <Text variant="bodyStrong">{t(`onboarding.promise${p.n}Title`)}</Text>
                      <Text variant="caption" tone="muted">
                        {Platform.OS === 'web' && p.n !== 3
                          ? t(`onboarding.promise${p.n}BodyWeb` as 'onboarding.promise1BodyWeb')
                          : t(`onboarding.promise${p.n}Body`)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </GlassCard>
          </FadeIn>
        </View>

        <FadeIn index={13} style={styles.actions}>
          <InstallHint />
          <Button
            label={t('onboarding.start')}
            size="lg"
            fullWidth
            onPress={() => {
              reset();
              router.push('/create-pin');
            }}
          />
          <Button
            label={t('backup.fromWelcome')}
            variant="ghost"
            fullWidth
            onPress={() => router.push('/restore')}
          />
          {cloudAvailable() ? (
            <Button
              label={t('cloud.restoreButton')}
              variant="ghost"
              fullWidth
              onPress={() => router.push('/restore-cloud')}
            />
          ) : null}
          {Platform.OS === 'web' ? (
            <Text variant="caption" tone="muted" align="center" style={styles.webNotice}>
              {t('onboarding.webNotice')}
            </Text>
          ) : null}
        </FadeIn>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: spacing.xl,
    paddingHorizontal: spacing.gutter,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bento: {
    width: GRID_W,
    height: GRID_H,
    alignSelf: 'center',
    marginTop: spacing.xxl,
    marginBottom: spacing.xxl,
  },
  tile: {
    position: 'absolute',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 8px 18px rgba(26,25,22,0.18)',
  },
  tileRim: {
    ...StyleSheet.absoluteFill,
    borderRadius: 16,
    borderWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.32)',
    borderLeftColor: 'rgba(255,255,255,0.12)',
    borderRightColor: 'rgba(255,255,255,0.12)',
    borderBottomColor: 'rgba(0,0,0,0.12)',
  },
  seal: {
    position: 'absolute',
    left: GRID_W / 2 - 58,
    top: GRID_H / 2 - 20,
    width: 116,
    height: 40,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.ink,
    borderWidth: 3,
    borderColor: colors.background,
    boxShadow: '0px 12px 26px rgba(26,25,22,0.3)',
  },
  sealText: { color: colors.onInk, fontFamily: fonts.bold, letterSpacing: 0.3 },
  title: {
    fontFamily: fonts.displayHeavy,
    fontSize: 38,
    lineHeight: 41,
    letterSpacing: -1.4,
    color: colors.text,
    marginBottom: spacing.xl,
  },
  promises: { gap: spacing.lg },
  promise: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  promiseIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: spacing.xs },
  webNotice: { marginTop: spacing.sm, paddingHorizontal: spacing.md },
});
