import { Copy, Eye } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { haptics } from '@/lib/haptics';
import { colors, fonts, spacing } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface DetailRowProps {
  label: string;
  value: string;
  /** Shown instead of `value` until the row is pressed and held. */
  masked?: string;
  mono?: boolean;
  onCopy?: () => void;
  copyLabel?: string;
  holdHint?: string;
  /** Extra element under the value (e.g. an expiry chip). */
  accessory?: ReactNode;
  right?: ReactNode;
  last?: boolean;
}

/** A label/value row with optional press-and-hold reveal and a copy button. */
export function DetailRow({
  label,
  value,
  masked,
  mono,
  onCopy,
  copyLabel = 'Copy',
  holdHint,
  accessory,
  right,
  last,
}: DetailRowProps) {
  const [revealed, setRevealed] = useState(false);
  const secret = masked !== undefined;
  const shown = secret && !revealed ? masked : value;

  const content = (
    <View style={styles.text}>
      <View style={styles.labelRow}>
        <Text variant="overline" tone="muted">
          {label}
        </Text>
        {secret && (
          <View style={styles.hint}>
            <Eye size={11} color={revealed ? colors.accentDeep : colors.textFaint} strokeWidth={2.4} />
            {holdHint ? (
              <Text variant="caption" style={[styles.hintText, revealed && { color: colors.accentDeep }]}>
                {holdHint}
              </Text>
            ) : null}
          </View>
        )}
      </View>
      <Text
        variant={mono ? 'mono' : 'bodyStrong'}
        style={[mono && styles.mono, secret && !revealed && styles.maskedText]}
        selectable={!secret}
      >
        {shown || '—'}
      </Text>
      {accessory}
    </View>
  );

  return (
    <View style={[styles.row, !last && styles.divider]}>
      {secret ? (
        <Pressable
          style={styles.flex}
          delayLongPress={200}
          onLongPress={() => {
            haptics.reveal();
            setRevealed(true);
          }}
          onPressOut={() => setRevealed(false)}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={holdHint}
        >
          {content}
        </Pressable>
      ) : (
        <View style={styles.flex}>{content}</View>
      )}
      {right}
      {onCopy && value ? (
        <PressableScale
          onPress={onCopy}
          haptic="select"
          scaleTo={0.88}
          accessibilityLabel={`${copyLabel} ${label}`}
          style={styles.copy}
          hitSlop={8}
        >
          <Copy size={17} color={colors.accentDeep} strokeWidth={2.2} />
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.lg,
    minHeight: 64,
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairlineStrong },
  flex: { flex: 1 },
  text: { gap: 3 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  hintText: { fontSize: 11, lineHeight: 14, color: colors.textFaint, fontFamily: fonts.semibold },
  mono: { fontFamily: fonts.monoMedium, fontSize: 16, letterSpacing: 1.4 },
  maskedText: { letterSpacing: 2.5, color: colors.textSecondary },
  copy: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
