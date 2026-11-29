import { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

const POOLS = [
  { cx: 18, cy: 78, r: 40, color: '#BFD0BE' },
  { cx: 86, cy: 30, r: 38, color: '#E6C8B0' },
  { cx: 70, cy: 96, r: 32, color: '#C3CCDB' },
];

/**
 * The My Wallet mark: a frosted-glass wallet holding two rich cards (navy and
 * forest), with an ink keyhole clasp, on pearl paper lit by soft sage, clay
 * and slate light. Same drawing as the app icon (scripts/generate-icons.mjs).
 */
export function BrandMark({ size = 40 }: { size?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <ClipPath id={`clip${id}`}>
          <Rect width="100" height="100" rx="24" />
        </ClipPath>
        {POOLS.map((p, i) => (
          <RadialGradient key={i} id={`pool${id}${i}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={p.color} stopOpacity="0.95" />
            <Stop offset="1" stopColor={p.color} stopOpacity="0" />
          </RadialGradient>
        ))}
      </Defs>
      <G clipPath={`url(#clip${id})`}>
        <Rect width="100" height="100" fill="#F2EFE9" />
        {POOLS.map((p, i) => (
          <Circle key={i} cx={p.cx} cy={p.cy} r={p.r} fill={`url(#pool${id}${i})`} />
        ))}
      </G>
      <Rect
        x="0.5"
        y="0.5"
        width="99"
        height="99"
        rx="23.5"
        fill="none"
        stroke="#1A1916"
        strokeOpacity="0.06"
      />
      <Rect x="30" y="18" width="40" height="27" rx="5" fill="#1F2F4A" transform="rotate(-9 50 31)" />
      <Rect x="34" y="21" width="40" height="27" rx="5" fill="#1E3A2F" transform="rotate(4 54 34)" />
      <Path
        d="M16 45 q0-9 9-9 h50 q9 0 9 9 v25 q0 9-9 9 h-50 q-9 0-9-9z"
        fill="#FFFFFF"
        fillOpacity={0.82}
        stroke="#FFFFFF"
        strokeWidth={1}
      />
      <Path d="M58 50 h20 q8 0 8 8 v2 q0 8-8 8 h-20 q-8 0-8-8 v-2 q0-8 8-8z" fill="#1A1916" />
      <Circle cx="68" cy="57.2" r="2.8" fill="#F2EFE9" />
      <Path d="M66.8 59h2.4l.7 3.8q.1 .8-.7 .8h-2.4q-.8 0-.7-.8z" fill="#F2EFE9" />
    </Svg>
  );
}
