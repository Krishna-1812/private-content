import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Pencil, Phone, Share2, Siren, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ContactRow } from '@/components/medical/ContactRow';
import { MedicalCard } from '@/components/medical/MedicalCard';
import {
  AuroraBackground,
  Button,
  ConfirmDialog,
  DetailRow,
  FadeIn,
  GlassCard,
  IconButton,
  PressableScale,
  Text,
  toast,
} from '@/components/ui';
import { formatIsoDate } from '@/features/docs/dates';
import { deleteMedicalItem } from '@/features/medical/library';
import { ageFrom, bmi, isMedicalItem, selectContacts, telUri } from '@/features/medical/model';
import { useRecordRecent } from '@/features/vault/useRecordRecent';
import { findItem, useItems } from '@/features/vault/items';
import { copySecret } from '@/lib/secureClipboard';
import { colors, fonts, layout, radii, spacing } from '@/theme';

function Chips({ list, tone }: { list: string[]; tone: 'danger' | 'accent' }) {
  const { t } = useTranslation();
  if (!list.length)
    return (
      <Text variant="callout" tone="muted">
        {t('medical.summary.none')}
      </Text>
    );
  return (
    <View style={styles.chips}>
      {list.map((x) => (
        <View key={x} style={[styles.chip, tone === 'danger' ? styles.chipDanger : styles.chipAccent]}>
          <Text style={[styles.chipText, { color: tone === 'danger' ? '#C0384C' : colors.accentDeep }]}>
            {x}
          </Text>
        </View>
      ))}
    </View>
  );
}

export default function MedicalDetail() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const it = findItem(items, id);
  const m = it && isMedicalItem(it) ? it : undefined;
  const contacts = useMemo(() => selectContacts(items), [items]);
  const [confirm, setConfirm] = useState(false);
  useRecordRecent(id, !!m);

  if (!m) return status === 'ready' ? <Redirect href="/medical" /> : null;
  const d = m.data;
  const cardW = Math.min(Math.min(width, layout.maxContentWidth) - spacing.gutter * 2, 400);
  const age = ageFrom(d.dob);
  const b = bmi(d.heightCm, d.weightKg);

  return (
    <View style={styles.root}>
      <AuroraBackground world="medical" />
      <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
        <IconButton
          icon={ChevronLeft}
          accessibilityLabel={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/medical'))}
        />
        <View style={styles.flex} />
        <IconButton
          icon={Share2}
          accessibilityLabel={t('common.share')}
          onPress={() => router.push({ pathname: '/share', params: { id: m.id } })}
        />
        <IconButton
          icon={Pencil}
          accessibilityLabel={t('common.edit')}
          onPress={() => router.push({ pathname: '/medical/edit', params: { id: m.id } })}
        />
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.huge }]}>
        <FadeIn index={0} style={styles.hero}>
          <MedicalCard data={d} width={cardW} glare />
        </FadeIn>
        <FadeIn index={1} style={styles.section}>
          <Button
            label={t('medical.emergencyCard')}
            icon={Siren}
            variant="danger"
            onPress={() => router.push({ pathname: '/medical/card', params: { id: m.id } })}
            fullWidth
          />
          <Text variant="caption" tone="muted" align="center" style={styles.hint}>
            {t('medical.emergencyHint')}
          </Text>
        </FadeIn>

        <FadeIn index={2} style={styles.section}>
          <View style={styles.stats}>
            {[
              [t('medical.fields.bloodGroup'), d.bloodGroup || '—'],
              [t('medical.fields.dob'), age !== null ? t('medical.summary.age', { count: age }) : '—'],
              ['BMI', b !== null ? String(b) : '—'],
            ].map(([label, value]) => (
              <View key={label} style={styles.stat}>
                <Text style={styles.statValue}>{value}</Text>
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {label}
                </Text>
              </View>
            ))}
          </View>
        </FadeIn>

        <FadeIn index={3} style={styles.section}>
          <GlassCard variant="strong" style={styles.block}>
            <Text variant="overline" tone="muted">
              {t('medical.fields.allergies')}
            </Text>
            <Chips list={d.allergies} tone="danger" />
            <Text variant="overline" tone="muted" style={styles.gap}>
              {t('medical.fields.conditions')}
            </Text>
            <Chips list={d.conditions} tone="accent" />
          </GlassCard>
        </FadeIn>

        {d.medications.length > 0 && (
          <FadeIn index={4} style={styles.section}>
            <Text variant="overline" tone="muted" style={styles.sectionTitle}>
              {t('medical.fields.medications')}
            </Text>
            <GlassCard variant="strong" padding={0}>
              {d.medications.map((x, i) => (
                <DetailRow
                  key={i}
                  label={[x.dose, x.schedule].filter(Boolean).join(' · ') || t('medical.fields.medName')}
                  value={x.name}
                  last={i === d.medications.length - 1}
                />
              ))}
            </GlassCard>
          </FadeIn>
        )}

        {d.doctors.length > 0 && (
          <FadeIn index={5} style={styles.section}>
            <Text variant="overline" tone="muted" style={styles.sectionTitle}>
              {t('medical.fields.doctors')}
            </Text>
            <GlassCard variant="strong" padding={0}>
              {d.doctors.map((x, i) => (
                <DetailRow
                  key={i}
                  label={x.specialty || t('medical.fields.docName')}
                  value={[x.name, x.phone].filter(Boolean).join(' · ')}
                  right={
                    x.phone ? (
                      <PressableScale
                        onPress={() => void Linking.openURL(telUri(x.phone))}
                        scaleTo={0.85}
                        accessibilityLabel={t('medical.callName', { name: x.name })}
                        style={styles.call}
                      >
                        <Phone size={16} color={colors.accentDeep} strokeWidth={2.3} />
                      </PressableScale>
                    ) : undefined
                  }
                  last={i === d.doctors.length - 1}
                />
              ))}
            </GlassCard>
          </FadeIn>
        )}

        {(d.healthId || d.dob || d.notes) && (
          <FadeIn index={6} style={styles.section}>
            <GlassCard variant="strong" padding={0}>
              {d.dob ? (
                <DetailRow
                  label={t('medical.fields.dob')}
                  value={formatIsoDate(d.dob)}
                  last={!d.healthId && !d.notes}
                />
              ) : null}
              {d.healthId ? (
                <DetailRow
                  label={t('medical.fields.healthId')}
                  value={d.healthId}
                  mono
                  onCopy={() => void copySecret(d.healthId).then(() => toast(t('docs.detail.copied')))}
                  copyLabel={t('docs.detail.copy')}
                  last={!d.notes}
                />
              ) : null}
              {d.notes ? <DetailRow label={t('medical.fields.notes')} value={d.notes} last /> : null}
            </GlassCard>
          </FadeIn>
        )}

        {contacts.length > 0 && (
          <FadeIn index={7} style={styles.section}>
            <Text variant="overline" tone="muted" style={styles.sectionTitle}>
              {t('medical.contacts')}
            </Text>
            <View style={styles.list}>
              {contacts.slice(0, 3).map((c) => (
                <ContactRow
                  key={c.id}
                  contact={c}
                  onPress={() => router.push({ pathname: '/medical/contact', params: { id: c.id } })}
                />
              ))}
            </View>
          </FadeIn>
        )}

        <Button
          label={t('common.delete')}
          icon={Trash2}
          variant="ghost"
          onPress={() => setConfirm(true)}
          style={styles.delete}
        />
      </ScrollView>
      <ConfirmDialog
        visible={confirm}
        title={t('medical.detail.deleteTitle')}
        body={t('medical.detail.deleteBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        icon={Trash2}
        destructive
        onConfirm={() =>
          void (async () => {
            await deleteMedicalItem(m.id);
            setConfirm(false);
            toast(t('medical.detail.deleted'));
            router.back();
          })()
        }
        onCancel={() => setConfirm(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.gutter },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.lg,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  hero: { alignItems: 'center', marginBottom: spacing.xl },
  section: { marginBottom: spacing.xl },
  sectionTitle: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  hint: { marginTop: spacing.sm },
  stats: { flexDirection: 'row', gap: spacing.md },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.glassStrong,
    gap: 2,
  },
  statValue: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.text },
  block: { gap: spacing.sm },
  gap: { marginTop: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  chipDanger: { backgroundColor: 'rgba(181,82,74,0.12)' },
  chipAccent: { backgroundColor: colors.accentSoft },
  chipText: { fontFamily: fonts.semibold, fontSize: 14 },
  call: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  list: { gap: spacing.sm },
  delete: { alignSelf: 'center' },
});
