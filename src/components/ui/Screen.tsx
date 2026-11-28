import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, spacing } from '@/theme';

import { AuroraBackground } from './AuroraBackground';
import { FadeIn } from './FadeIn';
import { IconButton } from './IconButton';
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
  children,
}: ScreenProps) {
  const insets = useSafeAreaInsets();
  const bottomPad =
    (withTabBar ? layout.tabBarHeight + layout.tabBarBottomGap + spacing.xxl : spacing.xxxl) + insets.bottom;

  const header =
    title || back || headerRight ? (
      <FadeIn index={0}>
        <View style={styles.header}>
          {back && (
            <IconButton
              icon={ChevronLeft}
              accessibilityLabel="Back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              style={styles.back}
            />
          )}
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              {title ? (
                <Text variant="display" accessibilityRole="header">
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
          </View>
        </View>
      </FadeIn>
    ) : null;

  const body = (
    <View style={[styles.content, contentStyle]}>
      {header}
      {children}
    </View>
  );

  return (
    <View style={styles.root}>
      <AuroraBackground />
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ paddingTop: insets.top + spacing.md, paddingBottom: bottomPad }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentInsetAdjustmentBehavior="never"
        >
          {body}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingTop: insets.top + spacing.md, paddingBottom: bottomPad }}>{body}</View>
      )}
    </View>
  );
}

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
  back: { alignSelf: 'flex-start' },
  headerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  headerText: { flex: 1 },
  subtitle: { marginTop: spacing.xs },
});
