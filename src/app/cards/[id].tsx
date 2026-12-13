import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import {
  ChevronLeft,
  Copy,
  EyeOff,
  Hand,
  Pencil,
  Phone,
  RotateCw,
  Share2,
  Star,
  Trash2,
} from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useRecordRecent } from '@/features/vault/useRecordRecent';
import { AppState, Linking, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeroTarget } from '@/components/motion/Hero';
import { FlipCard } from '@/components/cards/FlipCard';
import { DesignSuggest } from '@/components/cards/DesignSuggest';
import { PaymentCardArt, PaymentCardBack } from '@/components/cards/PaymentCardArt';
import { cardDesign, withVariant } from '@/features/cards/brands';
import { cardArtFor, fetchCardArt } from '@/features/cards/cardArt';
import {
  AuroraBackground,
  Button,
  Chip,
  ConfirmDialog,
  DetailRow,
  FadeIn,
  GlassCard,
  IconButton,
  PressableScale,
  Text,
  toast,
} from '@/components/ui';
import { NETWORKS, expiryEnd, formatCardNumber, parseExpiry } from '@/features/cards/cardNumber';
import { cardTitle, isCardItem } from '@/features/cards/model';
import { useExpiryLabel } from '@/features/cards/useExpiryLabel';
import { findItem, useItems } from '@/features/vault/items';
import { copySecret } from '@/lib/secureClipboard';
import { haptics } from '@/lib/haptics';
import { colors, layout, spacing } from '@/theme';

/** How long a long press keeps the card's details on show. */
const REVEAL_SECONDS = 15;

export default function CardDetail() {
  const { t, i18n } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const put = useItems((s) => s.put);
  const remove = useItems((s) => s.remove);
  const expiryLabel = useExpiryLabel();

  const [flipped, setFlipped] = useState(false);
  // Seconds left on a reveal (0 = hidden). A long press shows the details; they
  // stay after the finger lifts, then hide on their own, on a tap, or on leaving.
  const [revealLeft, setRevealLeft] = useState(0);
  const revealed = revealLeft > 0;
  const hide = useCallback(() => setRevealLeft(0), []);
  useEffect(() => {
    if (!revealed) return;
    const timer = setInterval(() => setRevealLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(timer);
  }, [revealed]);
  useFocusEffect(useCallback(() => hide, [hide]));
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state !== 'active' && hide());
    return () => sub.remove();
  }, [hide]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const item = findItem(items, id);
  useRecordRecent(id, !!item);
  if (!item || !isCardItem(item)) {
    if (status !== 'ready' || deleting) return <View style={styles.root} />;
    return <Redirect href="/cards" />;
  }
  const card = item.data;
  const network = card.network ? NETWORKS[card.network] : null;
  const title = cardTitle(card, network?.label ?? t('cards.title'));
  const cardWidth = Math.min(Math.min(width, layout.maxContentWidth) - spacing.gutter * 2, 380);
  const expiry = expiryLabel(card);
  const parsedExpiry = parseExpiry(card.expiry);
  const kind = t(`cards.kind.${card.kind}`);

  const copy = async (field: string, value: string) => {
    await copySecret(value);
    toast(t('cards.copied', { field }), t('cards.clipboardClears'));
  };

  // A design picked from the suggestions: saved at once, then its picture kept inside the vault.
  const pickDesign = async (variant: string) => {
    haptics.success();
    await put({ ...item, data: withVariant(card, variant) });
    const art = await fetchCardArt(variant);
    const latest = findItem(useItems.getState().items, item.id);
    if (art && latest && isCardItem(latest) && latest.data.variant === variant)
      await put({ ...latest, data: { ...latest.data, art } });
  };

  const toggleFavorite = async () => {
    haptics.select();
    await put({ ...item, favorite: !item.favorite });
  };

  const doDelete = async () => {
    setDeleting(true);
    await remove(item.id);
    toast(t('cards.deleted'));
    router.back();
  };

  const numberMasked = `•••• •••• •••• ${card.number.slice(-4)}`;
  const callSupport = () => void Linking.openURL(`tel:${card.supportPhone.replace(/[^\d+]/g, '')}`);

  return (
    <View style={styles.root}>
      <AuroraBackground world="cards" />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.huge },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <IconButton
            icon={ChevronLeft}
            accessibilityLabel={t('common.back')}
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/cards'))}
          />
          <View style={styles.headerActions}>
            <IconButton
              icon={Star}
              accessibilityLabel={item.favorite ? t('cards.unfavorite') : t('cards.favorite')}
              color={item.favorite ? '#B8803A' : undefined}
              onPress={() => void toggleFavorite()}
            />
            <IconButton
              icon={Share2}
              accessibilityLabel={t('common.share')}
              onPress={() => router.push({ pathname: '/share', params: { id: item.id } })}
            />
            <IconButton
              icon={Pencil}
              accessibilityLabel={t('cards.edit')}
              onPress={() => router.push({ pathname: '/cards/edit', params: { id: item.id } })}
            />
          </View>
        </View>

        <FadeIn index={0} style={styles.titleBlock}>
          <Text variant="display" numberOfLines={1}>
            {title}
          </Text>
          <View style={styles.chips}>
            <Chip label={kind} tone="accent" />
            {network && <Chip label={network.label} tone="neutral" />}
            {expiry && <Chip label={expiry.label} tone={expiry.tone} dot />}
          </View>
        </FadeIn>

        <HeroTarget id={item.id} style={styles.cardWrap}>
          <FlipCard
            width={cardWidth}
            flipped={flipped}
            onTap={() => (revealed ? hide() : setFlipped((f) => !f))}
            onHoldChange={(down) => down && setRevealLeft(REVEAL_SECONDS)}
            accessibilityLabel={title}
            accessibilityHint={t('cards.tapToFlip')}
            front={
              <PaymentCardArt
                width={cardWidth}
                theme={card.theme}
                design={cardDesign(card)}
                art={cardArtFor(card)}
                bankName={card.issuer || card.nickname || network?.label || ''}
                holder={card.holder || ' '}
                number={card.number}
                revealed={revealed}
                expiry={card.expiry || '—'}
                cvv={card.cvv}
                network={card.network}
                kind={kind}
                glare
              />
            }
            back={
              <PaymentCardBack
                width={cardWidth}
                theme={card.theme}
                design={cardDesign(card)}
                cvv={card.cvv}
                revealed={revealed}
                hint={t('cards.holdToReveal').toUpperCase()}
                network={card.network}
                glare
              />
            }
          />
          {revealed ? (
            <PressableScale
              onPress={hide}
              haptic="select"
              accessibilityLabel={t('cards.hideDetails')}
              style={styles.revealPill}
            >
              <EyeOff size={14} color={colors.text} strokeWidth={2.2} />
              <Text variant="caption" style={styles.revealText}>
                {t('cards.hidingIn', { count: revealLeft })}
              </Text>
            </PressableScale>
          ) : (
            <View style={styles.gestureHint}>
              <RotateCw size={13} color={colors.textMuted} strokeWidth={2.2} />
              <Text variant="caption" tone="muted">
                {t('cards.tapToFlip')}
              </Text>
              <Hand size={13} color={colors.textMuted} strokeWidth={2.2} />
            </View>
          )}
        </HeroTarget>

        {!card.variant ? (
          <FadeIn index={2}>
            <GlassCard variant="strong" style={styles.suggest}>
              <DesignSuggest
                kind={card.kind}
                issuer={card.issuer}
                variant={card.variant}
                onPickBank={(issuer) => void put({ ...item, data: { ...card, issuer } })}
                onPickCard={(variant) => void pickDesign(variant)}
                onBrowse={() =>
                  router.push({ pathname: '/cards/edit', params: { id: item.id, design: '1' } })
                }
              />
            </GlassCard>
          </FadeIn>
        ) : null}

        <FadeIn index={2} style={styles.actions}>
          <Button
            label={t('cards.copy') + ' ' + t('cards.fieldNumber').toLowerCase()}
            icon={Copy}
            onPress={() => void copy(t('cards.fieldNumber'), card.number)}
            style={styles.flex}
          />
          {card.supportPhone ? (
            <PressableScale
              onPress={callSupport}
              accessibilityLabel={
                card.issuer ? t('cards.callSupport', { issuer: card.issuer }) : t('cards.callSupportGeneric')
              }
              style={styles.callBtn}
            >
              <Phone size={20} color={colors.positive} strokeWidth={2.2} />
            </PressableScale>
          ) : null}
        </FadeIn>

        <FadeIn index={3}>
          <GlassCard variant="strong" padding={0} style={styles.details}>
            <DetailRow
              label={t('cards.fieldNumber')}
              value={formatCardNumber(card.number, card.network)}
              masked={numberMasked}
              mono
              holdHint={t('cards.holdToReveal')}
              onCopy={() => void copy(t('cards.fieldNumber'), card.number)}
              copyLabel={t('cards.copy')}
            />
            {card.holder ? (
              <DetailRow
                label={t('cards.fieldHolder')}
                value={card.holder}
                onCopy={() => void copy(t('cards.fieldHolder'), card.holder)}
                copyLabel={t('cards.copy')}
              />
            ) : null}
            {card.expiry ? (
              <DetailRow
                label={t('cards.fieldExpiry')}
                value={card.expiry}
                mono
                onCopy={() => void copy(t('cards.fieldExpiry'), card.expiry)}
                copyLabel={t('cards.copy')}
                accessory={
                  parsedExpiry ? (
                    <Text variant="caption" tone="muted">
                      {t('cards.validThrough', {
                        date: expiryEnd(parsedExpiry).toLocaleDateString(i18n.language, {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        }),
                      })}
                    </Text>
                  ) : null
                }
              />
            ) : null}
            {card.cvv ? (
              <DetailRow
                label={t('cards.fieldCvv')}
                value={card.cvv}
                masked={'•'.repeat(card.cvv.length)}
                mono
                holdHint={t('cards.holdToReveal')}
                onCopy={() => void copy(t('cards.fieldCvv'), card.cvv)}
                copyLabel={t('cards.copy')}
              />
            ) : null}
            {card.pin ? (
              <DetailRow
                label={t('cards.fieldPin')}
                value={card.pin}
                masked={'•'.repeat(card.pin.length)}
                mono
                holdHint={t('cards.holdToReveal')}
              />
            ) : null}
            {card.kind === 'credit' && card.creditLimit ? (
              <DetailRow label={t('cards.fieldLimit')} value={card.creditLimit} />
            ) : null}
            {card.kind === 'credit' && card.billDueDay ? (
              <DetailRow
                label={t('cards.fieldDueDay')}
                value={t('cards.billDue', { day: card.billDueDay })}
              />
            ) : null}
            {card.supportPhone ? (
              <DetailRow
                label={t('cards.fieldPhone')}
                value={card.supportPhone}
                right={
                  <PressableScale
                    onPress={callSupport}
                    haptic="select"
                    scaleTo={0.88}
                    accessibilityLabel={t('cards.callSupportGeneric')}
                    style={styles.miniCall}
                  >
                    <Phone size={16} color={colors.positive} strokeWidth={2.2} />
                  </PressableScale>
                }
              />
            ) : null}
            {card.notes ? <DetailRow label={t('cards.fieldNotes')} value={card.notes} last /> : null}
          </GlassCard>
        </FadeIn>

        <FadeIn index={4} style={styles.footer}>
          <Text variant="caption" tone="faint" align="center">
            {t('cards.lastUpdated', {
              date: new Date(item.updatedAt).toLocaleDateString(i18n.language, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }),
            })}
          </Text>
          <Button
            label={t('cards.delete')}
            icon={Trash2}
            variant="danger"
            onPress={() => setConfirmDelete(true)}
            style={styles.delete}
          />
        </FadeIn>
      </ScrollView>

      <ConfirmDialog
        visible={confirmDelete}
        icon={Trash2}
        title={t('cards.deleteTitle')}
        body={t('cards.deleteBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void doDelete()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  suggest: { marginTop: spacing.lg },
  root: { flex: 1, backgroundColor: colors.background },
  content: {
    paddingHorizontal: spacing.gutter,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerActions: { flexDirection: 'row', gap: spacing.sm },
  titleBlock: { marginTop: spacing.xl, gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  cardWrap: { alignItems: 'center', marginTop: spacing.xxl },
  gestureHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 32,
    marginTop: spacing.lg - 4,
  },
  revealPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 32,
    marginTop: spacing.lg - 4,
    paddingHorizontal: spacing.md + 2,
    borderRadius: 16,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
  },
  revealText: { color: colors.text, fontVariant: ['tabular-nums'] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xxl },
  flex: { flex: 1 },
  callBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(95,130,112,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniCall: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(95,130,112,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  details: { marginTop: spacing.xxl, overflow: 'hidden' },
  footer: { marginTop: spacing.xxl, gap: spacing.lg, alignItems: 'center' },
  delete: { alignSelf: 'stretch' },
});
