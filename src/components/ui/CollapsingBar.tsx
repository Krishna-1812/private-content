import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

import { colors, isDark, layout, spacing } from '@/theme';

import { IconButton } from './IconButton';
import { Text } from './Text';

/** Height of the bar's row (the back button is 44). */
export const BAR_ROW = 44;

const WEB = Platform.OS === 'web';
const FILL = isDark ? 'rgba(24,22,20,' : 'rgba(250,249,246,';
const FILL_MAX = isDark ? 0.55 : 0.5;
const AnimatedBlur = Animated.createAnimatedComponent(BlurView);

/**
 * The top bar of a page, like iOS large titles. It is clear over the big
 * title; as the page scrolls the title folds into a small one in the middle
 * of the bar and the bar turns to frosted glass with a hairline under it.
 * The back button lives here, so it never scrolls away.
 */
export function CollapsingBar({
  title,
  back,
  right,
  progress,
  top,
}: {
  title?: string;
  back?: boolean;
  /** Small actions that stay in the bar (optional). */
  right?: ReactNode;
  /** 0 = expanded (big title showing), 1 = collapsed. */
  progress: SharedValue<number>;
  /** Safe-area top plus the page's own top gap. */
  top: number;
}) {
  const glass = useAnimatedStyle(() => {
    const p = progress.get();
    return WEB
      ? {
          backgroundColor: `${FILL}${(p * FILL_MAX).toFixed(3)})`,
          // Animate the blur itself: a faded parent would cut the blur off on the web.
          backdropFilter: `blur(${(p * 22).toFixed(1)}px) saturate(${100 + Math.round(p * 80)}%)`,
        }
      : { opacity: p };
  });
  const hairline = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const small = useAnimatedStyle(() => {
    const p = progress.get();
    return {
      opacity: interpolate(p, [0.55, 1], [0, 1], Extrapolation.CLAMP),
      transform: [{ translateY: interpolate(p, [0.4, 1], [8, 0], Extrapolation.CLAMP) }],
    };
  });

  return (
    <View pointerEvents="box-none" style={[styles.bar, { height: top + BAR_ROW + spacing.sm }]}>
      {WEB ? (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, glass]} />
      ) : (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, glass]}>
          <AnimatedBlur
            intensity={isDark ? 50 : 40}
            tint={isDark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      )}
      <Animated.View pointerEvents="none" style={[styles.hairline, hairline]} />
      <View pointerEvents="box-none" style={[styles.row, { marginTop: top }]}>
        {back ? (
          <IconButton
            icon={ChevronLeft}
            accessibilityLabel="Back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
        ) : (
          <View style={styles.side} />
        )}
        <Animated.View pointerEvents="none" style={[styles.titleWrap, small]}>
          {title ? (
            <Text variant="bodyStrong" numberOfLines={1} align="center">
              {title}
            </Text>
          ) : null}
        </Animated.View>
        <View style={styles.side}>{right}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 },
  hairline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.hairlineStrong,
  },
  row: {
    height: BAR_ROW,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.gutter,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  side: { width: BAR_ROW, alignItems: 'flex-end' },
  titleWrap: { flex: 1 },
});
