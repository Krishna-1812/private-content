import { LinearGradient } from 'expo-linear-gradient';
import { Delete, type LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { PressableScale, Text } from '@/components/ui';
import { haptics } from '@/lib/haptics';
import { colors, fonts, gradients, palette, shadows } from '@/theme';
import { springs } from '@/theme/motion';

const LETTERS: Record<string, string> = {
  '2': 'ABC',
  '3': 'DEF',
  '4': 'GHI',
  '5': 'JKL',
  '6': 'MNO',
  '7': 'PQRS',
  '8': 'TUV',
  '9': 'WXYZ',
};

type DotsState = 'idle' | 'error' | 'success';

function Dot({ filled, state }: { filled: boolean; state: DotsState }) {
  const scale = useSharedValue(filled ? 1 : 0);
  useEffect(() => {
    scale.set(withSpring(filled ? 1 : 0, springs.bouncy));
  }, [filled, scale]);
  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
    opacity: scale.get(),
  }));
  const tint =
    state === 'error' ? [palette.danger, '#FF8A94'] : state === 'success' ? gradients.mint : gradients.brand;
  return (
    <View style={[styles.dot, state === 'error' && { borderColor: palette.danger }]}>
      <Animated.View style={[StyleSheet.absoluteFill, fillStyle]}>
        <LinearGradient
          colors={tint as unknown as [string, string]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, { borderRadius: 9 }]}
        />
      </Animated.View>
    </View>
  );
}

export function PinDots({
  length,
  filled,
  state = 'idle',
  shakeKey = 0,
}: {
  length: number;
  filled: number;
  state?: DotsState;
  /** Change this value to trigger the "wrong" shake. */
  shakeKey?: number;
}) {
  const x = useSharedValue(0);
  useEffect(() => {
    if (!shakeKey) return;
    x.set(
      withSequence(
        withTiming(-14, { duration: 50 }),
        withTiming(14, { duration: 70 }),
        withTiming(-10, { duration: 60 }),
        withTiming(10, { duration: 60 }),
        withTiming(-4, { duration: 50 }),
        withSpring(0, springs.press),
      ),
    );
  }, [shakeKey, x]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <Animated.View
      style={[styles.dots, style]}
      accessible
      accessibilityLabel={`${filled} of ${length} digits entered`}
    >
      {Array.from({ length }, (_, i) => (
        <Dot key={i} filled={i < filled} state={state} />
      ))}
    </Animated.View>
  );
}

function Key({
  label,
  sub,
  onPress,
  disabled,
  icon: Icon,
  accessibilityLabel,
}: {
  label?: string;
  sub?: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: LucideIcon;
  accessibilityLabel: string;
}) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic="tap"
      scaleTo={0.88}
      accessibilityLabel={accessibilityLabel}
      style={[styles.key, Icon && styles.keyPlain]}
    >
      {Icon ? (
        <Icon size={28} color={colors.text} strokeWidth={1.9} />
      ) : (
        <>
          <Text style={styles.keyLabel}>{label}</Text>
          <Text style={styles.keySub}>{sub ?? ' '}</Text>
        </>
      )}
    </PressableScale>
  );
}

export interface PinPadProps {
  value: string;
  length: number;
  onChange: (next: string) => void;
  disabled?: boolean;
  /** Optional bottom-left key, e.g. Face ID. */
  accessory?: { icon: LucideIcon; label: string; onPress: () => void };
}

/** A calm, glassy numeric keypad. */
export function PinPad({ value, length, onChange, disabled, accessory }: PinPadProps) {
  const press = (d: string) => {
    if (disabled || value.length >= length) return;
    onChange(value + d);
  };
  const del = () => {
    if (disabled || !value) return;
    haptics.select();
    onChange(value.slice(0, -1));
  };

  const rows = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
  ];

  return (
    <View style={styles.pad}>
      {rows.map((row) => (
        <View key={row[0]} style={styles.row}>
          {row.map((d) => (
            <Key
              key={d}
              label={d}
              sub={LETTERS[d]}
              onPress={() => press(d)}
              disabled={disabled}
              accessibilityLabel={d}
            />
          ))}
        </View>
      ))}
      <View style={styles.row}>
        {accessory ? (
          <Key
            icon={accessory.icon}
            onPress={accessory.onPress}
            disabled={disabled}
            accessibilityLabel={accessory.label}
          />
        ) : (
          <View style={styles.spacer} />
        )}
        <Key label="0" onPress={() => press('0')} disabled={disabled} accessibilityLabel="0" />
        <Key icon={Delete} onPress={del} disabled={disabled || !value} accessibilityLabel="Delete" />
      </View>
    </View>
  );
}

const KEY = 78;

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 18, justifyContent: 'center', paddingVertical: 8 },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: 'rgba(14,42,63,0.18)',
    backgroundColor: 'rgba(255,255,255,0.6)',
    overflow: 'hidden',
  },
  pad: { gap: 14, alignItems: 'center' },
  row: { flexDirection: 'row', gap: 26 },
  key: {
    width: KEY,
    height: KEY,
    borderRadius: KEY / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.sm,
  },
  keyPlain: { backgroundColor: 'transparent', borderColor: 'transparent', boxShadow: undefined },
  keyLabel: { fontFamily: fonts.semibold, fontSize: 30, lineHeight: 34, color: colors.text },
  keySub: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    lineHeight: 11,
    letterSpacing: 1.6,
    color: colors.textMuted,
  },
  spacer: { width: KEY, height: KEY },
});
