import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { CardDesign, Paint } from '@/features/cards/catalog/types';

/** Splits "#RRGGBBAA" into a colour and an opacity for SVG stops. */
function stop(color: string): { stopColor: string; stopOpacity: number } {
  if (/^#[0-9a-f]{8}$/i.test(color))
    return { stopColor: color.slice(0, 7), stopOpacity: parseInt(color.slice(7), 16) / 255 };
  return { stopColor: color, stopOpacity: 1 };
}

/** Fills its parent with a card's colours (used for the back of a picked card). */
export function CardDesignArt({ design }: { design: CardDesign }) {
  // Gradient ids are document-global on web: keep each card's unique.
  const id = `d${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const bg: Paint = design.bg;
  if (typeof bg === 'string')
    return (
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox="0 0 340 214"
        preserveAspectRatio="xMidYMid slice"
      >
        <Rect x={0} y={0} width={340} height={214} fill={bg} />
        {design.accent ? (
          // A bank's second colour: two soft, solid discs sweeping in from the right.
          <>
            <Circle cx={318} cy={-30} r={168} fill={design.accent} opacity={0.2} />
            <Circle cx={360} cy={236} r={120} fill={design.accent} opacity={0.14} />
          </>
        ) : null}
      </Svg>
    );
  const colors = 'lin' in bg ? bg.lin : bg.rad;
  const stops = colors.map((c, i) => (
    <Stop key={i} offset={colors.length === 1 ? 0 : i / (colors.length - 1)} {...stop(c)} />
  ));
  let grad;
  if ('lin' in bg) {
    const a = ((bg.angle ?? 0) * Math.PI) / 180;
    const dx = Math.cos(a) / 2;
    const dy = Math.sin(a) / 2;
    grad = (
      <LinearGradient id={id} x1={0.5 - dx} y1={0.5 - dy} x2={0.5 + dx} y2={0.5 + dy}>
        {stops}
      </LinearGradient>
    );
  } else {
    grad = (
      <RadialGradient id={id} cx="0.5" cy="0.5" r="0.5">
        {stops}
      </RadialGradient>
    );
  }
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width="100%"
      height="100%"
      viewBox="0 0 340 214"
      preserveAspectRatio="none"
    >
      <Defs>{grad}</Defs>
      <Rect x={0} y={0} width={340} height={214} fill={`url(#${id})`} />
    </Svg>
  );
}
