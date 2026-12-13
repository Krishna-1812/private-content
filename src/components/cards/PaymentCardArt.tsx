import { Nfc } from 'lucide-react-native';
import { useId, useState, type ReactNode } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Rect, Stop } from 'react-native-svg';

import { GlassRim } from '@/components/glass/GlassRim';
import { Text } from '@/components/ui/Text';
import { cardGroups } from '@/features/cards/cardNumber';
import type { CardDesign } from '@/features/cards/catalog/types';
import { fonts } from '@/theme';

import { CardDesignArt } from './CardDesignArt';
import { CARD_THEMES, isLightTheme, type CardThemeName } from './cardThemes';

export { CARD_THEMES, type CardThemeName } from './cardThemes';

export const CARD_ASPECT = 1.586; // ISO/IEC 7810 ID-1

const GRAIN = require('../../../assets/textures/grain.png') as number;

export interface PaymentCardArtProps {
  width: number;
  theme?: CardThemeName;
  bankName?: string;
  holder?: string;
  /** Full card number (digits). Masked unless `revealed`. */
  number?: string;
  /** Used when no full number is given (sample cards). */
  last4?: string;
  revealed?: boolean;
  expiry?: string;
  /** Shown on the front next to the expiry while revealed. */
  cvv?: string;
  network?: string | null;
  kind?: string;
  /** Replaces the kind label at the top-right (e.g. "•• 4242" in the wallet stack). */
  topRight?: string;
  /** Catches the light like a real card: a tilt-following specular and lit rim. */
  glare?: boolean;
  style?: StyleProp<ViewStyle>;
  /** The chosen real card's colours (from the catalogue); replaces the theme. */
  design?: CardDesign | null;
  /** The real card's picture (data: URI or URL). The front then shows just the picture and the last 4 digits. */
  art?: string | null;
}

/** Is a colour light (so text on it should be dark)? */
const isLightInk = (ink: string) => {
  const m = /^#([0-9a-f]{6})/i.exec(ink);
  if (!m) return false;
  const n = parseInt(m[1]!, 16);
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 150;
};

/** Text colours for a card: the design's, or the theme's. */
function inkFor(theme: CardThemeName, design?: CardDesign | null) {
  if (design) {
    const darkText = !isLightInk(design.ink);
    return {
      ink: design.ink,
      sub: design.sub ?? (darkText ? 'rgba(26,25,22,0.6)' : 'rgba(255,255,255,0.78)'),
      lightSurface: darkText,
    };
  }
  const light = isLightTheme(theme);
  return {
    ink: CARD_THEMES[theme].ink,
    sub: light ? 'rgba(26,25,22,0.55)' : 'rgba(255,255,255,0.78)',
    lightSurface: light,
  };
}

function EmvChip({ size, silver = false }: { size: number; silver?: boolean }) {
  // SVG gradient ids are document-global on web: keep each chip's unique.
  const gradientId = `chip${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={size} height={size * 0.76} viewBox="0 0 50 38">
      <Defs>
        <SvgGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={silver ? '#EEF0F2' : '#E9D9A8'} />
          <Stop offset="0.5" stopColor={silver ? '#B9BEC4' : '#C9AA66'} />
          <Stop offset="1" stopColor={silver ? '#DDE1E5' : '#E2CC8E'} />
        </SvgGradient>
      </Defs>
      <Rect
        x="0.5"
        y="0.5"
        width="49"
        height="37"
        rx="7"
        fill={`url(#${gradientId})`}
        stroke={silver ? '#9AA0A7' : '#C49A45'}
        strokeWidth="0.8"
      />
      <Path
        d="M0 13 H16 M0 25 H16 M34 13 H50 M34 25 H50 M16 0 V38 M34 0 V38 M16 19 H34"
        stroke={silver ? '#8A9098' : '#B88A3A'}
        strokeWidth="1"
        fill="none"
        opacity="0.7"
      />
    </Svg>
  );
}

const WORDMARKS: Record<string, { text: string; italic?: boolean; size?: number }> = {
  visa: { text: 'VISA', italic: true },
  rupay: { text: 'RuPay', italic: true, size: 17 },
  amex: { text: 'AMEX', size: 16 },
  discover: { text: 'DISCOVER', size: 12.5 },
  diners: { text: 'Diners', italic: true, size: 15 },
  jcb: { text: 'JCB', size: 17 },
  unionpay: { text: 'UnionPay', size: 13 },
};

/** Generic, brand-neutral network marks. */
export function NetworkMark({
  network,
  color,
  scale,
}: {
  network?: string | null;
  color: string;
  scale: number;
}) {
  if (!network) return null;
  if (network === 'mastercard' || network === 'maestro') {
    const [a, b] = network === 'mastercard' ? ['#D9483B', '#E9A23B'] : ['#3E6FB0', '#D9483B'];
    return (
      <Svg width={44 * scale} height={28 * scale} viewBox="0 0 44 28">
        <Circle cx="15" cy="14" r="13" fill={a} opacity="0.95" />
        <Circle cx="29" cy="14" r="13" fill={b} opacity="0.88" />
      </Svg>
    );
  }
  const mark = WORDMARKS[network] ?? { text: network.toUpperCase(), size: 14 };
  return (
    <Text
      style={{
        color,
        fontFamily: fonts.extrabold,
        fontStyle: mark.italic ? 'italic' : 'normal',
        fontSize: (mark.size ?? 20) * scale,
        letterSpacing: 0.4,
      }}
    >
      {mark.text}
    </Text>
  );
}

/** The solid finish, grain and rim shared by both card faces. */
export function CardSurface({
  width,
  theme,
  children,
  style,
  glare = false,
  design,
  art,
  onArtError,
}: {
  width: number;
  theme: CardThemeName;
  glare?: boolean;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  design?: CardDesign | null;
  /** The real card's picture: fills the face instead of colours and grain. */
  art?: string | null;
  onArtError?: () => void;
}) {
  const t = CARD_THEMES[theme];
  const height = width / CARD_ASPECT;
  const s = width / 340;
  const radius = 22 * s;
  const light = inkFor(theme, design).lightSurface;
  return (
    <View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          boxShadow: `0px ${16 * s}px ${32 * s}px rgba(30, 26, 20, 0.26)`,
        },
        style,
      ]}
    >
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        {art ? (
          <Image
            source={{ uri: art }}
            resizeMode="cover"
            onError={onArtError}
            style={StyleSheet.absoluteFill}
            accessibilityIgnoresInvertColors
          />
        ) : design ? (
          <CardDesignArt design={design} />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: t.colors[0] }]} />
        )}
        {/* A fine grain, like printed card stock (not over a real card's picture). */}
        {art ? null : (
          <Image
            source={GRAIN}
            resizeMode="repeat"
            style={[StyleSheet.absoluteFill, styles.grain, design && styles.grainLight]}
          />
        )}
        <View style={[styles.border, { borderRadius: radius }, (light || !!art) && styles.borderLight]} />
        {glare ? (
          <GlassRim variant={light ? 'regular' : 'tinted'} radius={radius} sheen={light ? 1.2 : 0.9} />
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** A beautifully rendered payment card front. */
export function PaymentCardArt({
  width,
  theme = 'sky',
  bankName = 'Aurora Bank',
  holder = 'YOUR NAME',
  number,
  last4 = '0000',
  revealed = false,
  expiry = 'MM/YY',
  cvv,
  network = 'visa',
  kind = 'Debit',
  topRight,
  style,
  glare = false,
  design,
  art,
}: PaymentCardArtProps) {
  const [artFailed, setArtFailed] = useState<string | null>(null);
  const { ink, sub } = inkFor(theme, design);
  const t = { ink };
  const s = width / 340; // scale relative to the design width
  const label = (topRight ?? kind).toUpperCase();
  const groups =
    number !== undefined ? cardGroups(number, { masked: !revealed }) : ['••••', '••••', '••••', last4];
  const long = groups.join('').length > 16;

  if (art && artFailed !== art) {
    // The real card's own picture, like Apple Wallet: just a small tag with
    // the last four digits (the whole number while it's held to reveal).
    const tail = number !== undefined ? groups[groups.length - 1] : last4;
    const tag = topRight ?? (revealed && number ? groups.join(' ') : `•• ${tail}`);
    return (
      <CardSurface
        width={width}
        theme={theme}
        style={style}
        glare={glare}
        design={design}
        art={art}
        onArtError={() => setArtFailed(art)}
      >
        {revealed && number ? (
          <RevealPlate s={s} groups={groups} holder={holder} expiry={expiry} cvv={cvv} />
        ) : tag.trim() && tag !== '•• ' ? (
          <View
            style={[
              styles.tag,
              {
                left: 14 * s,
                bottom: 13 * s,
                paddingHorizontal: 9 * s,
                paddingVertical: 4 * s,
                borderRadius: 99,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={{
                color: '#FFFFFF',
                fontFamily: fonts.monoMedium,
                fontSize: 12 * s,
                letterSpacing: 1 * s,
              }}
            >
              {tag}
            </Text>
          </View>
        ) : null}
      </CardSurface>
    );
  }

  return (
    <CardSurface width={width} theme={theme} style={style} glare={glare} design={design}>
      <View style={[styles.content, { padding: 20 * s }]}>
        <View style={styles.rowBetween}>
          <Text
            numberOfLines={1}
            style={[
              styles.flex,
              { color: t.ink, fontFamily: fonts.bold, fontSize: 15 * s, letterSpacing: -0.2 },
            ]}
          >
            {bankName}
          </Text>
          <Text
            style={{
              color: topRight ? t.ink : sub,
              fontFamily: topRight ? fonts.monoMedium : fonts.semibold,
              fontSize: (topRight ? 13 : 11) * s,
              letterSpacing: topRight ? 1.2 : 1,
            }}
          >
            {label}
          </Text>
        </View>

        <View style={[styles.row, { gap: 12 * s }]}>
          <EmvChip size={40 * s} />
          <Nfc size={22 * s} color={sub} strokeWidth={2} />
        </View>

        <View style={[styles.row, { gap: (long ? 10 : 16) * s }]}>
          {groups.map((group, i) => (
            <Text
              key={i}
              numberOfLines={1}
              style={{
                color: t.ink,
                fontFamily: fonts.monoMedium,
                fontSize: (long ? 15.5 : 18) * s,
                letterSpacing: 1.6 * s,
              }}
            >
              {group}
            </Text>
          ))}
        </View>

        <View style={[styles.rowBetween, { alignItems: 'flex-end' }]}>
          <View style={[styles.row, styles.flex, { gap: 22 * s }]}>
            <View style={styles.shrink}>
              <Text style={{ color: sub, fontFamily: fonts.semibold, fontSize: 8.5 * s, letterSpacing: 1.2 }}>
                CARD HOLDER
              </Text>
              <Text
                numberOfLines={1}
                style={{ color: t.ink, fontFamily: fonts.semibold, fontSize: 12.5 * s, letterSpacing: 0.6 }}
              >
                {holder}
              </Text>
            </View>
            <View>
              <Text style={{ color: sub, fontFamily: fonts.semibold, fontSize: 8.5 * s, letterSpacing: 1.2 }}>
                EXPIRES
              </Text>
              <Text style={{ color: t.ink, fontFamily: fonts.monoMedium, fontSize: 12.5 * s }}>{expiry}</Text>
            </View>
            {revealed && cvv ? (
              <View>
                <Text
                  style={{ color: sub, fontFamily: fonts.semibold, fontSize: 8.5 * s, letterSpacing: 1.2 }}
                >
                  CVV
                </Text>
                <Text style={{ color: t.ink, fontFamily: fonts.monoMedium, fontSize: 12.5 * s }}>{cvv}</Text>
              </View>
            ) : null}
          </View>
          <NetworkMark network={network} color={t.ink} scale={s} />
        </View>
      </View>
    </CardSurface>
  );
}

/**
 * Revealed details over a real card picture: a dark plate across the lower
 * half, so the number, expiry and CVV read clearly whatever the artwork.
 */
function RevealPlate({
  s,
  groups,
  holder,
  expiry,
  cvv,
}: {
  s: number;
  groups: string[];
  holder: string;
  expiry: string;
  cvv?: string;
}) {
  const label = {
    color: 'rgba(255,255,255,0.62)',
    fontFamily: fonts.semibold,
    fontSize: 8.5 * s,
    letterSpacing: 1.2,
  };
  const value = { color: '#FFFFFF', fontFamily: fonts.monoMedium, fontSize: 13 * s, letterSpacing: 0.6 * s };
  const long = groups.join('').length > 16;
  return (
    <View
      style={[
        styles.plate,
        { left: 10 * s, right: 10 * s, bottom: 10 * s, padding: 14 * s, borderRadius: 14 * s, gap: 10 * s },
      ]}
    >
      <View style={[styles.row, { gap: (long ? 9 : 14) * s }]}>
        {groups.map((group, i) => (
          <Text
            key={i}
            numberOfLines={1}
            style={{
              color: '#FFFFFF',
              fontFamily: fonts.monoMedium,
              fontSize: (long ? 16 : 19) * s,
              letterSpacing: 1.4 * s,
            }}
          >
            {group}
          </Text>
        ))}
      </View>
      <View style={[styles.row, { gap: 20 * s }]}>
        {holder.trim() ? (
          <View style={styles.shrink}>
            <Text style={label}>CARD HOLDER</Text>
            <Text numberOfLines={1} style={[value, { fontFamily: fonts.semibold }]}>
              {holder}
            </Text>
          </View>
        ) : null}
        <View>
          <Text style={label}>EXPIRES</Text>
          <Text style={value}>{expiry}</Text>
        </View>
        {cvv ? (
          <View>
            <Text style={label}>CVV</Text>
            <Text style={value}>{cvv}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The back of the card: stripe, signature panel and CVV. */
export function PaymentCardBack({
  width,
  theme = 'sky',
  cvv,
  revealed = false,
  hint,
  network,
  style,
  glare = false,
  design,
}: {
  width: number;
  design?: CardDesign | null;
  theme?: CardThemeName;
  cvv?: string;
  revealed?: boolean;
  hint?: string;
  network?: string | null;
  style?: StyleProp<ViewStyle>;
  glare?: boolean;
}) {
  const { ink, sub } = inkFor(theme, design);
  const t = { ink };
  const s = width / 340;
  const shown = cvv ? (revealed ? cvv : '•'.repeat(cvv.length)) : '—';

  return (
    <CardSurface width={width} theme={theme} style={style} glare={glare} design={design}>
      <View style={[styles.stripe, { top: 22 * s, height: 44 * s }]} />
      <View style={[styles.backBody, { paddingHorizontal: 20 * s, top: 84 * s }]}>
        <View style={[styles.row, { gap: 10 * s }]}>
          <View style={[styles.signature, { height: 36 * s, borderRadius: 6 * s }]}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={[styles.sigLine, { top: (6 + i * 7) * s }]} />
            ))}
          </View>
          <View style={[styles.cvvBox, { height: 36 * s, minWidth: 64 * s, borderRadius: 6 * s }]}>
            <Text
              style={{
                color: '#1A1916',
                fontFamily: fonts.monoMedium,
                fontSize: 16 * s,
                letterSpacing: 2 * s,
              }}
            >
              {shown}
            </Text>
          </View>
        </View>
        <View style={[styles.rowBetween, { marginTop: 8 * s }]}>
          <Text style={{ color: sub, fontFamily: fonts.semibold, fontSize: 9 * s, letterSpacing: 1.2 }}>
            {hint ?? ''}
          </Text>
          <Text style={{ color: sub, fontFamily: fonts.bold, fontSize: 9 * s, letterSpacing: 1.2 }}>CVV</Text>
        </View>
      </View>
      <View style={[styles.backFooter, { padding: 20 * s }]}>
        <NetworkMark network={network} color={t.ink} scale={s * 0.85} />
      </View>
    </CardSurface>
  );
}

const styles = StyleSheet.create({
  grain: { width: '100%', height: '100%', opacity: 0.9 },
  grainLight: { opacity: 0.45 },
  tag: {
    position: 'absolute',
    backgroundColor: 'rgba(12,12,14,0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  plate: {
    position: 'absolute',
    backgroundColor: 'rgba(12,12,14,0.82)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  border: { ...StyleSheet.absoluteFill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  borderLight: { borderColor: 'rgba(26,25,22,0.08)' },
  content: { flex: 1, justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  stripe: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(12,12,12,0.82)' },
  backBody: { position: 'absolute', left: 0, right: 0 },
  signature: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.92)',
    overflow: 'hidden',
  },
  sigLine: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: 'rgba(26,25,22,0.06)' },
  cvvBox: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  backFooter: { position: 'absolute', right: 0, bottom: 0 },
});
