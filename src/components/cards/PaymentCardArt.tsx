import { LinearGradient } from 'expo-linear-gradient';
import { Nfc } from 'lucide-react-native';
import { useId, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Rect, Stop } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { cardGroups } from '@/features/cards/cardNumber';
import { fonts } from '@/theme';

import { CARD_THEMES, isLightTheme, type CardThemeName } from './cardThemes';

export { CARD_THEMES, type CardThemeName } from './cardThemes';

export const CARD_ASPECT = 1.586; // ISO/IEC 7810 ID-1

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
  network?: string | null;
  kind?: string;
  /** Replaces the kind label at the top-right (e.g. "•• 4242" in the wallet stack). */
  topRight?: string;
  style?: StyleProp<ViewStyle>;
}

function EmvChip({ size }: { size: number }) {
  // SVG gradient ids are document-global on web: keep each chip's unique.
  const gradientId = `chip${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={size} height={size * 0.76} viewBox="0 0 50 38">
      <Defs>
        <SvgGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F6E3A6" />
          <Stop offset="0.5" stopColor="#D9B45F" />
          <Stop offset="1" stopColor="#F2D78C" />
        </SvgGradient>
      </Defs>
      <Rect
        x="0.5"
        y="0.5"
        width="49"
        height="37"
        rx="7"
        fill={`url(#${gradientId})`}
        stroke="#C49A45"
        strokeWidth="0.8"
      />
      <Path
        d="M0 13 H16 M0 25 H16 M34 13 H50 M34 25 H50 M16 0 V38 M34 0 V38 M16 19 H34"
        stroke="#B88A3A"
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
    const [a, b] = network === 'mastercard' ? ['#FF5F3A', '#FFB547'] : ['#3D8BF2', '#FF5F3A'];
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

/** The gradient, light sweeps and rim shared by both card faces. */
export function CardSurface({
  width,
  theme,
  children,
  style,
}: {
  width: number;
  theme: CardThemeName;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const t = CARD_THEMES[theme];
  const height = width / CARD_ASPECT;
  const s = width / 340;
  const radius = 22 * s;
  return (
    <View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          boxShadow: `0px ${18 * s}px ${36 * s}px rgba(29, 92, 140, 0.28)`,
        },
        style,
      ]}
    >
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        <LinearGradient
          colors={t.colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            styles.sweep,
            {
              width: width * 0.9,
              height: width * 0.9,
              borderRadius: width,
              top: -width * 0.55,
              right: -width * 0.35,
            },
          ]}
        />
        <View
          style={[
            styles.sweep,
            {
              width: width * 0.7,
              height: width * 0.7,
              borderRadius: width,
              bottom: -width * 0.5,
              left: -width * 0.25,
              opacity: 0.5,
            },
          ]}
        />
        <LinearGradient
          colors={['rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.border, { borderRadius: radius }]} />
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
  network = 'visa',
  kind = 'Debit',
  topRight,
  style,
}: PaymentCardArtProps) {
  const t = CARD_THEMES[theme];
  const s = width / 340; // scale relative to the design width
  const sub = isLightTheme(theme) ? 'rgba(14,42,63,0.55)' : 'rgba(255,255,255,0.78)';
  const groups =
    number !== undefined ? cardGroups(number, { masked: !revealed }) : ['••••', '••••', '••••', last4];
  const long = groups.join('').length > 16;

  return (
    <CardSurface width={width} theme={theme} style={style}>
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
            {topRight ?? kind.toUpperCase()}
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
          </View>
          <NetworkMark network={network} color={t.ink} scale={s} />
        </View>
      </View>
    </CardSurface>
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
}: {
  width: number;
  theme?: CardThemeName;
  cvv?: string;
  revealed?: boolean;
  hint?: string;
  network?: string | null;
  style?: StyleProp<ViewStyle>;
}) {
  const t = CARD_THEMES[theme];
  const s = width / 340;
  const sub = isLightTheme(theme) ? 'rgba(14,42,63,0.55)' : 'rgba(255,255,255,0.78)';
  const shown = cvv ? (revealed ? cvv : '•'.repeat(cvv.length)) : '—';

  return (
    <CardSurface width={width} theme={theme} style={style}>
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
                color: '#0E2A3F',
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
  sweep: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.12)' },
  border: { ...StyleSheet.absoluteFill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  content: { flex: 1, justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  stripe: { position: 'absolute', left: 0, right: 0, backgroundColor: 'rgba(10,20,30,0.78)' },
  backBody: { position: 'absolute', left: 0, right: 0 },
  signature: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.92)',
    overflow: 'hidden',
  },
  sigLine: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: 'rgba(14,42,63,0.06)' },
  cvvBox: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  backFooter: { position: 'absolute', right: 0, bottom: 0 },
});
