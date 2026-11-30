import { useId, type ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

import { H, W } from '@/features/cards/catalog/motifs';
import type { CardDesign, Layer, Paint } from '@/features/cards/catalog/types';
import { fonts } from '@/theme';

const FONT: Record<NonNullable<Extract<Layer, { t: 'text' }>['weight']>, string> = {
  regular: fonts.medium,
  bold: fonts.bold,
  heavy: fonts.displayHeavy,
};

/** Splits "#RRGGBBAA" into a colour and an opacity for SVG stops. */
function stop(color: string): { stopColor: string; stopOpacity: number } {
  if (/^#[0-9a-f]{8}$/i.test(color))
    return { stopColor: color.slice(0, 7), stopOpacity: parseInt(color.slice(7), 16) / 255 };
  return { stopColor: color, stopOpacity: 1 };
}

/** Fine horizontal lines, like brushed metal. */
const BRUSHED = Array.from({ length: 54 }, (_, i) => ({
  y: (i * H) / 54 + ((i * 7) % 3),
  o: 0.03 + ((i * 37) % 9) / 100,
}));

/**
 * Draws a look-alike design (background, motif and finish) to fill its
 * parent. The card's own text sits on top. `back` draws only the colours.
 */
export function CardDesignArt({ design, back = false }: { design: CardDesign; back?: boolean }) {
  // Gradient ids are document-global on web: keep each card's unique.
  const uid = `d${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const defs: ReactElement[] = [];

  const paint = (p: Paint | undefined): string | undefined => {
    if (p === undefined) return undefined;
    if (typeof p === 'string') return p;
    const id = `${uid}g${defs.length}`;
    if ('lin' in p) {
      const a = ((p.angle ?? 0) * Math.PI) / 180;
      const dx = Math.cos(a) / 2;
      const dy = Math.sin(a) / 2;
      defs.push(
        <LinearGradient key={id} id={id} x1={0.5 - dx} y1={0.5 - dy} x2={0.5 + dx} y2={0.5 + dy}>
          {p.lin.map((c, i) => (
            <Stop key={i} offset={p.lin.length === 1 ? 0 : i / (p.lin.length - 1)} {...stop(c)} />
          ))}
        </LinearGradient>,
      );
    } else {
      defs.push(
        <RadialGradient key={id} id={id} cx="0.5" cy="0.5" r="0.5">
          {p.rad.map((c, i) => (
            <Stop key={i} offset={p.rad.length === 1 ? 0 : i / (p.rad.length - 1)} {...stop(c)} />
          ))}
        </RadialGradient>,
      );
    }
    return `url(#${id})`;
  };

  const draw = (l: Layer, i: number) => {
    switch (l.t) {
      case 'rect':
        return (
          <Rect
            key={i}
            x={l.x}
            y={l.y}
            width={l.w}
            height={l.h}
            rx={l.rx}
            fill={l.fill === 'none' ? 'none' : paint(l.fill)}
            stroke={paint(l.stroke)}
            strokeWidth={l.sw}
            opacity={l.o}
          />
        );
      case 'circle':
        return (
          <Circle
            key={i}
            cx={l.cx}
            cy={l.cy}
            r={l.r}
            fill={paint(l.fill) ?? 'none'}
            stroke={paint(l.stroke)}
            strokeWidth={l.sw}
            opacity={l.o}
          />
        );
      case 'ellipse':
        return <Ellipse key={i} cx={l.cx} cy={l.cy} rx={l.rx} ry={l.ry} fill={paint(l.fill)} opacity={l.o} />;
      case 'path':
        return (
          <Path
            key={i}
            d={l.d}
            fill={paint(l.fill) ?? 'none'}
            stroke={paint(l.stroke)}
            strokeWidth={l.sw}
            strokeLinecap={l.cap}
            strokeLinejoin={l.cap}
            opacity={l.o}
          />
        );
      case 'text':
        return (
          <SvgText
            key={i}
            x={l.x}
            y={l.y}
            fontSize={l.size}
            fontFamily={FONT[l.weight ?? 'bold']}
            fontStyle={l.italic ? 'italic' : 'normal'}
            letterSpacing={l.ls}
            textAnchor={l.anchor ?? 'start'}
            fill={paint(l.fill)}
            opacity={l.o}
            transform={l.rot ? `rotate(${l.rot} ${l.x} ${l.y})` : undefined}
          >
            {l.text}
          </SvgText>
        );
    }
  };

  const bg = paint(design.bg);
  // A card's back keeps its colours and glow, not its lettering or bold motifs.
  const body = (design.layers ?? []).map((l, i) => (back && l.t !== 'ellipse' ? null : draw(l, i)));
  const finish =
    design.finish === 'brushed'
      ? BRUSHED.map((b, i) => (
          <Rect key={`b${i}`} x={0} y={b.y} width={W} height={0.8} fill="#FFFFFF" opacity={b.o} />
        ))
      : design.finish === 'gloss'
        ? [
            <Path
              key="gloss"
              d={`M0 ${H * 0.62} L${W * 0.6} 0 L${W * 0.82} 0 L0 ${H}`}
              fill={paint({ lin: ['#FFFFFF00', '#FFFFFF33', '#FFFFFF00'], angle: 30 })}
            />,
          ]
        : [];

  return (
    <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <Defs>{defs}</Defs>
      <Rect x={0} y={0} width={W} height={H} fill={bg} />
      {body}
      {finish}
    </Svg>
  );
}
