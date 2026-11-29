import { createContext, useContext, type ComponentRef, type ReactNode, type RefObject } from 'react';
import type { View } from 'react-native';

/**
 * Android only blurs what sits inside an expo-blur `BlurTargetView`, and a
 * blur can't sit inside its own target. Floating chrome that lives *outside*
 * the content (the tab bar) is wrapped in this provider so its glass blurs
 * the screens underneath for real. Everywhere else glass falls back to a
 * denser frost, which looks the same over the calm pearl background.
 */
export type GlassTarget = RefObject<ComponentRef<typeof View> | null>;

const BackdropContext = createContext<GlassTarget | null>(null);

export const useGlassBackdrop = () => useContext(BackdropContext);

export function GlassBackdrop({ target, children }: { target: GlassTarget; children: ReactNode }) {
  return <BackdropContext.Provider value={target}>{children}</BackdropContext.Provider>;
}
