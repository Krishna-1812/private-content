import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Check, X } from 'lucide-react-native';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '@/components/docs/DateField';
import { SecretInput } from '@/components/passwords/SecretInput';
import { StrengthMeter } from '@/components/passwords/StrengthMeter';
import {
  AuroraBackground,
  Button,
  ChoiceChip,
  FadeIn,
  GlassCard,
  IconButton,
  Switch,
  Text,
  TextField,
  toast,
} from '@/components/ui';
import { localDateOrder } from '@/features/docs/locale';
import { useGeneratedPassword } from '@/features/passwords/handoff';
import { saveSecret } from '@/features/passwords/library';
import {
  checkSeed,
  emptySecret,
  isSecretItem,
  parseCodes,
  parseWords,
  type SecretData,
  type SecretKind,
} from '@/features/passwords/model';
import { findItem, useItems } from '@/features/vault/items';
import { colors, layout, spacing } from '@/theme';

function Section({ title, children, index }: { title?: string; children: ReactNode; index: number }) {
  return (
    <FadeIn index={index} style={styles.section}>
      {title ? (
        <Text variant="overline" tone="muted" style={styles.sectionTitle}>
          {title}
        </Text>
      ) : null}
      <GlassCard variant="strong" style={styles.sectionCard}>
        {children}
      </GlassCard>
    </FadeIn>
  );
}

export default function SecretEditor() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id, kind: kindParam } = useLocalSearchParams<{ id?: string; kind?: SecretKind }>();
  const items = useItems((s) => s.items);
  const existing = useMemo(() => {
    const it = findItem(items, id);
    return it && isSecretItem(it) ? it : undefined;
  }, [items, id]);
  const [draft, setDraft] = useState<SecretData>(() => existing?.data ?? emptySecret(kindParam ?? 'login'));
  const [codesText, setCodesText] = useState(() => draft.codes.map((c) => c.code).join('\n'));
  const [wordsText, setWordsText] = useState(() => draft.words.join(' '));
  const [saving, setSaving] = useState(false);
  const [order] = useState(localDateOrder);
  const set = (patch: Partial<SecretData>) => setDraft((d) => ({ ...d, ...patch }));
  const k = draft.kind;

  // A password picked in the generator.
  useFocusEffect(
    useCallback(() => {
      const pw = useGeneratedPassword.getState().take();
      if (pw) setDraft((d) => ({ ...d, password: pw }));
    }, []),
  );

  const seed = k === 'seed' ? checkSeed(parseWords(wordsText)) : null;
  const titleLabel =
    k === 'wifi'
      ? t('passwords.fields.network')
      : k === 'codes'
        ? t('passwords.fields.service')
        : t('passwords.fields.title');
  const canSave = !!(draft.title.trim() || draft.url.trim() || draft.username.trim());

  const close = () => (router.canGoBack() ? router.back() : router.replace('/passwords'));

  const save = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      const prevUsed = new Map(draft.codes.map((c) => [c.code, c.used]));
      const final: SecretData = {
        ...draft,
        codes:
          k === 'codes'
            ? parseCodes(codesText).map((c) => ({ ...c, used: prevUsed.get(c.code) ?? false }))
            : draft.codes,
        words: k === 'seed' ? parseWords(wordsText) : draft.words,
      };
      const saved = await saveSecret(final, existing);
      toast(t('passwords.detail.saved'));
      if (existing) close();
      else router.replace({ pathname: '/passwords/[id]', params: { id: saved.id } });
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  };

  const password = (
    <View style={styles.pwBlock}>
      <SecretInput
        label={t('passwords.fields.password')}
        value={draft.password}
        onChangeText={(password) => set({ password })}
        onGenerate={() => router.push({ pathname: '/passwords/generator', params: { pick: '1' } })}
        generateLabel={t('passwords.gen.generate')}
        showLabel={t('docs.show.reveal')}
        hideLabel={t('docs.show.hide')}
      />
      <StrengthMeter password={draft.password} />
    </View>
  );

  return (
    <View style={styles.root}>
      <AuroraBackground world="passwords" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
          <IconButton icon={X} accessibilityLabel={t('common.close')} onPress={close} />
          <Text variant="headline" style={styles.barTitle}>
            {existing
              ? t('passwords.editTitle')
              : t('passwords.newTitle', { kind: t(`passwords.kinds.${k}`) })}
          </Text>
          <View style={styles.barSpacer} />
        </View>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 130 }]}
          keyboardShouldPersistTaps="handled"
        >
          <Section index={0}>
            <TextField
              label={titleLabel}
              placeholder={t('passwords.fields.titlePlaceholder')}
              value={draft.title}
              onChangeText={(title) => set({ title })}
              autoCorrect={false}
            />
            {k === 'login' && (
              <>
                <TextField
                  label={t('passwords.fields.username')}
                  value={draft.username}
                  onChangeText={(username) => set({ username })}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  textContentType="username"
                />
                {password}
                <TextField
                  label={t('passwords.fields.url')}
                  placeholder="amazon.in"
                  value={draft.url}
                  onChangeText={(url) => set({ url })}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                />
              </>
            )}
            {k === 'wifi' && (
              <>
                {draft.security !== 'nopass' && password}
                <View style={styles.chips}>
                  {(['WPA', 'WEP', 'nopass'] as const).map((sec) => (
                    <ChoiceChip
                      key={sec}
                      label={t(`passwords.security.${sec}`)}
                      selected={draft.security === sec}
                      onPress={() => set({ security: sec })}
                    />
                  ))}
                </View>
                <View style={styles.toggle}>
                  <Text variant="bodyStrong" style={styles.flex}>
                    {t('passwords.fields.hidden')}
                  </Text>
                  <Switch
                    value={draft.hidden}
                    onValueChange={(hidden) => set({ hidden })}
                    accessibilityLabel={t('passwords.fields.hidden')}
                  />
                </View>
              </>
            )}
            {k === 'codes' && (
              <TextField
                label={t('passwords.fields.codes')}
                placeholder={t('passwords.fields.codesPlaceholder')}
                value={codesText}
                onChangeText={setCodesText}
                multiline
                mono
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.tall}
                hint={
                  codesText.trim()
                    ? t('passwords.codes.left', {
                        left: parseCodes(codesText).length,
                        total: parseCodes(codesText).length,
                      })
                    : undefined
                }
              />
            )}
            {k === 'seed' && (
              <>
                <TextField
                  label={t('passwords.fields.words')}
                  placeholder={t('passwords.fields.wordsPlaceholder')}
                  value={wordsText}
                  onChangeText={setWordsText}
                  multiline
                  mono
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  style={styles.tall}
                  error={
                    seed && seed.result !== 'ok' && seed.result !== 'empty' && seed.result !== 'length'
                      ? t(`passwords.seed.${seed.result}`, { words: seed.unknown.join(', ') })
                      : undefined
                  }
                  warning={seed?.result === 'length' ? t('passwords.seed.length') : undefined}
                  hint={
                    seed?.result === 'ok'
                      ? t('passwords.seed.ok', { count: parseWords(wordsText).length })
                      : undefined
                  }
                />
                <SecretInput
                  label={t('passwords.fields.passphrase')}
                  value={draft.passphrase}
                  onChangeText={(passphrase) => set({ passphrase })}
                  showLabel={t('docs.show.reveal')}
                  hideLabel={t('docs.show.hide')}
                />
                <Text variant="caption" style={{ color: colors.warning }}>
                  {t('passwords.seed.warning')}
                </Text>
              </>
            )}
            {k === 'licence' && (
              <>
                <TextField
                  label={t('passwords.fields.licenseKey')}
                  value={draft.licenseKey}
                  onChangeText={(licenseKey) => set({ licenseKey })}
                  mono
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
                <TextField
                  label={t('passwords.fields.email')}
                  value={draft.email}
                  onChangeText={(email) => set({ email })}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />
                <DateField
                  label={t('passwords.fields.expiryDate')}
                  value={draft.expiryDate}
                  order={order}
                  onChange={(expiryDate) => set({ expiryDate })}
                />
              </>
            )}
          </Section>
          <Section index={1}>
            <TextField
              label={t('passwords.fields.notes')}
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
  section: { marginBottom: spacing.xl },
  sectionTitle: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  sectionCard: { gap: spacing.lg },
  pwBlock: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tall: { height: 120, paddingTop: spacing.md, textAlignVertical: 'top' },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
  },
});
