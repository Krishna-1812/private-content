import { router, useLocalSearchParams } from 'expo-router';
import { Check, Plus, Trash2, X } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '@/components/docs/DateField';
import {
  AuroraBackground,
  Button,
  ChoiceChip,
  FadeIn,
  GlassCard,
  IconButton,
  PressableScale,
  Switch,
  Text,
  TextField,
  toast,
} from '@/components/ui';
import { localDateOrder } from '@/features/docs/locale';
import { saveMedical } from '@/features/medical/library';
import {
  BLOOD_GROUPS,
  emptyMedical,
  isMedicalItem,
  parseList,
  selectMedical,
  type MedicalData,
} from '@/features/medical/model';
import { findItem, useItems } from '@/features/vault/items';
import { colors, layout, spacing } from '@/theme';

function Section({ title, children, index }: { title: string; children: ReactNode; index: number }) {
  return (
    <FadeIn index={index} style={styles.section}>
      <Text variant="overline" tone="muted" style={styles.sectionTitle}>
        {title}
      </Text>
      <GlassCard variant="strong" style={styles.sectionCard}>
        {children}
      </GlassCard>
    </FadeIn>
  );
}

function RemoveButton({ onPress, label }: { onPress: () => void; label: string }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.85} accessibilityLabel={label} style={styles.remove}>
      <Trash2 size={16} color={colors.danger} strokeWidth={2.2} />
    </PressableScale>
  );
}

export default function MedicalEditor() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const items = useItems((s) => s.items);
  const existing = useMemo(() => {
    const it = findItem(items, id);
    return it && isMedicalItem(it) ? it : undefined;
  }, [items, id]);
  const first = selectMedical(items).length === 0;
  const [d, setD] = useState<MedicalData>(() => existing?.data ?? emptyMedical(first ? t('medical.me') : ''));
  const [allergiesText, setAllergiesText] = useState(() => d.allergies.join(', '));
  const [conditionsText, setConditionsText] = useState(() => d.conditions.join(', '));
  const [saving, setSaving] = useState(false);
  const [order] = useState(localDateOrder);
  const set = (p: Partial<MedicalData>) => setD((x) => ({ ...x, ...p }));
  const close = () => (router.canGoBack() ? router.back() : router.replace('/medical'));

  const save = async () => {
    setSaving(true);
    try {
      const saved = await saveMedical(
        { ...d, allergies: parseList(allergiesText), conditions: parseList(conditionsText) },
        existing,
      );
      toast(t('medical.detail.saved'));
      if (existing) close();
      else router.replace({ pathname: '/medical/[id]', params: { id: saved.id } });
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <AuroraBackground world="medical" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
          <IconButton icon={X} accessibilityLabel={t('common.close')} onPress={close} />
          <Text variant="headline" style={styles.barTitle}>
            {t('medical.medicalId')}
          </Text>
          <View style={styles.spacer} />
        </View>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 130 }]}
          keyboardShouldPersistTaps="handled"
        >
          <Section title={t('medical.medicalId')} index={0}>
            <TextField
              label={t('medical.fields.person')}
              placeholder={t('medical.fields.personPlaceholder')}
              value={d.person}
              onChangeText={(person) => set({ person })}
              autoCapitalize="words"
            />
            <DateField
              label={t('medical.fields.dob')}
              value={d.dob}
              order={order}
              onChange={(dob) => set({ dob })}
            />
            <Text variant="overline" tone="muted">
              {t('medical.fields.bloodGroup')}
            </Text>
            <View style={styles.chips}>
              {BLOOD_GROUPS.map((b) => (
                <ChoiceChip
                  key={b}
                  label={b}
                  selected={d.bloodGroup === b}
                  onPress={() => set({ bloodGroup: d.bloodGroup === b ? '' : b })}
                />
              ))}
            </View>
            <View style={styles.row}>
              <View style={styles.flex}>
                <TextField
                  label={t('medical.fields.height')}
                  value={d.heightCm}
                  onChangeText={(heightCm) => set({ heightCm: heightCm.replace(/[^\d.]/g, '') })}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.flex}>
                <TextField
                  label={t('medical.fields.weight')}
                  value={d.weightKg}
                  onChangeText={(weightKg) => set({ weightKg: weightKg.replace(/[^\d.]/g, '') })}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
            <View style={styles.toggle}>
              <Text variant="bodyStrong" style={styles.flex}>
                {t('medical.fields.organDonor')}
              </Text>
              <Switch
                value={d.organDonor}
                onValueChange={(organDonor) => set({ organDonor })}
                accessibilityLabel={t('medical.fields.organDonor')}
              />
            </View>
          </Section>

          <Section title={t('medical.fields.allergies')} index={1}>
            <TextField
              label={t('medical.fields.allergies')}
              placeholder={t('medical.fields.allergiesPlaceholder')}
              value={allergiesText}
              onChangeText={setAllergiesText}
              multiline
              style={styles.tall}
            />
            <TextField
              label={t('medical.fields.conditions')}
              placeholder={t('medical.fields.conditionsPlaceholder')}
              value={conditionsText}
              onChangeText={setConditionsText}
              multiline
              style={styles.tall}
            />
          </Section>

          <Section title={t('medical.fields.medications')} index={2}>
            {d.medications.map((m, i) => (
              <View key={i} style={styles.group}>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <TextField
                      label={t('medical.fields.medName')}
                      value={m.name}
                      onChangeText={(name) =>
                        set({ medications: d.medications.map((x, j) => (j === i ? { ...x, name } : x)) })
                      }
                    />
                  </View>
                  <RemoveButton
                    label={t('docs.editor.remove')}
                    onPress={() => set({ medications: d.medications.filter((_, j) => j !== i) })}
                  />
                </View>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <TextField
                      label={t('medical.fields.medDose')}
                      value={m.dose}
                      onChangeText={(dose) =>
                        set({ medications: d.medications.map((x, j) => (j === i ? { ...x, dose } : x)) })
                      }
                    />
                  </View>
                  <View style={styles.flex}>
                    <TextField
                      label={t('medical.fields.medSchedule')}
                      value={m.schedule}
                      onChangeText={(schedule) =>
                        set({ medications: d.medications.map((x, j) => (j === i ? { ...x, schedule } : x)) })
                      }
                    />
                  </View>
                </View>
              </View>
            ))}
            <Button
              label={t('medical.fields.addMed')}
              icon={Plus}
              variant="ghost"
              onPress={() => set({ medications: [...d.medications, { name: '', dose: '', schedule: '' }] })}
            />
          </Section>

          <Section title={t('medical.fields.doctors')} index={3}>
            {d.doctors.map((m, i) => (
              <View key={i} style={styles.group}>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <TextField
                      label={t('medical.fields.docName')}
                      value={m.name}
                      onChangeText={(name) =>
                        set({ doctors: d.doctors.map((x, j) => (j === i ? { ...x, name } : x)) })
                      }
                    />
                  </View>
                  <RemoveButton
                    label={t('docs.editor.remove')}
                    onPress={() => set({ doctors: d.doctors.filter((_, j) => j !== i) })}
                  />
                </View>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <TextField
                      label={t('medical.fields.docSpecialty')}
                      value={m.specialty}
                      onChangeText={(specialty) =>
                        set({ doctors: d.doctors.map((x, j) => (j === i ? { ...x, specialty } : x)) })
                      }
                    />
                  </View>
                  <View style={styles.flex}>
                    <TextField
                      label={t('medical.fields.docPhone')}
                      value={m.phone}
                      keyboardType="phone-pad"
                      onChangeText={(phone) =>
                        set({ doctors: d.doctors.map((x, j) => (j === i ? { ...x, phone } : x)) })
                      }
                    />
                  </View>
                </View>
              </View>
            ))}
            <Button
              label={t('medical.fields.addDoctor')}
              icon={Plus}
              variant="ghost"
              onPress={() => set({ doctors: [...d.doctors, { name: '', specialty: '', phone: '' }] })}
            />
          </Section>

          <Section title={t('medical.fields.notes')} index={4}>
            <TextField
              label={t('medical.fields.healthId')}
              value={d.healthId}
              onChangeText={(healthId) => set({ healthId })}
              mono
            />
            <TextField
              label={t('medical.fields.notes')}
              value={d.notes}
              onChangeText={(notes) => set({ notes })}
              multiline
              style={styles.tall}
            />
          </Section>
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
          <Button
            label={t('common.save')}
            icon={Check}
            onPress={() => void save()}
            loading={saving}
            disabled={!d.person.trim()}
            fullWidth
          />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.gutter, gap: spacing.md },
  barTitle: { flex: 1, textAlign: 'center' },
  spacer: { width: 44 },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.lg,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  section: { marginBottom: spacing.xl },
  sectionTitle: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  sectionCard: { gap: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  group: {
    gap: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tall: { height: 80, paddingTop: spacing.md, textAlignVertical: 'top' },
  remove: {
    width: 40,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dangerSoft,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
  },
});
