import { Check } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOutUp, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { LiquidGlass } from '@/components/glass';
import { haptics } from '@/lib/haptics';
import { colors, isDark, shadows, spacing } from '@/theme';

import { Text } from './Text';

interface ToastState {
  id: number;
  message: string | null;
  detail?: string;
  show(message: string, detail?: string): void;
  hide(): void;
}

let timer: ReturnType<typeof setTimeout> | null = null;

export const useToast = create<ToastState>((set) => ({
  id: 0,
  message: null,
  show(message, detail) {
    if (timer) clearTimeout(timer);
    haptics.success();
    set((s) => ({ id: s.id + 1, message, detail }));
    timer = setTimeout(() => set({ message: null }), 2400);
  },
  hide() {
    set({ message: null });
  },
}));

export const toast = (message: string, detail?: string) => useToast.getState().show(message, detail);

/** A small floating pill of dark liquid glass at the top of the screen; it drops in like a bead. */
export function ToastHost() {
  const insets = useSafeAreaInsets();
  const { id, message, detail } = useToast();
  if (!message) return null;
  return (
    <View pointerEvents="none" style={[styles.host, { top: insets.top + spacing.sm }]}>
      <Animated.View
        key={id}
        entering={ZoomIn.springify().damping(11).stiffness(220)}
        exiting={FadeOutUp.duration(180)}
        accessibilityLiveRegion="polite"
      >
        <LiquidGlass variant="tinted" tint={colors.ink} radius="pill" shadow={shadows.lg} style={styles.pill}>
          <View style={styles.check}>
            <Check size={14} color="#FFFFFF" strokeWidth={3} />
          </View>
          <View>
            <Text variant="label" color={colors.onInk}>
              {message}
            </Text>
            {detail ? (
              <Text variant="caption" color={isDark ? 'rgba(21,20,18,0.62)' : 'rgba(255,255,255,0.72)'}>
                {detail}
              </Text>
            ) : null}
          </View>
        </LiquidGlass>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.xl,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#4E7F62',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
