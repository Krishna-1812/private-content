import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/**
 * The My Wallet mark: a soft white wallet on a sky→mint squircle, two cards
 * tucked in the top and a keyhole on the clasp — everything you carry, locked.
 */
export function BrandMark({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="mwBg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#4DB6FA" />
          <Stop offset="1" stopColor="#3DDBB1" />
        </LinearGradient>
        <LinearGradient id="mwSheen" x1="0.5" y1="0" x2="0.5" y2="0.7">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.45" />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </LinearGradient>
        <LinearGradient id="mwClasp" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#3B9EF2" />
          <Stop offset="1" stopColor="#22B894" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" rx="30" fill="url(#mwBg)" />
      <Rect x="0" y="0" width="100" height="100" rx="30" fill="url(#mwSheen)" />
      <G>
        <Rect x="30" y="18" width="40" height="26" rx="5" fill="#BFF3E4" transform="rotate(-10 50 31)" />
        <G transform="rotate(4 54 34)">
          <Rect x="34" y="21" width="40" height="26" rx="5" fill="#E2F3FF" />
          <Rect x="38" y="27" width="9" height="6.5" rx="1.8" fill="#FFD27A" />
        </G>
        <Path d="M16 46 q0-10 10-10 h48 q10 0 10 10 v24 q0 10-10 10 h-48 q-10 0-10-10z" fill="#FFFFFF" />
        <Path d="M58 50 h20 q8 0 8 8 v2 q0 8-8 8 h-20 q-8 0-8-8 v-2 q0-8 8-8z" fill="url(#mwClasp)" />
        <Circle cx="68" cy="57.2" r="3" fill="#FFFFFF" />
        <Path d="M66.7 59h2.6l.7 4q.1 .8-.7 .8h-2.6q-.8 0-.7-.8z" fill="#FFFFFF" />
      </G>
      <Path
        d="M80 15q.9 4.6 5.5 5.5q-4.6.9-5.5 5.5q-.9-4.6-5.5-5.5q4.6-.9 5.5-5.5z"
        fill="#FFFFFF"
        opacity={0.9}
      />
    </Svg>
  );
}
