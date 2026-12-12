import { useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Extrapolation,
  FadeInRight,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { heroInFlight } from '@/components/motion/Hero';
import { layout, spacing, type World } from '@/theme';
import { springs } from '@/theme/motion';

import { AuroraBackground } from './AuroraBackground';
import { BAR_ROW, CollapsingBar } from './CollapsingBar';
import { FadeIn } from './FadeIn';
import { Text } from './Text';

export interface ScreenProps {
  title?: string;
  subtitle?: string;
  /** Element rendered at the top-right of the header. */
  headerRight?: ReactNode;
  /** Shows a back button. */
  back?: boolean;
  /** Leave room for the floating tab bar. */
  withTabBar?: boolean;
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** The section this page belongs to: tints its background light. */
  world?: World;
  children: ReactNode;
}

export function Screen({
  title,
  subtitle,
  headerRight,
  back,
  withTabBar = false,
  scroll = true,
  contentStyle,
  world,
  children,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const top = insets.top + spacing.md;
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });
  // Where the big title ends, measured from the top of the page's content.
  const titleH = useSharedValue(0);
  const rowY = useSharedValue(0);
  // 0 while the big title is in view, 1 once it has slid under the bar.
  const progress = useDerivedValue(() => {
    if (titleH.get() === 0) return 0;
    const end = rowY.get() + titleH.get() - BAR_ROW - spacing.sm;
    return interpolate(scrollY.get(), [end - 28, end], [0, 1], Extrapolation.CLAMP);
  });
  // The big title drifts up a little slower than the page, fades as the small
  // one appears, and stretches slightly when pulled down.
  const parallax = useAnimatedStyle(() => {
    const y = scrollY.get();
    return {
      opacity: interpolate(progress.get(), [0, 0.9], [1, 0], Extrapolation.CLAMP),
      transform: [
        { translateY: interpolate(y, [-120, 0, 160], [-30, 0, 56], Extrapolation.CLAMP) },
        { scale: interpolate(y, [-160, 0], [1.08, 1], Extrapolation.CLAMP) },
      ],
    };
  });
  const bottomPad =
    (withTabBar ? layout.tabBarHeight + layout.tabBarBottomGap + spacing.xxl : spacing.xxxl) + insets.bottom;

  const header =
    title || back || headerRight ? (
      <FadeIn index={0}>
        <View style={styles.header}>
          {/* The back button itself sits in the bar above, so it never scrolls away. */}
          {back ? (
            <View style={styles.backSpace} />
          ) : title ? (
            // Room for the bar's small title, as iOS keeps above a large title.
            <View style={styles.barSpace} />
          ) : null}
          <Animated.View
            style={[styles.headerRow, parallax]}
            onLayout={(e) => {
              if (e.nativeEvent.layout.height > 0) rowY.set(e.nativeEvent.layout.y);
            }}
          >
            <View style={styles.headerText}>
              {title ? (
                <Text
                  variant="display"
                  accessibilityRole="header"
                  onLayout={(e) => {
                    const { y, height } = e.nativeEvent.layout;
                    if (height > 0) titleH.set(y + height);
                  }}
                >
                  {title}
                </Text>
              ) : null}
              {subtitle ? (
                <Text variant="callout" tone="secondary" style={styles.subtitle}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {headerRight}
          </Animated.View>
        </View>
      </FadeIn>
    ) : null;

  // On phones the stack slides pages in. The web stack just swaps them, so a
  // pushed page there drifts in from the right instead (unless a card or tile
  // is already flying it open).
  const [enter] = useState(() => (Platform.OS === 'web' && back && !heroInFlight() ? pageIn : undefined));

  const body = (
    <Animated.View entering={enter} style={[styles.content, contentStyle]}>
      {header}
      {children}
    </Animated.View>
  );

  return (
    <View style={styles.root}>
      <AuroraBackground world={world} />
      {scroll ? (
        <Animated.ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{ paddingTop: top, paddingBottom: bottomPad }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="never"
        >
          {body}
        </Animated.ScrollView>
      ) : (
        <View style={{ flex: 1, paddingTop: top, paddingBottom: bottomPad }}>{body}</View>
      )}
      {title || back ? <CollapsingBar title={title} back={back} progress={progress} top={top} /> : null}
    </View>
  );
}

const pageIn = FadeInRight.springify(springs.fluid.duration).dampingRatio(springs.fluid.dampingRatio);

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.gutter,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  header: { marginBottom: spacing.xxl, gap: spacing.lg },
  backSpace: { height: BAR_ROW },
  barSpace: { height: BAR_ROW + spacing.sm - spacing.lg },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    transformOrigin: 'left bottom',
  },
  headerText: { flex: 1 },
  subtitle: { marginTop: spacing.xs },
});
