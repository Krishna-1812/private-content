import { LinearGradient } from 'expo-linear-gradient';
import { HeartPulse } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { ageFrom, type MedicalData } from '@/features/medical/model';
import { fonts } from '@/theme';

/** A Medical ID: name, age, blood group in a big drop, the most important allergy. */
export function MedicalCard({ data, width }: { data: MedicalData; width: number }) {
  const { t } = useTranslation();
  const s = width / 340;
  const age = ageFrom(data.dob);
  return (
    <View style={[styles.card, { width, height: width / 1.9, borderRadius: 22 * s }]}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: 22 * s, overflow: 'hidden' }]}>
        <LinearGradient
          colors={['#FF8C9E', '#E8546B']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.watermark, { right: -18 * s, bottom: -22 * s }]}>
          <HeartPulse size={140 * s} color="rgba(255,255,255,0.13)" strokeWidth={1.4} />
        </View>
        <LinearGradient
          colors={['rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 0.6 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.content, { padding: 18 * s }]}>
          <View style={styles.top}>
            <HeartPulse size={16 * s} color="#FFFFFF" strokeWidth={2.4} />
            <Text style={[styles.kicker, { fontSize: 11.5 * s }]}>
              {t('medical.medicalId').toUpperCase()}
            </Text>
          </View>
          <View style={styles.middle}>
            <View style={styles.flex}>
              <Text style={[styles.name, { fontSize: 22 * s }]} numberOfLines={1}>
                {data.person || t('medical.me')}
              </Text>
              <Text style={[styles.sub, { fontSize: 12.5 * s }]} numberOfLines={1}>
                {[
                  age !== null ? t('medical.summary.age', { count: age }) : null,
                  data.organDonor ? t('medical.summary.donor') : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || ' '}
              </Text>
            </View>
            <View style={[styles.drop, { width: 64 * s, height: 64 * s, borderRadius: 32 * s }]}>
              <Text style={[styles.blood, { fontSize: (data.bloodGroup.length > 2 ? 20 : 24) * s }]}>
                {data.bloodGroup || '—'}
              </Text>
            </View>
          </View>
          <Text style={[styles.sub, { fontSize: 12 * s }]} numberOfLines={1}>
            {data.allergies.length ? `${t('medical.card.allergies')}: ${data.allergies.join(', ')}` : ' '}
          </Text>
        </View>
        <View style={[StyleSheet.absoluteFill, styles.rim, { borderRadius: 22 * s }]} pointerEvents="none" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFE3E8', boxShadow: '0px 14px 30px rgba(232,84,107,0.33)' },
  watermark: { position: 'absolute' },
  content: { flex: 1, justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kicker: { color: '#FFFFFF', fontFamily: fonts.bold, letterSpacing: 1.4 },
  middle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  name: { color: '#FFFFFF', fontFamily: fonts.extrabold, letterSpacing: -0.4 },
  sub: { color: 'rgba(255,255,255,0.9)', fontFamily: fonts.semibold },
  drop: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 6px 16px rgba(0,0,0,0.12)',
  },
  blood: { color: '#D8394F', fontFamily: fonts.extrabold },
  rim: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
});
