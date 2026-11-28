import { LinearGradient } from 'expo-linear-gradient';
import type { LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { gradients, spacing, type GradientName } from '@/theme';

import { Button } from './Button';
import { hexToRgba } from '@/lib/color';

import { GradientIcon } from './GradientIcon';
import { Text } from './Text';

export interface EmptyStateProps {
  icon: LucideIcon;
  gradient?: GradientName;
  title: string;
  body: string;
  ctaLabel?: string;
  onCta?: () => void;
  footnote?: string;
}

/** Floating gradient icon inside softly pulsing halo rings. */
function Illustration({ icon, gradient }: { icon: LucideIcon; gradient: GradientName }) {
  const reduceMotion = useReducedMotion();
  const float = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    float.set(withRepeat(withTiming(1, { duration: 2800, easing: Easing.inOut(Easing.sin) }), -1, true));
    pulse.set(withRepeat(withTiming(1, { duration: 3600, easing: Easing.out(Easing.quad) }), -1, false));
  }, [float, pulse, reduceMotion]);

  const floatStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -8 * float.value }, { rotate: `${-4 + float.value * 8}deg` }],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - pulse.value),
    transform: [{ scale: 0.7 + pulse.value * 0.55 }],
  }));

  const [start, end] = gradients[gradient];
  return (
    <View style={styles.illus}>
      <Animated.View style={[styles.ring, { borderColor: hexToRgba(end, 0.5) }, ringStyle]} />
      <LinearGradient
        colors={[hexToRgba(start, 0.22), hexToRgba(end, 0.08)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.halo}
      />
      <View style={styles.haloInner} />
      <Animated.View style={floatStyle}>
        <GradientIcon icon={icon} gradient={gradient} size={84} radius={28} />
      </Animated.View>
      <View style={[styles.sparkle, { top: 34, right: 46, backgroundColor: start }]} />
      <View style={[styles.sparkleSmall, { bottom: 44, left: 40, backgroundColor: end }]} />
    </View>
  );
}

export function EmptyState({
  icon,
  gradient = 'brand',
  title,
  body,
  ctaLabel,
  onCta,
  footnote,
}: EmptyStateProps) {
  return (
    <View style={styles.wrap}>
      <Illustration icon={icon} gradient={gradient} />
      <Text variant="title" align="center" style={styles.title}>
        {title}
      </Text>
      <Text variant="body" tone="secondary" align="center" style={styles.body}>
        {body}
      </Text>
      {ctaLabel && <Button label={ctaLabel} onPress={onCta} style={styles.cta} />}
      {footnote && (
        <Text variant="caption" tone="muted" align="center" style={styles.footnote}>
          {footnote}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.md },
  illus: {
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  halo: { position: 'absolute', width: 200, height: 200, borderRadius: 100 },
  haloInner: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,1)',
    boxShadow: '0px 16px 40px rgba(29,92,140,0.10)',
  },
  ring: { position: 'absolute', width: 210, height: 210, borderRadius: 105, borderWidth: 1.5 },
  sparkle: { position: 'absolute', width: 10, height: 10, borderRadius: 5, opacity: 0.8 },
  sparkleSmall: { position: 'absolute', width: 7, height: 7, borderRadius: 4, opacity: 0.7 },
  title: { marginBottom: spacing.sm },
  body: { maxWidth: 320, marginBottom: spacing.xxl },
  cta: { minWidth: 220 },
  footnote: { marginTop: spacing.lg, maxWidth: 300 },
});
