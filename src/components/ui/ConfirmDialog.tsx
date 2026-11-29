import type { LucideIcon } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';

import { colors, radii, shadows, spacing, type GradientName } from '@/theme';

import { Button } from './Button';
import { GradientIcon } from './GradientIcon';
import { Text } from './Text';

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

/** A soft glass confirmation dialog (works the same on iOS, Android and web). */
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
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onCancel} statusBarTranslucent>
      {visible && (
        <Animated.View
          entering={FadeIn.duration(160)}
          exiting={FadeOut.duration(140)}
          style={styles.backdrop}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityLabel={cancelLabel} />
          <Animated.View
            entering={ZoomIn.springify().damping(18)}
            style={[styles.card, { width: cardWidth }]}
            accessibilityRole="alert"
          >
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
              onPress={onConfirm}
              fullWidth
            />
            <Button label={cancelLabel} variant="ghost" onPress={onCancel} fullWidth style={styles.cancel} />
          </Animated.View>
        </Animated.View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
  },
  card: {
    alignSelf: 'center',
    padding: spacing.xxl,
    borderRadius: radii.xxl,
    backgroundColor: '#FFFFFF',
    boxShadow: shadows.lg,
  },
  icon: { alignItems: 'center', marginBottom: spacing.lg },
  body: { marginTop: spacing.sm, marginBottom: spacing.xxl },
  cancel: { marginTop: spacing.sm },
});
