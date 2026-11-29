import {
  createContext,
  useContext,
  useEffect,
  type ComponentRef,
  type ReactNode,
  type RefObject,
} from 'react';
import type { View } from 'react-native';
import { NavigationRouteContext } from 'expo-router/react-navigation';
import { create } from 'zustand';

/**
 * What a pane of glass blurs on Android.
 *
 * Android only blurs views inside an expo-blur `BlurTargetView`, and a blur
 * can't sit inside its own target. So:
 *
 * - Each screen's pearl background is a target and registers itself under the
 *   screen's route; glass on that screen (buttons, search, hero cards,
 *   segmented controls) finds it automatically and blurs the light behind it.
 * - Chrome that lives outside the screens (the tab bar, dialogs, sheets and
 *   toasts) is wrapped in `GlassBackdrop` with a target around the screens
 *   themselves, so it blurs whatever is underneath.
 *
 * On iOS and web every glass blurs natively, and none of this matters.
 */
export type GlassTarget = RefObject<ComponentRef<typeof View> | null>;

const BackdropContext = createContext<GlassTarget | null>(null);

const useScreenTargets = create<{ targets: Record<string, GlassTarget> }>(() => ({ targets: {} }));

/** The target this glass should blur: the nearest provider, else its screen's background. */
export function useGlassBackdrop(): GlassTarget | null {
  const provided = useContext(BackdropContext);
  const route = useContext(NavigationRouteContext);
  const screen = useScreenTargets((s) => (route ? s.targets[route.key] : undefined));
  return provided ?? screen ?? null;
}

/** Registers a screen background as the blur target for glass on that screen. */
export function useRegisterScreenBackdrop(target: GlassTarget) {
  const route = useContext(NavigationRouteContext);
  const key = route?.key;
  useEffect(() => {
    if (!key) return;
    useScreenTargets.setState((s) => ({ targets: { ...s.targets, [key]: target } }));
    return () =>
      useScreenTargets.setState((s) => {
        const { [key]: _gone, ...rest } = s.targets;
        return { targets: rest };
      });
  }, [key, target]);
}

export function GlassBackdrop({ target, children }: { target: GlassTarget; children: ReactNode }) {
  return <BackdropContext.Provider value={target}>{children}</BackdropContext.Provider>;
}
