import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  dragFade,
  GlassModal,
  MorphPanel,
  SheetGrip,
  useMorphPresence,
  useSheetDrag,
} from '@/components/glass';
import { haptics } from '@/lib/haptics';
import { colors, layout, radii, spacing } from '@/theme';

/** A glass bottom sheet that grows out of what was tapped (the app's usual sheet). */
export function AdvisorSheet({
  visible,
  onClose,
  header,
  footer,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const side = Math.max(spacing.sm, (width - layout.maxContentWidth) / 2);
  const progress = useSharedValue(0);
  const { mounted, anchor, onClosed } = useMorphPresence(visible);
  const { drag, gesture } = useSheetDrag(visible, onClose);
  const backdrop = useAnimatedStyle(() => ({ opacity: Math.min(1, progress.value) * dragFade(drag) }));

  return (
    <GlassModal visible={mounted} onRequestClose={onClose}>
      {mounted && (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Animated.View style={[styles.backdrop, backdrop]}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => {
                haptics.tap();
                onClose();
              }}
              accessibilityLabel={t('common.close')}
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
            style={[
              styles.sheet,
              {
                left: side,
                right: side,
                bottom: Math.max(insets.bottom, spacing.sm),
                maxHeight: height - insets.top - Math.max(insets.bottom, spacing.sm) - spacing.xxl,
              },
            ]}
          >
            <SheetGrip gesture={gesture}>
              {header ? <View style={styles.header}>{header}</View> : null}
            </SheetGrip>
            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </MorphPanel>
        </KeyboardAvoidingView>
      )}
    </GlassModal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
  sheet: { position: 'absolute', paddingTop: spacing.sm },
  list: { flexGrow: 0 },
  header: { paddingHorizontal: spacing.gutter, paddingBottom: spacing.md },
  content: { paddingHorizontal: spacing.gutter, paddingBottom: spacing.xl, gap: spacing.lg },
  footer: { paddingHorizontal: spacing.gutter, paddingTop: spacing.sm, paddingBottom: spacing.md },
});
