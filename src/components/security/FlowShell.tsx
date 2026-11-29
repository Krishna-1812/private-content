import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraBackground, IconButton } from '@/components/ui';
import { colors, layout, spacing } from '@/theme';

function Segment({ filled, current }: { filled: boolean; current: boolean }) {
  const reduceMotion = useReducedMotion();
  const fill = useSharedValue(filled && (!current || reduceMotion) ? 1 : 0);
  useEffect(() => {
    if (filled && current && !reduceMotion)
      fill.set(withDelay(180, withSpring(1, { damping: 16, stiffness: 120 })));
  }, [current, fill, filled, reduceMotion]);
  const style = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));
  return (
    <View style={styles.segment}>
      <Animated.View style={[styles.segmentFill, style]} />
    </View>
  );
}

function Progress({ step, total }: { step: number; total: number }) {
  return (
    <View style={styles.progress} accessibilityLabel={`Step ${step} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <Segment key={i} filled={i < step} current={i === step - 1} />
      ))}
    </View>
  );
}

/** Full-screen layout for multi-step flows (onboarding, recovery, settings). */
export function FlowShell({
  children,
  step,
  total,
  back = true,
  onBack,
  scroll = false,
  right,
}: {
  children: ReactNode;
  step?: number;
  total?: number;
  back?: boolean;
  onBack?: () => void;
  scroll?: boolean;
  right?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const content = <View style={styles.content}>{children}</View>;
  return (
    <View style={styles.root}>
      <AuroraBackground />
      <View style={[styles.bar, { paddingTop: insets.top + spacing.sm }]}>
        {back ? (
          <IconButton
            icon={ChevronLeft}
            accessibilityLabel="Back"
            size={42}
            onPress={onBack ?? (() => (router.canGoBack() ? router.back() : undefined))}
          />
        ) : (
          <View style={styles.barSpacer} />
        )}
        {step && total ? <Progress step={step} total={total} /> : <View style={styles.flex} />}
        {right ?? <View style={styles.barSpacer} />}
      </View>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + spacing.xxl }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {content}
        </ScrollView>
      ) : (
        <View style={[styles.flex, { paddingBottom: insets.bottom + spacing.lg }]}>{content}</View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.md,
  },
  barSpacer: { width: 42, height: 42 },
  progress: { flex: 1, flexDirection: 'row', gap: 6 },
  segment: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: colors.hairline,
  },
  segmentFill: { height: '100%', borderRadius: 3, backgroundColor: colors.ink },
  scroll: { flexGrow: 1 },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
  },
});
