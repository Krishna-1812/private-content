import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Phone, X } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableScale, Text } from '@/components/ui';
import { ageFrom, isMedicalItem, selectContacts, selectMedical, telUri } from '@/features/medical/model';
import { findItem, useItems } from '@/features/vault/items';
import { useShowMode } from '@/lib/useShowMode';
import { fonts, spacing } from '@/theme';

const RED = '#9E3F38';

/** Emergency card: bright, large, and readable by whoever is helping. */
export default function EmergencyCard() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const items = useItems((s) => s.items);
  const it = findItem(items, id);
  // A missing or deleted ID falls back to the first Medical ID, so the card never opens blank.
  const m = it && isMedicalItem(it) ? it : selectMedical(items)[0];
  const contacts = useMemo(() => selectContacts(items).slice(0, 3), [items]);
  useShowMode('hush-emergency');
  if (!m) return <Redirect href="/medical" />;
  const d = m.data;
  const age = ageFrom(d.dob);

  const block = (label: string, value: string) =>
    value ? (
      <View style={styles.block}>
        <Text style={styles.label}>{label.toUpperCase()}</Text>
        <Text style={styles.value}>{value}</Text>
      </View>
    ) : null;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.kicker}>✚ {t('medical.card.title')}</Text>
        <PressableScale
          onPress={() => router.back()}
          scaleTo={0.86}
          accessibilityLabel={t('medical.card.close')}
          style={styles.close}
        >
          <X size={22} color="#FFFFFF" strokeWidth={2.6} />
        </PressableScale>
      </View>
      <ScrollView
        style={styles.sheet}
        contentContainerStyle={[styles.sheetContent, { paddingBottom: insets.bottom + spacing.xxl }]}
      >
        <View style={styles.top}>
          <View style={styles.flex}>
            <Text style={styles.name}>{d.person}</Text>
            {age !== null ? (
              <Text style={styles.age}>
                {t('medical.summary.age', { count: age })}
                {d.organDonor ? ` · ${t('medical.summary.donor')}` : ''}
              </Text>
            ) : null}
          </View>
          <View style={styles.drop}>
            <Text style={styles.bloodLabel}>{t('medical.card.blood')}</Text>
            <Text style={styles.blood}>{d.bloodGroup || '—'}</Text>
          </View>
        </View>
        {block(t('medical.card.allergies'), d.allergies.join(', '))}
        {block(t('medical.card.conditions'), d.conditions.join(', '))}
        {block(
          t('medical.card.medications'),
          d.medications.map((x) => [x.name, x.dose].filter(Boolean).join(' ')).join(', '),
        )}
        {contacts.length > 0 && (
          <View style={styles.block}>
            <Text style={styles.label}>{t('medical.card.contacts').toUpperCase()}</Text>
            {contacts.map((c) => (
              <PressableScale
                key={c.id}
                onPress={() => void Linking.openURL(telUri(c.data.phone))}
                scaleTo={0.97}
                accessibilityLabel={t('medical.callName', { name: c.data.name })}
                style={styles.contact}
              >
                <View style={styles.flex}>
                  <Text style={styles.contactName}>
                    {c.data.name}
                    {c.data.relation ? <Text style={styles.relation}> · {c.data.relation}</Text> : null}
                  </Text>
                  <Text style={styles.phone}>{c.data.phone}</Text>
                </View>
                <View style={styles.callBtn}>
                  <Phone size={22} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2.2} />
                </View>
              </PressableScale>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: RED },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.gutter,
    paddingVertical: spacing.md,
  },
  kicker: { flex: 1, color: '#FFFFFF', fontFamily: fonts.extrabold, fontSize: 22, letterSpacing: 3 },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  sheet: { flex: 1, backgroundColor: '#FFFFFF', borderTopLeftRadius: 32, borderTopRightRadius: 32 },
  sheetContent: { padding: spacing.xxl, gap: spacing.xl },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  name: { fontFamily: fonts.extrabold, fontSize: 32, lineHeight: 38, color: '#1A1A1A' },
  age: { fontFamily: fonts.semibold, fontSize: 18, color: '#555' },
  drop: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: '#FDECEF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: RED,
  },
  bloodLabel: { fontFamily: fonts.bold, fontSize: 10, color: RED, letterSpacing: 0.8 },
  blood: { fontFamily: fonts.extrabold, fontSize: 34, color: RED },
  block: { gap: 6 },
  label: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.6, color: RED },
  value: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 30, color: '#1A1A1A' },
  contact: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  contactName: { fontFamily: fonts.bold, fontSize: 20, color: '#1A1A1A' },
  relation: { fontFamily: fonts.semibold, color: '#666' },
  phone: { fontFamily: fonts.monoMedium, fontSize: 18, color: '#333' },
  callBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#4E7F62',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
