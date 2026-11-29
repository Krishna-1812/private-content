import { Canvas, Fill, Shader, Skia, type SkRuntimeEffect, type Uniforms } from '@shopify/react-native-skia';
import { StyleSheet, View } from 'react-native';
import { useDerivedValue, type SharedValue } from 'react-native-reanimated';

import { useGlassLight } from './light';
import type { GlassMaterial } from './presets';
import { GLASS_SKSL, type GlassUniforms } from './shader';

let effect: SkRuntimeEffect | null | undefined;
function glassEffect() {
  if (effect === undefined) effect = Skia.RuntimeEffect.Make(GLASS_SKSL);
  return effect;
}

export interface GlassOpticsProps {
  width: number;
  height: number;
  radius: number;
  material: GlassMaterial;
  /** 0–1: how far a lens is lifted (brighter rim, more depth). */
  lift?: SharedValue<number>;
  /** Override the material's specular pools (0 hides them). */
  sheen?: number;
}

/** The rim light, edge shading and specular of a pane of glass, drawn on the GPU. */
export default function GlassOpticsCanvas({
  width,
  height,
  radius,
  material,
  lift,
  sheen,
}: GlassOpticsProps) {
  const { light, spot } = useGlassLight();
  const source = glassEffect();
  const bevel = Math.min(material.bevel * Math.min(width, height), material.bevelMax);
  const sheenAmount = sheen ?? material.sheen;

  const uniforms = useDerivedValue<Uniforms>(() => {
    const u: GlassUniforms = {
      uSize: [width, height],
      uRadius: radius,
      uLight: light.value,
      uRimLight: material.rimLight,
      uRimShade: material.rimShade,
      uAbsorb: material.absorb,
      uBevel: bevel,
      uSheen: sheenAmount,
      uSpot: spot.value,
      uLift: lift ? lift.value : 0,
      uDark: material.dark,
    };
    return u as unknown as Uniforms;
  });

  if (!source || width <= 0 || height <= 0) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Canvas style={{ width, height }}>
        <Fill>
          <Shader source={source} uniforms={uniforms} />
        </Fill>
      </Canvas>
    </View>
  );
}
