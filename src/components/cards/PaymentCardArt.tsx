import { LinearGradient } from 'expo-linear-gradient';
import { Nfc } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Rect, Stop } from 'react-native-svg';

import { Text } from '@/components/ui/Text';
import { fonts } from '@/theme';

export const CARD_ASPECT = 1.586; // ISO/IEC 7810 ID-1

export const CARD_THEMES = {
  sky: { colors: ['#5BBEFF', '#3D8BF2', '#5B6CF0'], ink: '#FFFFFF' },
  mint: { colors: ['#58E3BD', '#22BFA0', '#1E9FC4'], ink: '#FFFFFF' },
  aurora: { colors: ['#A99CFF', '#6EB7FF', '#5BE3C4'], ink: '#FFFFFF' },
  midnight: { colors: ['#1B3550', '#0E2235', '#173E52'], ink: '#EAF6FF' },
  pearl: { colors: ['#FFFFFF', '#EEF6FC', '#DDEEF8'], ink: '#0E2A3F' },
  coral: { colors: ['#FF9A8B', '#FF6F91', '#C56CF0'], ink: '#FFFFFF' },
} as const;

export type CardThemeName = keyof typeof CARD_THEMES;

export interface PaymentCardArtProps {
  width: number;
  theme?: CardThemeName;
  bankName?: string;
  holder?: string;
  last4?: string;
  expiry?: string;
  network?: string;
  kind?: string;
  style?: StyleProp<ViewStyle>;
}

function EmvChip({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 0.76} viewBox="0 0 50 38">
      <Defs>
        <SvgGradient id="chipGold" x1="0" y1="0" x2="1" y2="1">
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
        fill="url(#chipGold)"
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

/** A generic, brand-neutral network mark for previews. */
function NetworkMark({ network, color, scale }: { network?: string; color: string; scale: number }) {
  if (!network) return null;
  if (network === 'mastercard') {
    return (
      <Svg width={44 * scale} height={28 * scale} viewBox="0 0 44 28">
        <Circle cx="15" cy="14" r="13" fill="#FF5F3A" opacity="0.95" />
        <Circle cx="29" cy="14" r="13" fill="#FFB547" opacity="0.9" />
      </Svg>
    );
  }
  return (
    <Text
      style={{
        color,
        fontFamily: fonts.extrabold,
        fontStyle: network === 'visa' ? 'italic' : 'normal',
        fontSize: 20 * scale,
        letterSpacing: network === 'visa' ? 0.5 : 0,
      }}
    >
      {network === 'visa' ? 'VISA' : network === 'rupay' ? 'RuPay' : network.toUpperCase()}
    </Text>
  );
}

/** A beautifully rendered payment card. Pure visual — no sensitive data. */
export function PaymentCardArt({
  width,
  theme = 'sky',
  bankName = 'Hush Bank',
  holder = 'YOUR NAME',
  last4 = '0000',
  expiry = 'MM/YY',
  network = 'visa',
  kind = 'Debit',
  style,
}: PaymentCardArtProps) {
  const t = CARD_THEMES[theme];
  const height = width / CARD_ASPECT;
  const s = width / 340; // scale relative to the design width
  const radius = 22 * s;
  const sub = theme === 'pearl' ? 'rgba(14,42,63,0.55)' : 'rgba(255,255,255,0.78)';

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
        {/* Light sweeps */}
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

      <View style={[styles.content, { padding: 20 * s }]}>
        <View style={styles.rowBetween}>
          <Text style={{ color: t.ink, fontFamily: fonts.bold, fontSize: 15 * s, letterSpacing: -0.2 }}>
            {bankName}
          </Text>
          <Text style={{ color: sub, fontFamily: fonts.semibold, fontSize: 11 * s, letterSpacing: 1 }}>
            {kind.toUpperCase()}
          </Text>
        </View>

        <View style={[styles.row, { gap: 12 * s }]}>
          <EmvChip size={40 * s} />
          <Nfc size={22 * s} color={sub} strokeWidth={2} />
        </View>

        <View style={[styles.row, { gap: 16 * s }]}>
          {['••••', '••••', '••••', last4].map((group, i) => (
            <Text
              key={i}
              numberOfLines={1}
              style={{ color: t.ink, fontFamily: fonts.monoMedium, fontSize: 18 * s, letterSpacing: 1.6 * s }}
            >
              {group}
            </Text>
          ))}
        </View>

        <View style={[styles.rowBetween, { alignItems: 'flex-end' }]}>
          <View style={[styles.row, { gap: 22 * s }]}>
            <View>
              <Text style={{ color: sub, fontFamily: fonts.semibold, fontSize: 8.5 * s, letterSpacing: 1.2 }}>
                CARD HOLDER
              </Text>
              <Text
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
    </View>
  );
}

const styles = StyleSheet.create({
  sweep: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.12)' },
  border: { ...StyleSheet.absoluteFill, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
  content: { flex: 1, justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
