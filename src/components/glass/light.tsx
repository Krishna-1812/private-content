import { createContext, useContext, type ReactNode } from 'react';
import { Platform } from 'react-native';
import {
  SensorType,
  makeMutable,
  useAnimatedReaction,
  useAnimatedSensor,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

/**
 * The light that falls on every pane of glass. At rest it comes from the top;
 * with tilt on, it follows the phone (liquidGL's `tilt`, and the way iOS
 * glass catches the light as you move). One gravity-sensor subscription
 * feeds the whole app, smoothed on the UI thread.
 */
export interface GlassLight {
  /** Unit vector towards the light, y down. */
  light: SharedValue<[number, number]>;
  /** Tilt, roughly −1…1 on each axis — moves the specular pools. */
  spot: SharedValue<[number, number]>;
}

const STATIC: GlassLight = {
  light: makeMutable<[number, number]>([0, -1]),
  spot: makeMutable<[number, number]>([0, 0]),
};

const LightContext = createContext<GlassLight>(STATIC);

export const useGlassLight = () => useContext(LightContext);

/** Phone pitch (radians) we treat as "held normally". */
const NEUTRAL_PITCH = 0.75;

function TiltLight({ children }: { children: ReactNode }) {
  const sensor = useAnimatedSensor(SensorType.GRAVITY, { interval: 'auto' });
  const light = useSharedValue<[number, number]>([0, -1]);
  const spot = useSharedValue<[number, number]>([0, 0]);

  useAnimatedReaction(
    () => sensor.sensor.value,
    (g) => {
      'worklet';
      const G = 9.81;
      const roll = Math.max(-1, Math.min(1, g.x / G));
      const pitch = Math.atan2(Math.abs(g.z), Math.abs(g.y) + 0.0001);
      const tiltY = Math.max(-1, Math.min(1, (pitch - NEUTRAL_PITCH) / 0.6));
      const tiltX = -roll;
      const prev = spot.value;
      const k = 0.12;
      const sx = prev[0] + (tiltX - prev[0]) * k;
      const sy = prev[1] + (tiltY - prev[1]) * k;
      spot.value = [sx, sy];
      const angle = -Math.PI / 2 + sx * 0.55;
      light.value = [Math.cos(angle), Math.sin(angle)];
    },
  );

  return <LightContext.Provider value={{ light, spot }}>{children}</LightContext.Provider>;
}

/** Provides the glass light. Static (lit from the top) with Reduce Motion, and on web. */
export function GlassLightProvider({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion || Platform.OS === 'web') {
    return <LightContext.Provider value={STATIC}>{children}</LightContext.Provider>;
  }
  return <TiltLight>{children}</TiltLight>;
}
