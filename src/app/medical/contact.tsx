import { router, useLocalSearchParams } from 'expo-router';
import { Check, Trash2, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AuroraBackground,
  Button,
  ChoiceChip,
  ConfirmDialog,
  GlassCard,
  IconButton,
  Switch,
  Text,
  TextField,
  toast,
} from '@/components/ui';
import { deleteMedicalItem, saveContact } from '@/features/medical/library';
import { emptyContact, isContactItem, type ContactData } from '@/features/medical/model';
import { findItem, useItems } from '@/features/vault/items';
import { layout, spacing } from '@/theme';

const RELATIONS = ['Mum', 'Dad', 'Partner', 'Sibling', 'Friend', 'Doctor'];

export default function ContactEditor() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const items = useItems((s) => s.items);
  const existing = useMemo(() => {
    const it = findItem(items, id);
    return it && isContactItem(it) ? it : undefined;
  }, [items, id]);
  const [d, setD] = useState<ContactData>(() => existing?.data ?? emptyContact());
  const [confirm, setConfirm] = useState(false);
  const set = (p: Partial<ContactData>) => setD((x) => ({ ...x, ...p }));
  const close = () => (router.canGoBack() ? router.back() : router.replace('/medical'));

  const save = async () => {
    await saveContact(d, existing);
    toast(t('medical.detail.saved'));
    close();
  };

  return (
    <View style={styles.root}>
      <AuroraBackground world="medical" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
          <IconButton icon={X} accessibilityLabel={t('common.close')} onPress={close} />
          <Text variant="headline" style={styles.barTitle}>
            {t('medical.contact')}
          </Text>
          {existing ? (
            <IconButton
              icon={Trash2}
              accessibilityLabel={t('common.delete')}
              onPress={() => setConfirm(true)}
            />
          ) : (
            <View style={styles.spacer} />
          )}
        </View>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 130 }]}
          keyboardShouldPersistTaps="handled"
        >
          <GlassCard variant="strong" style={styles.card}>
            <TextField
              label={t('medical.fields.name')}
              value={d.name}
              onChangeText={(name) => set({ name })}
              autoCapitalize="words"
              autoFocus={!existing}
            />
            <TextField
              label={t('medical.fields.relation')}
              placeholder={t('medical.fields.relationPlaceholder')}
              value={d.relation}
              onChangeText={(relation) => set({ relation })}
            />
            <View style={styles.chips}>
              {RELATIONS.map((r) => (
                <ChoiceChip
                  key={r}
                  label={r}
                  selected={d.relation === r}
                  onPress={() => set({ relation: r })}
                />
              ))}
            </View>
            <TextField
              label={t('medical.fields.phone')}
              value={d.phone}
              onChangeText={(phone) => set({ phone })}
              keyboardType="phone-pad"
            />
            <TextField
              label={t('medical.fields.altPhone')}
              value={d.altPhone}
              onChangeText={(altPhone) => set({ altPhone })}
              keyboardType="phone-pad"
            />
            <View style={styles.toggle}>
              <Text variant="bodyStrong" style={styles.flex}>
                {t('medical.fields.primary')}
              </Text>
              <Switch
                value={d.primary}
                onValueChange={(primary) => set({ primary })}
                accessibilityLabel={t('medical.fields.primary')}
              />
            </View>
            <TextField
              label={t('medical.fields.notes')}
              value={d.notes}
              onChangeText={(notes) => set({ notes })}
              multiline
              style={styles.tall}
            />
          </GlassCard>
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
          <Button
            label={t('common.save')}
            icon={Check}
            onPress={() => void save()}
            disabled={!d.name.trim() || !d.phone.trim()}
            fullWidth
          />
        </View>
      </KeyboardAvoidingView>
      <ConfirmDialog
        visible={confirm}
        title={t('medical.detail.contactDeleteTitle')}
        body={t('medical.detail.deleteBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        icon={Trash2}
        destructive
        onConfirm={() =>
          void (async () => {
            if (existing) await deleteMedicalItem(existing.id);
            setConfirm(false);
            toast(t('medical.detail.deleted'));
            close();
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
  card: { gap: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tall: { height: 90, paddingTop: spacing.md, textAlignVertical: 'top' },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
  },
});
