import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

const PEARL = '#F2EFE9';
const INK = '#1A1916';

const POCKET = 'M232 420 H420 Q512 500 604 420 H792 V744 Q792 820 716 820 H308 Q232 820 232 744 Z';
const STITCH = 'M268 456 H404 Q512 548 620 456 H756 V736 Q756 784 708 784 H316 Q268 784 268 736 Z';

/**
 * The My Wallet mark: an ink pocket with pearl stitching and a champagne
 * keyhole, holding a sage card, on a pearl tile. Same drawing as the app icon
 * (scripts/generate-icons.mjs).
 */
export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024">
      <Rect width="1024" height="1024" rx="246" fill={PEARL} />
      <Rect
        x="5"
        y="5"
        width="1014"
        height="1014"
        rx="241"
        fill="none"
        stroke={INK}
        strokeOpacity={0.06}
        strokeWidth={10}
      />
      <G transform="translate(0 12)">
        <G transform="rotate(-7 512 400)">
          <Rect x="300" y="200" width="440" height="420" rx="44" fill="#8FA88C" />
          <Rect x="344" y="250" width="110" height="80" rx="16" fill="#D7E1D2" opacity={0.9} />
        </G>
        <Path d={POCKET} fill={INK} />
        <Path
          d={STITCH}
          fill="none"
          stroke={PEARL}
          strokeWidth={5}
          strokeDasharray="16 14"
          strokeLinecap="round"
          opacity={0.35}
        />
        <G transform="translate(512 680) scale(2.4)" fill="#CDB98F">
          <Circle cx="0" cy="-14" r="16" />
          <Path d="M-7 -4 h14 l6 34 q1 6 -5 6 h-16 q-6 0 -5 -6 z" />
        </G>
      </G>
    </Svg>
  );
}
