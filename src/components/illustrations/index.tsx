import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

/**
 * Drawn objects for empty pages. Solid colours with flat facets for depth
 * (no gradients), in each section's tint, so they read in light and dark.
 */
const INK = '#1A1916';
const PEARL = '#F4EFE6';
const CHAMPAGNE = '#CDB98F';

type ArtProps = { size?: number };

/** Secure Notes: an ochre notebook with an elastic band, ribbon and pencil. */
export function NotebookArt({ size = 150 }: ArtProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 160 160">
      <G transform="rotate(-8 80 80)">
        {/* pages peeking out */}
        <Rect x="44" y="26" width="78" height="108" rx="10" fill="#E9DFCD" />
        <Rect x="44" y="30" width="80" height="104" rx="10" fill={PEARL} />
        {/* cover */}
        <Rect x="36" y="22" width="80" height="112" rx="11" fill="#A97A42" />
        <Rect x="36" y="22" width="14" height="112" rx="7" fill="#8A6232" />
        <Rect x="58" y="44" width="40" height="22" rx="5" fill="#C29457" />
        <Rect x="64" y="51" width="28" height="3.5" rx="1.75" fill="#F2E6D2" />
        <Rect x="64" y="57.5" width="18" height="3.5" rx="1.75" fill="#F2E6D2" opacity="0.7" />
        {/* elastic band */}
        <Rect x="100" y="20" width="6" height="116" rx="3" fill={INK} />
        {/* ribbon */}
        <Path d="M84 132 v18 l5 -5 l5 5 v-18 z" fill="#B0645F" />
      </G>
      {/* pencil */}
      <G transform="rotate(38 120 108)">
        <Rect x="114" y="62" width="11" height="62" rx="2" fill={CHAMPAGNE} />
        <Rect x="114" y="62" width="11" height="10" rx="2" fill="#B0645F" />
        <Rect x="114" y="72" width="11" height="4" fill="#9C9384" />
        <Path d="M114 124 h11 l-5.5 12 z" fill="#E8D7B6" />
        <Path d="M117.6 131.6 h3.8 l-1.9 4.4 z" fill={INK} />
      </G>
    </Svg>
  );
}

/** Passwords: a ring with two keys and a leather tag. */
export function KeyringArt({ size = 150 }: ArtProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 160 160">
      <Circle cx="68" cy="50" r="24" fill="none" stroke={CHAMPAGNE} strokeWidth="6" />
      <Circle cx="68" cy="50" r="24" fill="none" stroke="#B8A479" strokeWidth="2" strokeDasharray="4 70" />
      {/* tag */}
      <G transform="rotate(-24 50 80)">
        <Rect x="30" y="68" width="30" height="46" rx="8" fill="#5F8270" />
        <Circle cx="45" cy="76" r="3.5" fill={PEARL} />
        <Rect x="36" y="92" width="18" height="3" rx="1.5" fill="#A9C2B3" />
        <Rect x="36" y="99" width="12" height="3" rx="1.5" fill="#A9C2B3" />
      </G>
      {/* slate key */}
      <G transform="rotate(28 88 72)">
        <Circle cx="88" cy="70" r="15" fill="#5C6F86" />
        <Circle cx="88" cy="70" r="5.5" fill={PEARL} />
        <Rect x="84" y="82" width="8" height="54" rx="3" fill="#5C6F86" />
        <Rect x="92" y="114" width="8" height="5" rx="1.5" fill="#5C6F86" />
        <Rect x="92" y="124" width="6" height="5" rx="1.5" fill="#5C6F86" />
      </G>
      {/* teal key, in front */}
      <G transform="rotate(-6 100 60)">
        <Circle cx="98" cy="62" r="20" fill="#4F7F84" />
        <Circle cx="98" cy="62" r="20" fill="none" stroke="#3E676B" strokeWidth="3" />
        <Circle cx="98" cy="56" r="6.5" fill={PEARL} />
        <Rect x="93" y="78" width="10" height="64" rx="4" fill="#4F7F84" />
        <Rect x="103" y="116" width="11" height="6" rx="2" fill="#4F7F84" />
        <Rect x="103" y="128" width="8" height="6" rx="2" fill="#4F7F84" />
        <Rect x="96" y="84" width="3" height="50" rx="1.5" fill="#6E9EA2" />
      </G>
    </Svg>
  );
}

/** Medical: a clay first-aid pouch with a pulse card tucked in. */
export function MedKitArt({ size = 150 }: ArtProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 160 160">
      {/* pulse card */}
      <G transform="rotate(10 104 50)">
        <Rect x="70" y="24" width="72" height="54" rx="9" fill={PEARL} />
        <Path
          d="M78 52 h14 l6 -12 l8 24 l6 -14 l5 6 h17"
          fill="none"
          stroke="#B0645F"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
      {/* handle */}
      <Rect x="56" y="44" width="48" height="22" rx="11" fill="none" stroke="#8F4D49" strokeWidth="7" />
      {/* pouch */}
      <Rect x="22" y="58" width="116" height="80" rx="18" fill="#B0645F" />
      <Rect x="22" y="58" width="116" height="16" rx="8" fill="#9C5551" />
      <Rect x="30" y="64" width="100" height="3" rx="1.5" fill="#D99A93" strokeDasharray="4 4" />
      {/* cross */}
      <Rect x="68" y="80" width="24" height="48" rx="6" fill={PEARL} />
      <Rect x="56" y="92" width="48" height="24" rx="6" fill={PEARL} />
      <Circle cx="128" cy="66" r="4" fill={CHAMPAGNE} />
    </Svg>
  );
}

/** Photos: a little stack of prints with a lock on top. */
export function PrintsArt({ size = 150 }: ArtProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 160 160">
      <G transform="rotate(-12 80 86)">
        <Rect x="34" y="34" width="86" height="100" rx="10" fill={PEARL} />
        <Rect x="42" y="42" width="70" height="66" rx="6" fill="#B08A6E" />
      </G>
      <G transform="rotate(9 80 86)">
        <Rect x="40" y="32" width="86" height="100" rx="10" fill={PEARL} />
        <Rect x="48" y="40" width="70" height="66" rx="6" fill="#5F8270" />
      </G>
      <G transform="rotate(-2 80 86)">
        <Rect x="36" y="30" width="88" height="102" rx="10" fill="#FBF8F2" />
        <Rect x="44" y="38" width="72" height="68" rx="6" fill="#86698A" />
        <Circle cx="98" cy="56" r="8" fill="#E3D6E0" />
        <Path
          d="M44 96 l22 -24 l18 18 l10 -9 l22 21 v4 a6 6 0 0 1 -6 6 h-60 a6 6 0 0 1 -6 -6 z"
          fill="#6E5472"
        />
      </G>
      {/* lock */}
      <Circle cx="80" cy="132" r="18" fill={INK} />
      <Rect x="72" y="128" width="16" height="12" rx="3" fill={CHAMPAGNE} />
      <Path d="M75 128 v-4 a5 5 0 0 1 10 0 v4" fill="none" stroke={CHAMPAGNE} strokeWidth="3" />
    </Svg>
  );
}

/** Activity log: a shield with a calm check, over a clipboard of entries. */
export function ShieldLogArt({ size = 150 }: ArtProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 160 160">
      <G transform="rotate(-6 70 84)">
        <Rect x="26" y="34" width="84" height="104" rx="12" fill={PEARL} />
        <Rect x="50" y="26" width="36" height="16" rx="6" fill="#5C6F86" />
        {[58, 78, 98, 118].map((y, i) => (
          <G key={y}>
            <Circle cx="42" cy={y} r="4.5" fill={i === 1 ? '#B8803A' : '#5F8270'} />
            <Rect x="54" y={y - 3} width={i % 2 ? 36 : 46} height="6" rx="3" fill="#D9D2C5" />
          </G>
        ))}
      </G>
      <Path d="M112 58 l30 10 v22 c0 22 -16 34 -30 40 c-14 -6 -30 -18 -30 -40 v-22 z" fill="#5F8270" />
      <Path d="M112 58 l30 10 v22 c0 22 -16 34 -30 40 z" fill="#4E7060" />
      <Path
        d="M99 92 l9 9 l17 -19"
        fill="none"
        stroke={PEARL}
        strokeWidth="6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
