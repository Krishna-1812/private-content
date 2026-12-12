import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronRight, ScanLine, ShieldCheck, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FlipCard } from '@/components/cards/FlipCard';
import { PaymentCardArt, PaymentCardBack } from '@/components/cards/PaymentCardArt';
import { CARD_THEME_NAMES } from '@/components/cards/cardThemes';
import { DesignSuggest } from '@/components/cards/DesignSuggest';
import { ThemePicker } from '@/components/cards/ThemePicker';
import {
  AuroraBackground,
  Button,
  ChoiceChip,
  FadeIn,
  GlassCard,
  GradientIcon,
  IconButton,
  PressableScale,
  Switch,
  Text,
  TextField,
  toast,
} from '@/components/ui';
import { brandFor, cardDesign, withVariant } from '@/features/cards/brands';
import {
  NETWORKS,
  cardNumberProblem,
  cvvLengthFor,
  detectNetwork,
  digitsOnly,
  expiryStatus,
  formatCardNumber,
  formatExpiryInput,
  maxLengthFor,
  parseExpiry,
} from '@/features/cards/cardNumber';
import {
  CARD_ITEM_TYPE,
  CARD_KINDS,
  ISSUER_SUGGESTIONS,
  emptyCard,
  isCardItem,
  normalizeCard,
  selectCards,
  type CardData,
} from '@/features/cards/model';
import { BILL_LEAD_DAYS } from '@/features/cards/reminders';
import { requestReminderPermission } from '@/features/cards/reminderSync';
import { cardArtFor, fetchCardArt } from '@/features/cards/cardArt';
import { designFor, findCatalogCard } from '@/features/cards/catalog';
import { useDesignPick } from '@/features/cards/designPick';
import { useScanStore } from '@/features/cards/scanStore';
import { findItem, useItems } from '@/features/vault/items';
import { haptics } from '@/lib/haptics';
import { colors, layout, palette, spacing } from '@/theme';
import { celebrate } from '@/components/ui/Celebration';
import { withAlpha } from '@/components/glass/presets';
import { glassFace } from '@/components/glass/ClearGlass';

type Field = 'number' | 'holder' | 'expiry' | 'cvv' | 'pin' | 'other';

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

function ToggleRow({
  title,
  subtitle,
  value,
  onChange,
  last,
}: {
  title: string;
  subtitle: string;
  value: boolean;
  onChange: (v: boolean) => void;
  last?: boolean;
}) {
  return (
    <View style={[styles.toggleRow, !last && styles.divider]}>
      <View style={styles.flex}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" tone="muted">
          {subtitle}
        </Text>
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={title} />
    </View>
  );
}

export default function CardEditor() {
  const { t } = useTranslation();
  const { id, scan, design } = useLocalSearchParams<{ id?: string; scan?: string; design?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const items = useItems((s) => s.items);
  const put = useItems((s) => s.put);

  const existing = useMemo(() => {
    const item = findItem(items, id);
    return item && isCardItem(item) ? item : undefined;
    // Only resolve once: later saves shouldn't reset the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const [draft, setDraft] = useState<CardData>(() => {
    if (existing) return { ...emptyCard(), ...existing.data };
    const count = selectCards(items).length;
    return { ...emptyCard(), theme: CARD_THEME_NAMES[count % CARD_THEME_NAMES.length] ?? 'sky' };
  });
  const [focused, setFocused] = useState<Field | null>(null);
  const [manualFlip, setManualFlip] = useState(false);
  const [holding, setHolding] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [remindDenied, setRemindDenied] = useState(false);
  const [issuerFocused, setIssuerFocused] = useState(false);
  const scanOpened = useRef(false);

  const update = (patch: Partial<CardData>) => setDraft((d) => ({ ...d, ...patch }));

  // Apply results coming back from the scanner.
  useFocusEffect(
    useCallback(() => {
      const result = useScanStore.getState().take();
      if (!result) return;
      setDraft((d) => ({
        ...d,
        number: result.number ?? d.number,
        expiry: result.expiry ?? d.expiry,
        holder: result.holder ?? d.holder,
        network: result.number ? detectNetwork(result.number) : d.network,
      }));
      haptics.success();
      toast(t('cards.scanned'));
    }, [t]),
  );

  // A card picked on "Which card is it?" or from the suggestions.
  const applyVariant = useCallback((pickedId: string | null) => {
    const found = findCatalogCard(pickedId);
    if (found) {
      // Keep the card's picture inside the vault so it shows offline.
      void fetchCardArt(found.card.id).then((art) =>
        setDraft((d) => (d.variant === found.card.id ? { ...d, art: art ?? undefined } : d)),
      );
    }
    setDraft((d) => withVariant(d, pickedId));
  }, []);
  useFocusEffect(
    useCallback(() => {
      const pickedId = useDesignPick.getState().take();
      if (pickedId !== undefined) applyVariant(pickedId);
    }, [applyVariant]),
  );
  const picked = findCatalogCard(draft.variant);
  const brand = brandFor(draft.issuer);

  // "Scan a card" shortcuts open the editor with the camera on top.
  useEffect(() => {
    if (scan === '1' && !existing && !scanOpened.current) {
      scanOpened.current = true;
      router.push('/cards/scan');
    }
  }, [scan, existing]);

  // The card advisor's "Which card is it?" opens the editor with the card picker on top.
  useEffect(() => {
    if (design === '1' && !scanOpened.current) {
      scanOpened.current = true;
      router.push({ pathname: '/cards/design', params: { current: draft.variant ?? '' } });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design]);

  const network = detectNetwork(draft.number);
  const requireLuhn = draft.kind !== 'other';
  const numberProblem = cardNumberProblem(draft.number, { requireLuhn });
  const expiryOk = !draft.expiry || !!parseExpiry(draft.expiry);
  const status = expiryStatus(draft.expiry);
  const dueOk = draft.billDueDay == null || (draft.billDueDay >= 1 && draft.billDueDay <= 31);
  const valid = !numberProblem && expiryOk && dueOk;

  const flipped = manualFlip || focused === 'cvv';
  const previewWidth = Math.min(Math.min(width, layout.maxContentWidth) - spacing.gutter * 2, 360);
  const kindLabel = t(`cards.kind.${draft.kind}`);

  const issuerSuggestions = useMemo(() => {
    const q = draft.issuer.trim().toLowerCase();
    return ISSUER_SUGGESTIONS.filter(
      (s) => !q || (s.toLowerCase().includes(q) && s.toLowerCase() !== q),
    ).slice(0, q ? 6 : 12);
  }, [draft.issuer]);

  const setReminder = async (key: 'remindExpiry' | 'remindBill', value: boolean) => {
    update({ [key]: value });
    if (value && Platform.OS !== 'web') {
      const granted = await requestReminderPermission();
      setRemindDenied(!granted);
    }
  };

  const save = async () => {
    setSubmitted(true);
    if (!valid) {
      haptics.error();
      return;
    }
    setSaving(true);
    try {
      const data = normalizeCard(draft);
      const item = await put<CardData>({
        id: existing?.id,
        type: CARD_ITEM_TYPE,
        data,
        favorite: existing?.favorite,
        createdAt: existing?.createdAt,
      });
      if (existing) haptics.success();
      else celebrate({ x: 0.5, y: 0.3 });
      toast(existing ? t('cards.updated') : t('cards.saved'));
      if (existing) router.back();
      else router.replace({ pathname: '/cards/[id]', params: { id: item.id } });
    } catch {
      haptics.error();
      setSaving(false);
    }
  };

  const numberError = submitted && numberProblem ? t(`cards.errorNumber_${numberProblem}`) : undefined;
  const numberHint = network ? t('cards.networkDetected', { network: NETWORKS[network].label }) : undefined;

  return (
    <View style={styles.root}>
      <AuroraBackground world="cards" />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + 120 },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <IconButton icon={X} accessibilityLabel={t('common.close')} onPress={() => router.back()} />
          <Text variant="headline">{existing ? t('cards.editTitle') : t('cards.newTitle')}</Text>
          <View style={styles.headerSpacer} />
        </View>

        <FadeIn index={0} style={styles.preview}>
          <FlipCard
            width={previewWidth}
            flipped={flipped}
            onTap={() => setManualFlip((f) => !f)}
            onHoldChange={setHolding}
            accessibilityLabel={t('cards.tapToFlip')}
            front={
              <PaymentCardArt
                width={previewWidth}
                theme={draft.theme}
                design={cardDesign(draft)}
                art={cardArtFor(draft)}
                bankName={draft.nickname || picked?.bank.short || draft.issuer || t('cards.fieldIssuer')}
                holder={draft.holder.toUpperCase() || t('cards.fieldHolder').toUpperCase()}
                number={draft.number}
                revealed
                expiry={draft.expiry || 'MM/YY'}
                network={network}
                kind={kindLabel}
              />
            }
            back={
              <PaymentCardBack
                width={previewWidth}
                theme={draft.theme}
                design={cardDesign(draft)}
                cvv={draft.cvv}
                revealed={holding}
                hint={t('cards.holdToReveal').toUpperCase()}
                network={network}
              />
            }
          />
        </FadeIn>

        {!existing && (
          <FadeIn index={1}>
            <PressableScale
              onPress={() => router.push('/cards/scan')}
              scaleTo={0.97}
              accessibilityLabel={t('cards.scanCta')}
              style={styles.scanRow}
            >
              <GradientIcon icon={ScanLine} gradient="cards" size={44} />
              <View style={styles.flex}>
                <Text variant="bodyStrong">{t('cards.scanCta')}</Text>
                <Text variant="caption" tone="muted">
                  {t('cards.scanSub')}
                </Text>
              </View>
              <ChevronRight size={20} color={colors.textFaint} strokeWidth={2.2} />
            </PressableScale>
          </FadeIn>
        )}

        <Section title={t('cards.sectionCard')} index={2}>
          <View style={styles.kinds}>
            {CARD_KINDS.map((k) => (
              <ChoiceChip
                key={k}
                label={t(`cards.kind.${k}`)}
                selected={draft.kind === k}
                onPress={() => update({ kind: k })}
              />
            ))}
          </View>
          <DesignSuggest
            kind={draft.kind}
            issuer={draft.issuer}
            variant={draft.variant}
            onPickBank={(issuer) => update({ issuer })}
            onPickCard={applyVariant}
            onBrowse={() =>
              router.push({ pathname: '/cards/design', params: { current: draft.variant ?? '' } })
            }
          />
          <TextField
            label={t('cards.fieldNumber')}
            value={formatCardNumber(draft.number, network)}
            onChangeText={(v) => update({ number: digitsOnly(v, maxLengthFor(detectNetwork(v))) })}
            placeholder="0000 0000 0000 0000"
            keyboardType="number-pad"
            autoComplete="off"
            textContentType="none"
            mono
            maxLength={23}
            error={numberError}
            hint={numberHint}
            onFocus={() => setFocused('number')}
            onBlur={() => setFocused(null)}
          />
          <TextField
            label={t('cards.fieldHolder')}
            value={draft.holder}
            onChangeText={(v) => update({ holder: v })}
            placeholder="ANAYA SHARMA"
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            onFocus={() => setFocused('holder')}
            onBlur={() => setFocused(null)}
          />
          <View style={styles.twoUp}>
            <View style={styles.flex}>
              <TextField
                label={t('cards.fieldExpiry')}
                value={draft.expiry}
                onChangeText={(v) => update({ expiry: formatExpiryInput(v, draft.expiry) })}
                placeholder="MM/YY"
                keyboardType="number-pad"
                autoComplete="off"
                mono
                maxLength={5}
                error={submitted && !expiryOk ? t('cards.errorExpiry') : undefined}
                onFocus={() => setFocused('expiry')}
                onBlur={() => setFocused(null)}
              />
            </View>
            <View style={styles.flex}>
              <TextField
                label={t('cards.fieldCvv')}
                value={draft.cvv}
                onChangeText={(v) => update({ cvv: v.replace(/\D/g, '').slice(0, cvvLengthFor(network)) })}
                placeholder={'•'.repeat(cvvLengthFor(network) === 4 ? 4 : 3)}
                keyboardType="number-pad"
                secureTextEntry
                autoComplete="off"
                textContentType="oneTimeCode"
                mono
                onFocus={() => setFocused('cvv')}
                onBlur={() => setFocused(null)}
              />
            </View>
          </View>
          {status === 'expired' && (
            <Text variant="caption" tone="danger">
              {t('cards.expiredWarning')}
            </Text>
          )}
          <TextField
            label={t('cards.fieldPin')}
            hint={t('cards.fieldPinHint')}
            value={draft.pin}
            onChangeText={(v) => update({ pin: v.replace(/\D/g, '').slice(0, 6) })}
            placeholder="••••"
            keyboardType="number-pad"
            secureTextEntry
            autoComplete="off"
            textContentType="oneTimeCode"
            mono
            onFocus={() => setFocused('pin')}
            onBlur={() => setFocused(null)}
          />
        </Section>

        <Section title={t('cards.sectionStyle')} index={3}>
          <PressableScale
            onPress={() =>
              router.push({ pathname: '/cards/design', params: { current: draft.variant ?? '' } })
            }
            scaleTo={0.98}
            accessibilityRole="button"
            accessibilityLabel={t('cards.design.row')}
            style={styles.designRow}
          >
            <View style={styles.designThumb}>
              {picked ? (
                <PaymentCardArt
                  width={64}
                  design={designFor(picked.card.id)}
                  art={cardArtFor(draft)}
                  topRight=" "
                  bankName=""
                  holder=""
                  last4=""
                  expiry=""
                  network={null}
                  kind=""
                />
              ) : (
                <View style={styles.designThumbEmpty} />
              )}
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {picked
                  ? `${picked.bank.short ?? picked.bank.name} · ${picked.card.name}`
                  : t('cards.design.row')}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {picked ? t('cards.design.change') : t('cards.design.rowHint')}
              </Text>
            </View>
            <ChevronRight size={16} color={colors.textFaint} strokeWidth={2.2} />
          </PressableScale>
          <TextField
            label={t('cards.fieldIssuer')}
            value={draft.issuer}
            onChangeText={(v) => update({ issuer: v })}
            placeholder={t('cards.fieldIssuerPlaceholder')}
            autoCorrect={false}
            onFocus={() => setIssuerFocused(true)}
            onBlur={() => setTimeout(() => setIssuerFocused(false), 150)}
          />
          {(issuerFocused || !draft.issuer) && issuerSuggestions.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="always"
              contentContainerStyle={styles.suggestions}
            >
              {issuerSuggestions.map((s) => (
                <ChoiceChip key={s} label={s} onPress={() => update({ issuer: s })} />
              ))}
            </ScrollView>
          )}
          <TextField
            label={t('cards.fieldNickname')}
            value={draft.nickname}
            onChangeText={(v) => update({ nickname: v })}
            placeholder={t('cards.fieldNicknamePlaceholder')}
          />
          {!picked ? (
            <View style={styles.themeBlock}>
              <Text variant="overline" tone="muted">
                {t('cards.fieldTheme')}
              </Text>
              <ThemePicker
                value={brand && !draft.ownFinish ? null : draft.theme}
                onChange={(theme) => update({ theme, ownFinish: true })}
                bank={brand ? { name: t('cards.bankFinish'), bg: brand.bg, accent: brand.accent } : null}
                onBank={() => update({ ownFinish: false })}
              />
            </View>
          ) : null}
        </Section>

        {draft.kind === 'credit' && (
          <Section title={t('cards.sectionCredit')} index={4}>
            <View style={styles.twoUp}>
              <View style={styles.flex}>
                <TextField
                  label={t('cards.fieldLimit')}
                  value={draft.creditLimit}
                  onChangeText={(v) => update({ creditLimit: v.replace(/[^\d.,]/g, '') })}
                  placeholder="1,00,000"
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={styles.flex}>
                <TextField
                  label={t('cards.fieldDueDay')}
                  value={draft.billDueDay != null ? String(draft.billDueDay) : ''}
                  onChangeText={(v) => {
                    const n = v.replace(/\D/g, '').slice(0, 2);
                    update({ billDueDay: n ? Number(n) : null });
                  }}
                  placeholder="15"
                  keyboardType="number-pad"
                  error={!dueOk ? t('cards.errorDueDay') : undefined}
                  hint={dueOk ? t('cards.fieldDueDayHint') : undefined}
                />
              </View>
            </View>
          </Section>
        )}

        <Section title={t('cards.sectionExtras')} index={5}>
          <TextField
            label={t('cards.fieldPhone')}
            hint={t('cards.fieldPhoneHint')}
            value={draft.supportPhone}
            onChangeText={(v) => update({ supportPhone: v.replace(/[^\d+\-() ]/g, '') })}
            placeholder="1800 202 6161"
            keyboardType="phone-pad"
          />
          <TextField
            label={t('cards.fieldNotes')}
            value={draft.notes}
            onChangeText={(v) => update({ notes: v })}
            multiline
            style={styles.notes}
          />
        </Section>

        <Section title={t('cards.sectionReminders')} index={6}>
          <View style={styles.toggles}>
            <ToggleRow
              title={t('cards.remindExpiry')}
              subtitle={t('cards.remindExpirySub')}
              value={draft.remindExpiry}
              onChange={(v) => void setReminder('remindExpiry', v)}
              last={draft.kind !== 'credit'}
            />
            {draft.kind === 'credit' && (
              <ToggleRow
                title={t('cards.remindBill')}
                subtitle={
                  draft.billDueDay
                    ? t('cards.remindBillSub', { days: BILL_LEAD_DAYS })
                    : t('cards.fieldDueDayHint')
                }
                value={draft.remindBill && !!draft.billDueDay}
                onChange={(v) => void setReminder('remindBill', v && !!draft.billDueDay)}
                last
              />
            )}
          </View>
          <View style={styles.privacy}>
            <ShieldCheck
              size={14}
              color={remindDenied ? colors.warning : colors.positive}
              strokeWidth={2.4}
            />
            <Text variant="caption" tone="muted" style={styles.flex}>
              {remindDenied ? t('cards.remindDenied') : t('cards.remindPrivacy')}
            </Text>
          </View>
        </Section>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]} pointerEvents="box-none">
        <LinearGradient
          colors={[withAlpha(palette.canvas, 0), withAlpha(palette.canvas, 0.92), palette.canvas]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <Button
          label={saving ? t('cards.saving') : t('cards.save')}
          loading={saving}
          onPress={() => void save()}
          disabled={saving}
          size="lg"
          fullWidth
          style={styles.saveBtn}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    paddingHorizontal: spacing.gutter,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerSpacer: { width: 44 },
  preview: { alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.xxl },
  scanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.md + 2,
    borderRadius: 22,
    ...glassFace('strong'),
    boxShadow: '0px 10px 26px rgba(40,36,30,0.10)',
  },
  section: { marginTop: spacing.xxl },
  sectionTitle: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  sectionCard: { gap: spacing.lg },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  twoUp: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  suggestions: { gap: spacing.sm, marginTop: -spacing.sm },
  themeBlock: { gap: spacing.sm },
  designRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
  designThumb: { width: 64, height: 40, borderRadius: 7, overflow: 'hidden' },
  designThumbEmpty: {
    flex: 1,
    borderRadius: 7,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.hairlineStrong,
  },
  notes: { height: 100, paddingTop: spacing.md, textAlignVertical: 'top' },
  toggles: { marginHorizontal: -spacing.xs },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairlineStrong },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: spacing.xxl,
    paddingHorizontal: spacing.gutter,
  },
  saveBtn: { width: '100%', maxWidth: layout.maxContentWidth - spacing.gutter * 2, alignSelf: 'center' },
});
