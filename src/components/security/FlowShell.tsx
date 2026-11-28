import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuroraBackground, IconButton } from '@/components/ui';
import { gradients, layout, spacing } from '@/theme';
import { LinearGradient } from 'expo-linear-gradient';

function Progress({ step, total }: { step: number; total: number }) {
  return (
    <View style={styles.progress} accessibilityLabel={`Step ${step} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={styles.segment}>
          {i < step && (
            <LinearGradient
              colors={gradients.brand}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={StyleSheet.absoluteFill}
            />
          )}
        </View>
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
    backgroundColor: 'rgba(14,42,63,0.08)',
  },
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
