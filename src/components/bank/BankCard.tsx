import { LinearGradient } from 'expo-linear-gradient';
import { Landmark } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { BANK_THEMES, bankTitle, type BankData } from '@/features/bank/model';
import { maskAccount } from '@/features/bank/validators';
import { fonts } from '@/theme';

/** A bank account drawn like a premium passbook card. */
export function BankCard({
  data,
  width,
  revealed = false,
}: {
  data: BankData;
  width: number;
  revealed?: boolean;
}) {
  const { t } = useTranslation();
  const s = width / 340;
  const h = width / 1.9;
  const colors = BANK_THEMES[data.theme] ?? BANK_THEMES.ocean;
  const number = revealed
    ? data.accountNumber.replace(/(\d{4})(?=\d)/g, '$1 ')
    : maskAccount(data.accountNumber);
  return (
    <View
      style={[
        styles.card,
        { width, height: h, borderRadius: 22 * s, boxShadow: `0px ${14 * s}px ${30 * s}px ${colors[1]}55` },
      ]}
    >
      <View style={[StyleSheet.absoluteFill, { borderRadius: 22 * s, overflow: 'hidden' }]}>
        <LinearGradient
          colors={colors}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            styles.circle,
            {
              width: width * 0.8,
              height: width * 0.8,
              borderRadius: width,
              top: -width * 0.45,
              right: -width * 0.3,
            },
          ]}
        />
        <View style={[styles.watermark, { right: 14 * s, bottom: -10 * s }]}>
          <Landmark size={96 * s} color="rgba(255,255,255,0.12)" strokeWidth={1.4} />
        </View>
        <LinearGradient
          colors={['rgba(255,255,255,0.25)', 'rgba(255,255,255,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 0.6 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.content, { padding: 18 * s }]}>
          <View style={styles.top}>
            <Text style={[styles.bank, { fontSize: 16 * s }]} numberOfLines={1}>
              {bankTitle(data)}
            </Text>
            <View style={styles.type}>
              <Text style={[styles.typeText, { fontSize: 10.5 * s }]}>
                {t(`bank.types.${data.accountType}`).toUpperCase()}
              </Text>
            </View>
          </View>
          <Text style={[styles.number, { fontSize: 19 * s, letterSpacing: 1.6 * s }]} numberOfLines={1}>
            {number || '—'}
          </Text>
          <View style={styles.bottom}>
            <Text style={[styles.holder, { fontSize: 12.5 * s }]} numberOfLines={1}>
              {data.holder || ' '}
            </Text>
            {data.ifsc ? <Text style={[styles.ifsc, { fontSize: 12 * s }]}>{data.ifsc}</Text> : null}
          </View>
        </View>
        <View style={[StyleSheet.absoluteFill, styles.rim, { borderRadius: 22 * s }]} pointerEvents="none" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#E3EEF8' },
  circle: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.1)' },
  watermark: { position: 'absolute' },
  content: { flex: 1, justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bank: { flex: 1, color: '#FFFFFF', fontFamily: fonts.bold, letterSpacing: -0.2 },
  type: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  typeText: { color: '#FFFFFF', fontFamily: fonts.bold, letterSpacing: 1 },
  number: { color: '#FFFFFF', fontFamily: fonts.monoMedium },
  bottom: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  holder: { flex: 1, color: 'rgba(255,255,255,0.92)', fontFamily: fonts.semibold, letterSpacing: 0.4 },
  ifsc: { color: 'rgba(255,255,255,0.85)', fontFamily: fonts.monoMedium, letterSpacing: 1 },
  rim: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
});
