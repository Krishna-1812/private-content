import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/**
 * The Hush mark: a soft keyhole inside a sky→mint squircle.
 * The keyhole's rounded "drop" doubles as a hushing silhouette — quiet, private, safe.
 */
export function HushMark({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id="hushBg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#4DB6FA" />
          <Stop offset="1" stopColor="#3DDBB1" />
        </LinearGradient>
        <LinearGradient id="hushSheen" x1="0.5" y1="0" x2="0.5" y2="0.7">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.45" />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" rx="30" fill="url(#hushBg)" />
      <Rect x="0" y="0" width="100" height="100" rx="30" fill="url(#hushSheen)" />
      <Circle cx="50" cy="41" r="15" fill="#FFFFFF" />
      <Path d="M43.5 50 L56.5 50 L59.5 72 Q60 76 56 76 L44 76 Q40 76 40.5 72 Z" fill="#FFFFFF" />
      <Circle cx="72" cy="27" r="3.2" fill="#FFFFFF" opacity="0.85" />
    </Svg>
  );
}
