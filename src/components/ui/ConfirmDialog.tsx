import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { GlassModal, MorphPanel, useMorphPresence } from '@/components/glass';
import { colors, radii, spacing, type GradientName } from '@/theme';

import { Button } from './Button';
import { GradientIcon } from './GradientIcon';
import { Text } from './Text';
import { haptics } from '@/lib/haptics';

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel: string;
  icon?: LucideIcon;
  gradient?: GradientName;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * A liquid-glass confirmation dialog. It grows out of the button that opened
 * it and shrinks back into it on dismissal (same on iOS, Android and web).
 */
export function ConfirmDialog({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel,
  icon,
  gradient = 'medical',
  destructive,
  loading,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(380, width - spacing.xxl * 2);
  const progress = useSharedValue(0);
  const { mounted, anchor, onClosed } = useMorphPresence(visible);

  const backdrop = useAnimatedStyle(() => ({ opacity: Math.min(1, progress.value) }));

  return (
    <GlassModal visible={mounted} onRequestClose={onCancel}>
      {mounted && (
        <View style={styles.root}>
          <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => {
                haptics.tap();
                onCancel();
              }}
              accessibilityLabel={cancelLabel}
            />
          </Animated.View>
          <MorphPanel
            open={visible}
            anchor={anchor}
            progress={progress}
            variant="thick"
            radius={radii.xxl}
            onClosed={onClosed}
            style={[styles.card, { width: cardWidth }]}
          >
            <View accessibilityRole="alert">
              {icon && (
                <View style={styles.icon}>
                  <GradientIcon icon={icon} gradient={gradient} size={56} />
                </View>
              )}
              <Text variant="title" align="center">
                {title}
              </Text>
              <Text variant="callout" tone="secondary" align="center" style={styles.body}>
                {body}
              </Text>
              <Button
                label={confirmLabel}
                variant={destructive ? 'danger' : 'primary'}
                loading={loading}
                onPress={() => {
                  if (destructive) haptics.warning();
                  onConfirm();
                }}
                fullWidth
              />
              <Button
                label={cancelLabel}
                variant="ghost"
                onPress={onCancel}
                fullWidth
                style={styles.cancel}
              />
            </View>
          </MorphPanel>
        </View>
      )}
    </GlassModal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  backdrop: { backgroundColor: colors.overlay },
  card: { alignSelf: 'center', padding: spacing.xxl },
  icon: { alignItems: 'center', marginBottom: spacing.lg },
  body: { marginTop: spacing.sm, marginBottom: spacing.xxl },
  cancel: { marginTop: spacing.sm },
});
