import { BlurView } from 'expo-blur';
import * as ScreenCapture from 'expo-screen-capture';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View, type AppStateStatus } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { BrandMark } from '@/components/brand/BrandLogo';
import { Text } from '@/components/ui';
import { colors, spacing } from '@/theme';

import { shouldLockOnReturn } from './autoLock';
import { useSession } from './session';

const isNative = Platform.OS === 'ios' || Platform.OS === 'android';

/** Blocks screenshots/recording (Android FLAG_SECURE, iOS capture protection). */
function ScreenCaptureGuard() {
  ScreenCapture.usePreventScreenCapture('hush');
  useEffect(() => {
    if (Platform.OS === 'ios') {
      // Native blur in the app-switcher snapshot (taken before JS can react).
      void ScreenCapture.enableAppSwitcherProtectionAsync(0.9).catch(() => {});
    }
  }, []);
  return null;
}

/**
 * Watches the app lifecycle:
 *  • shows a branded privacy shield whenever My Wallet isn't in the foreground,
 *  • locks the vault according to the auto-lock preference.
 */
export function SecurityGate() {
  const status = useSession((s) => s.status);
  const [shield, setShield] = useState(false);
  const leftAt = useRef<number | null>(null);

  useEffect(() => {
    const onChange = (next: AppStateStatus) => {
      const state = useSession.getState();
      if (state.autoLockSuspended > 0) return;

      if (next === 'active') {
        setShield(false);
        if (
          state.status === 'unlocked' &&
          shouldLockOnReturn(leftAt.current, Date.now(), state.prefs.autoLockMs)
        ) {
          state.lock();
        }
        leftAt.current = null;
        return;
      }

      if (state.status === 'unlocked' || state.pendingRecovery) setShield(true);
      if (next === 'background') {
        leftAt.current ??= Date.now();
        if (state.prefs.autoLockMs === 0) state.lock();
      }
    };
    const sub = AppState.addEventListener('change', onChange);
    return () => sub.remove();
  }, []);

  return (
    <>
      {isNative && <ScreenCaptureGuard />}
      {shield && status !== 'loading' && (
        <Animated.View
          entering={FadeIn.duration(120)}
          exiting={FadeOut.duration(200)}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <BlurView intensity={90} tint="light" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, styles.center]}>
            <BrandMark size={84} />
            <Text variant="headline" style={styles.title}>
              My Wallet
            </Text>
          </View>
        </Animated.View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(242,239,233,0.6)',
    gap: spacing.md,
  },
  title: { color: colors.text },
});
