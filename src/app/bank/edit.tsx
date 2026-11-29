import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Plus, Trash2, X } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BankCard } from '@/components/bank/BankCard';
import { SecretInput } from '@/components/passwords/SecretInput';
import {
  AuroraBackground,
  Button,
  ChoiceChip,
  FadeIn,
  GlassCard,
  IconButton,
  PressableScale,
  Text,
  TextField,
  toast,
} from '@/components/ui';
import { saveBank } from '@/features/bank/library';
import {
  ACCOUNT_TYPES,
  BANK_THEMES,
  BANK_THEME_NAMES,
  emptyBank,
  isBankItem,
  themeForBank,
  type BankData,
} from '@/features/bank/model';
import {
  accountNumberLooksIndian,
  bankFromIfsc,
  ibanValid,
  ifscValid,
  micrValid,
  swiftValid,
  upiValid,
} from '@/features/bank/validators';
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

export default function BankEditor() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const items = useItems((s) => s.items);
  const existing = useMemo(() => {
    const it = findItem(items, id);
    return it && isBankItem(it) ? it : undefined;
  }, [items, id]);
  const [draft, setDraft] = useState<BankData>(() => existing?.data ?? emptyBank());
  const [themeTouched, setThemeTouched] = useState(!!existing);
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<BankData>) => setDraft((d) => ({ ...d, ...patch }));
  const cardW = Math.min(Math.min(width, layout.maxContentWidth) - spacing.gutter * 2, 380);

  const warn = (ok: boolean, v: string, key: string) =>
    v.trim() && !ok ? t(`bank.check.${key}` as 'bank.check.ifsc') : undefined;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/bank'));
  const canSave = !!(draft.accountNumber.trim() || draft.upiIds.some(Boolean) || draft.iban.trim());

  const onIfsc = (ifsc: string) => {
    const bank = bankFromIfsc(ifsc);
    setDraft((d) => {
      const name = !d.bank || d.bank === bankFromIfsc(d.ifsc) ? (bank ?? d.bank) : d.bank;
      return { ...d, ifsc, bank: name, theme: themeTouched || !name ? d.theme : themeForBank(name) };
    });
  };

  const save = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      const saved = await saveBank(draft, existing);
      toast(t('bank.detail.saved'));
      if (existing) close();
      else router.replace({ pathname: '/bank/[id]', params: { id: saved.id } });
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  };

  return (
    <View style={styles.root}>
      <AuroraBackground />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
          <IconButton icon={X} accessibilityLabel={t('common.close')} onPress={close} />
          <Text variant="headline" style={styles.barTitle}>
            {existing ? t('bank.editTitle') : t('bank.newTitle')}
          </Text>
          <View style={styles.barSpacer} />
        </View>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 130 }]}
          keyboardShouldPersistTaps="handled"
        >
          <FadeIn index={0} style={styles.hero}>
            <BankCard data={draft} width={cardW} />
          </FadeIn>

          <Section title={t('bank.sections.account')} index={1}>
            <TextField
              label={t('bank.fields.holder')}
              value={draft.holder}
              onChangeText={(holder) => set({ holder })}
              autoCapitalize="words"
            />
            <TextField
              label={t('bank.fields.accountNumber')}
              value={draft.accountNumber}
              onChangeText={(accountNumber) =>
                set({ accountNumber: accountNumber.replace(/[^\d\sA-Za-z]/g, '') })
              }
              keyboardType="number-pad"
              mono
              maxLength={24}
              warning={warn(
                accountNumberLooksIndian(draft.accountNumber) || /[A-Za-z]/.test(draft.accountNumber),
                draft.accountNumber,
                'account',
              )}
            />
            <TextField
              label={t('bank.fields.ifsc')}
              value={draft.ifsc}
              onChangeText={onIfsc}
              autoCapitalize="characters"
              autoCorrect={false}
              mono
              maxLength={11}
              warning={warn(ifscValid(draft.ifsc), draft.ifsc, 'ifsc')}
              hint={bankFromIfsc(draft.ifsc) ?? undefined}
            />
            <TextField
              label={t('bank.fields.bank')}
              value={draft.bank}
              onChangeText={(bank) => set({ bank })}
              autoCapitalize="words"
            />
            <View style={styles.chips}>
              {ACCOUNT_TYPES.map((a) => (
                <ChoiceChip
                  key={a}
                  label={t(`bank.types.${a}`)}
                  selected={draft.accountType === a}
                  onPress={() => set({ accountType: a })}
                />
              ))}
            </View>
            <TextField
              label={t('bank.fields.nickname')}
              value={draft.nickname}
              onChangeText={(nickname) => set({ nickname })}
            />
          </Section>

          <Section title={t('bank.sections.upi')} index={2}>
            {draft.upiIds.map((u, i) => (
              <View key={i} style={styles.upiRow}>
                <View style={styles.flex}>
                  <TextField
                    label={`${t('bank.fields.upi')} ${draft.upiIds.length > 1 ? i + 1 : ''}`.trim()}
                    value={u}
                    onChangeText={(v) => set({ upiIds: draft.upiIds.map((x, j) => (j === i ? v : x)) })}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    placeholder="name@okhdfcbank"
                    warning={warn(upiValid(u), u, 'upi')}
                  />
                </View>
                <PressableScale
                  onPress={() => set({ upiIds: draft.upiIds.filter((_, j) => j !== i) })}
                  scaleTo={0.85}
                  accessibilityLabel={t('docs.editor.remove')}
                  style={styles.remove}
                >
                  <Trash2 size={16} color={colors.danger} strokeWidth={2.2} />
                </PressableScale>
              </View>
            ))}
            <Button
              label={t('bank.addUpi')}
              icon={Plus}
              variant="ghost"
              onPress={() => set({ upiIds: [...draft.upiIds, ''] })}
            />
          </Section>

          <Section title={t('bank.sections.codes')} index={3}>
            <TextField
              label={t('bank.fields.branch')}
              value={draft.branch}
              onChangeText={(branch) => set({ branch })}
            />
            <TextField
              label={t('bank.fields.micr')}
              value={draft.micr}
              onChangeText={(micr) => set({ micr })}
              keyboardType="number-pad"
              mono
              maxLength={9}
              warning={warn(micrValid(draft.micr), draft.micr, 'micr')}
            />
            <TextField
              label={t('bank.fields.swift')}
              value={draft.swift}
              onChangeText={(swift) => set({ swift })}
              autoCapitalize="characters"
              mono
              maxLength={11}
              warning={warn(swiftValid(draft.swift), draft.swift, 'swift')}
            />
            <TextField
              label={t('bank.fields.iban')}
              value={draft.iban}
              onChangeText={(iban) => set({ iban })}
              autoCapitalize="characters"
              mono
              maxLength={42}
              warning={warn(ibanValid(draft.iban), draft.iban, 'iban')}
            />
          </Section>

          <Section title={t('bank.sections.access')} index={4}>
            <TextField
              label={t('bank.fields.customerId')}
              value={draft.customerId}
              onChangeText={(customerId) => set({ customerId })}
              mono
              autoCapitalize="none"
            />
            <TextField
              label={t('bank.fields.netBankingId')}
              value={draft.netBankingId}
              onChangeText={(netBankingId) => set({ netBankingId })}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <SecretInput
              label={t('bank.fields.netBankingPassword')}
              value={draft.netBankingPassword}
              onChangeText={(netBankingPassword) => set({ netBankingPassword })}
              showLabel={t('docs.show.reveal')}
              hideLabel={t('docs.show.hide')}
            />
            <TextField
              label={t('bank.fields.phone')}
              value={draft.phone}
              onChangeText={(phone) => set({ phone })}
              keyboardType="phone-pad"
            />
          </Section>

          <Section title={t('bank.sections.more')} index={5}>
            <Text variant="overline" tone="muted">
              {t('bank.fields.theme')}
            </Text>
            <View style={styles.chips}>
              {BANK_THEME_NAMES.map((n) => (
                <PressableScale
                  key={n}
                  onPress={() => {
                    setThemeTouched(true);
                    set({ theme: n });
                  }}
                  scaleTo={0.88}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: draft.theme === n }}
                  accessibilityLabel={n}
                  style={[styles.ring, draft.theme === n && styles.ringOn]}
                >
                  <View style={styles.swatch}>
                    <LinearGradient
                      colors={BANK_THEMES[n]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                  </View>
                </PressableScale>
              ))}
            </View>
            <TextField
              label={t('bank.fields.notes')}
              value={draft.notes}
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
            onPress={save}
            loading={saving}
            disabled={!canSave}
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
  barSpacer: { width: 44 },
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
  sectionCard: { gap: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  upiRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  remove: {
    width: 40,
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dangerSoft,
  },
  ring: { padding: 3, borderRadius: 26, borderWidth: 2, borderColor: 'transparent' },
  ringOn: { borderColor: '#3BA8F5' },
  swatch: { width: 40, height: 40, borderRadius: 20, overflow: 'hidden' },
  tall: { height: 96, paddingTop: spacing.md, textAlignVertical: 'top' },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
  },
});
