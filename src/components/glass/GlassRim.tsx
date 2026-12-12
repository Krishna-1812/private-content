import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { GlassOptics } from './GlassOptics';
import { MATERIALS, type GlassVariant } from './presets';

export interface GlassRimProps {
  variant?: GlassVariant;
  /** Corner radius, or `'pill'`. */
  radius?: number | 'pill';
  lift?: SharedValue<number>;
  sheen?: number;
}

/**
 * Just the light of a glass pane — rim, edge shading and specular — laid over
 * whatever its parent draws. Used for lenses and for solid surfaces that
 * should catch the light (the ink add button, payment cards) without a blur,
 * and safe to nest inside native glass.
 */
export function GlassRim({ variant = 'clear', radius = 'pill', lift, sheen }: GlassRimProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const r = radius === 'pill' ? size.height / 2 : radius;
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: r, overflow: 'hidden' }]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        // A hidden screen (display: none on web) reports 0×0; keep the canvas
        // so going back does not rebuild its WebGL context.
        if (width === 0 && height === 0) return;
        if (width !== size.width || height !== size.height) setSize({ width, height });
      }}
    >
      {size.width > 0 ? (
        <GlassOptics
          width={size.width}
          height={size.height}
          radius={r}
          material={MATERIALS[variant]}
          lift={lift}
          sheen={sheen}
        />
      ) : null}
    </View>
  );
}
