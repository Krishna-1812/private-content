import '@/i18n';

import { DMMono_400Regular, DMMono_500Medium } from '@expo-google-fonts/dm-mono';
import {
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from '@expo-google-fonts/bricolage-grotesque';
import {
  Geist_400Regular,
  Geist_500Medium,
  Geist_600SemiBold,
  Geist_700Bold,
  Geist_800ExtraBold,
} from '@expo-google-fonts/geist';
import { useFonts } from 'expo-font';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { BlurTargetView } from 'expo-blur';
import { useEffect, useRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { GlassBackdrop } from '@/components/glass/backdrop';
import { trackScreen } from '@/features/analytics/track';
import { HeroLayer } from '@/components/motion/Hero';
import { ThemeWatcher } from '@/features/appearance/ThemeWatcher';
import { OverlayHost } from '@/components/glass/GlassModal';
import { GlassLightProvider } from '@/components/glass/light';
import { CelebrationHost } from '@/components/ui/Celebration';
import { ToastHost } from '@/components/ui/Toast';
import { SecurityGate } from '@/features/security/SecurityGate';
import { useSession } from '@/features/security/session';
import { bootstrapVaultData } from '@/features/vault/bootstrap';
import { settleAnimations } from '@/lib/settleAnimations';
import { colors, isDark } from '@/theme';

void SplashScreen.preventAutoHideAsync().catch(() => {});
bootstrapVaultData();
settleAnimations();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Geist_400Regular,
    Geist_500Medium,
    Geist_600SemiBold,
    Geist_700Bold,
    Geist_800ExtraBold,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
    DMMono_400Regular,
    DMMono_500Medium,
  });
  const status = useSession((s) => s.status);
  // Usage analytics (only sent for friends who agreed, see features/analytics).
  const pathname = usePathname();
  useEffect(() => trackScreen(pathname), [pathname]);
  // The whole app: what toasts, dialogs and sheets blur on Android.
  const appBackdrop = useRef<ComponentRef<typeof View>>(null);
  const init = useSession((s) => s.init);

  useEffect(() => {
    void init().catch(() => useSession.setState({ status: 'needsSetup' }));
  }, [init]);

  const ready = (fontsLoaded || !!fontError) && status !== 'loading';

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <GlassLightProvider>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ThemeWatcher />
        <BlurTargetView ref={appBackdrop} style={{ flex: 1 }}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
              animation: 'default',
            }}
          >
            {/* First run: create the vault. */}
            <Stack.Protected guard={status === 'needsSetup'}>
              <Stack.Screen name="(onboarding)" options={{ animation: 'fade' }} />
              <Stack.Screen name="restore-cloud" options={{ gestureEnabled: false }} />
            </Stack.Protected>

            {/* The admin page (web): friends' cloud copies, opened with the admin password. */}
            <Stack.Screen name="admin" options={{ animation: 'fade' }} />

            {/* Restore a .mywallet backup: on a new phone, or over the open vault. */}
            <Stack.Protected guard={status === 'needsSetup' || status === 'unlocked'}>
              <Stack.Screen name="restore" options={{ gestureEnabled: false }} />
            </Stack.Protected>

            {/* Vault exists but is locked. */}
            <Stack.Protected guard={status === 'locked'}>
              <Stack.Screen name="lock" options={{ animation: 'fade' }} />
              <Stack.Screen name="recover" />
              <Stack.Screen name="recover-pin" options={{ gestureEnabled: false }} />
            </Stack.Protected>

            {/* Everything else only exists while the vault is unlocked. */}
            <Stack.Protected guard={status === 'unlocked'}>
              <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
              <Stack.Screen
                name="add"
                options={{
                  presentation: 'formSheet',
                  sheetAllowedDetents: [0.82, 1],
                  sheetCornerRadius: 34,
                  sheetGrabberVisible: true,
                  contentStyle: { backgroundColor: 'transparent' },
                }}
              />
              <Stack.Screen name="category/[id]" />
              <Stack.Screen name="cards/[id]" options={{ animation: 'fade' }} />
              <Stack.Screen
                name="cards/edit"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
              <Stack.Screen
                name="cards/design"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
              <Stack.Screen
                name="cards/scan"
                options={{
                  presentation: 'fullScreenModal',
                  animation: 'fade',
                  contentStyle: { backgroundColor: '#0C0B0A' },
                }}
              />
              <Stack.Screen name="photos/album/[id]" />
              <Stack.Screen
                name="photos/album-edit"
                options={{ presentation: 'modal', contentStyle: { backgroundColor: colors.background } }}
              />
              <Stack.Screen
                name="photos/import"
                options={{
                  presentation: 'fullScreenModal',
                  animation: 'slide_from_bottom',
                  gestureEnabled: false,
                }}
              />
              <Stack.Screen
                name="photos/viewer"
                options={{
                  presentation: 'transparentModal',
                  animation: 'fade',
                  contentStyle: { backgroundColor: 'transparent' },
                }}
              />
              <Stack.Screen
                name="photos/camera"
                options={{
                  presentation: 'fullScreenModal',
                  animation: 'fade',
                  contentStyle: { backgroundColor: '#000' },
                }}
              />
              <Stack.Screen
                name="photos/slideshow"
                options={{
                  presentation: 'fullScreenModal',
                  animation: 'fade',
                  contentStyle: { backgroundColor: '#000' },
                }}
              />
              <Stack.Screen name="photos/storage" />
              <Stack.Screen name="passwords/index" options={{ animation: 'fade' }} />
              <Stack.Screen name="passwords/[id]" />
              <Stack.Screen
                name="passwords/new"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
              <Stack.Screen
                name="passwords/edit"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
              <Stack.Screen name="passwords/generator" />
              <Stack.Screen name="passwords/insights" />
              <Stack.Screen name="bank/index" options={{ animation: 'fade' }} />
              <Stack.Screen name="bank/[id]" />
              <Stack.Screen
                name="bank/edit"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
              <Stack.Screen name="bank/share" />
              <Stack.Screen name="share" />
              <Stack.Screen name="search" options={{ animation: 'fade' }} />
              <Stack.Screen name="notes/index" options={{ animation: 'fade' }} />
              <Stack.Screen
                name="notes/edit"
                options={{
                  presentation: 'fullScreenModal',
                  animation: 'slide_from_bottom',
                  gestureEnabled: false,
                }}
              />
              <Stack.Screen name="medical/index" options={{ animation: 'fade' }} />
              <Stack.Screen name="medical/[id]" />
              <Stack.Screen
                name="medical/edit"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
              <Stack.Screen
                name="medical/contact"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
              <Stack.Screen
                name="medical/card"
                options={{
                  presentation: 'fullScreenModal',
                  animation: 'fade',
                  contentStyle: { backgroundColor: '#9E3F38' },
                }}
              />
              <Stack.Screen name="docs/index" options={{ animation: 'fade' }} />
              <Stack.Screen name="docs/[id]" />
              <Stack.Screen
                name="docs/new"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
              <Stack.Screen
                name="docs/smart-scan"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
              <Stack.Screen
                name="docs/edit"
                options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
              />
              <Stack.Screen
                name="docs/page"
                options={{
                  presentation: 'transparentModal',
                  animation: 'fade',
                  contentStyle: { backgroundColor: 'transparent' },
                }}
              />
              <Stack.Screen
                name="docs/show"
                options={{
                  presentation: 'fullScreenModal',
                  animation: 'fade',
                  contentStyle: { backgroundColor: '#FFFFFF' },
                }}
              />
              <Stack.Screen name="design-kit" />
              <Stack.Screen name="security/index" />
              <Stack.Screen name="security/change-pin" />
              <Stack.Screen name="security/center" />
              <Stack.Screen name="security/decoy" options={{ gestureEnabled: false }} />
              <Stack.Screen name="security/icon" />
              <Stack.Screen name="security/activity" />
              <Stack.Screen name="backup" />
              <Stack.Screen name="security/online" />
              <Stack.Screen name="privacy" />
              <Stack.Screen name="cloud" />
              <Stack.Screen name="appearance" />
              <Stack.Screen name="haptics" />
              <Stack.Screen name="ai" />
              <Stack.Screen name="ask" />
              <Stack.Screen name="advisor" />
            </Stack.Protected>
          </Stack>
        </BlurTargetView>
        <HeroLayer />
        <GlassBackdrop target={appBackdrop}>
          <OverlayHost />
          <ToastHost />
          <CelebrationHost />
        </GlassBackdrop>
        <SecurityGate />
      </GlassLightProvider>
    </GestureHandlerRootView>
  );
}
