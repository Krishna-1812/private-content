import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Heart, Pencil, Phone, QrCode as QrIcon, Send, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { haptics } from '@/lib/haptics';
import { useRecordRecent } from '@/features/vault/useRecordRecent';
import { Linking, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BankCard } from '@/components/bank/BankCard';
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
import { deleteBank } from '@/features/bank/library';
import { isBankItem, type BankData } from '@/features/bank/model';
import { bankFromIfsc, maskAccount } from '@/features/bank/validators';
import { useItems, findItem } from '@/features/vault/items';
import { copySecret } from '@/lib/secureClipboard';
import { colors, layout, spacing } from '@/theme';

export default function BankDetail() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const it = findItem(items, id);
  const b = it && isBankItem(it) ? it : undefined;
  useRecordRecent(id, !!b);
  const [revealed, setRevealed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!b) return status === 'ready' ? <Redirect href="/bank" /> : null;
  const d = b.data;
  const cardW = Math.min(Math.min(width, layout.maxContentWidth) - spacing.gutter * 2, 380);

  const copy = async (v: string) => {
    await copySecret(v.replace(/\s/g, ''));
    toast(t('bank.detail.copied'));
  };
  const row = (
    key: keyof BankData,
    value: string,
    opts: { mono?: boolean; masked?: string; last?: boolean; hint?: string } = {},
  ) =>
    value ? (
      <DetailRow
        key={key}
        label={t(`bank.fields.${key}` as 'bank.fields.bank')}
        value={value}
        masked={opts.masked}
        mono={opts.mono}
        holdHint={opts.masked ? t('docs.detail.holdToReveal') : undefined}
        onCopy={() => void copy(value)}
        copyLabel={t('docs.detail.copy')}
        accessory={
          opts.hint ? (
            <Text variant="caption" tone="muted">
              {opts.hint}
            </Text>
          ) : undefined
        }
        last={opts.last}
      />
    ) : null;

  const remove = async () => {
    await deleteBank(b);
    setConfirmDelete(false);
    toast(t('bank.detail.deleted'));
    router.back();
  };

  return (
    <View style={styles.root}>
      <AuroraBackground world="bank" />
      <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
        <IconButton
          icon={ChevronLeft}
          accessibilityLabel={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/bank'))}
        />
        <View style={styles.flex} />
        <IconButton
          icon={Heart}
          accessibilityLabel={t('docs.detail.favorite')}
          color={b.favorite ? '#B5524A' : undefined}
          onPress={() => void useItems.getState().put<BankData>({ ...b, favorite: !b.favorite })}
        />
        <IconButton
          icon={Pencil}
          accessibilityLabel={t('common.edit')}
          onPress={() => router.push({ pathname: '/bank/edit', params: { id: b.id } })}
        />
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.huge }]}>
        <FadeIn index={0} style={styles.hero}>
          <Pressable
            onLongPress={() => {
              haptics.reveal();
              setRevealed(true);
            }}
            onPressOut={() => setRevealed(false)}
            delayLongPress={250}
            accessibilityLabel={t('docs.detail.holdToReveal')}
          >
            <BankCard data={d} width={cardW} revealed={revealed} glare />
          </Pressable>
          <Text variant="caption" tone="muted">
            {t('docs.detail.holdToReveal')}
          </Text>
        </FadeIn>

        <FadeIn index={1} style={styles.actions}>
          <Button
            label={t('bank.detail.share')}
            icon={Send}
            onPress={() => router.push({ pathname: '/bank/share', params: { id: b.id } })}
            style={styles.flex}
          />
          {d.upiIds.length > 0 && (
            <Button
              label={t('bank.detail.receive')}
              icon={QrIcon}
              variant="secondary"
              onPress={() => router.push({ pathname: '/bank/share', params: { id: b.id, qr: '1' } })}
              style={styles.flex}
            />
          )}
        </FadeIn>

        <FadeIn index={2} style={styles.section}>
          <GlassCard variant="strong" padding={0}>
            {row('holder', d.holder)}
            {row('accountNumber', d.accountNumber, { mono: true, masked: maskAccount(d.accountNumber) })}
            {row('ifsc', d.ifsc, { mono: true, hint: bankFromIfsc(d.ifsc) ?? undefined })}
            {row('branch', d.branch)}
            {row('micr', d.micr, { mono: true })}
            {row('swift', d.swift, { mono: true })}
            {row('iban', d.iban, { mono: true, last: true })}
          </GlassCard>
        </FadeIn>

        {d.upiIds.length > 0 && (
          <FadeIn index={3} style={styles.section}>
            <Text variant="overline" tone="muted" style={styles.sectionTitle}>
              {t('bank.fields.upiIds')}
            </Text>
            <GlassCard variant="strong" padding={0}>
              {d.upiIds.map((u, i) => (
                <DetailRow
                  key={u}
                  label={t('bank.fields.upi')}
                  value={u}
                  onCopy={() => void copy(u)}
                  copyLabel={t('docs.detail.copy')}
                  last={i === d.upiIds.length - 1}
                />
              ))}
            </GlassCard>
          </FadeIn>
        )}

        {(d.customerId || d.netBankingId || d.netBankingPassword || d.phone) && (
          <FadeIn index={4} style={styles.section}>
            <Text variant="overline" tone="muted" style={styles.sectionTitle}>
              {t('bank.sections.access')}
            </Text>
            <GlassCard variant="strong" padding={0}>
              {row('customerId', d.customerId, { mono: true })}
              {row('netBankingId', d.netBankingId)}
              {row('netBankingPassword', d.netBankingPassword, { mono: true, masked: '••••••••' })}
              {d.phone ? (
                <DetailRow
                  label={t('bank.fields.phone')}
                  value={d.phone}
                  right={
                    <PressableScale
                      onPress={() => void Linking.openURL(`tel:${d.phone.replace(/\s/g, '')}`)}
                      scaleTo={0.85}
                      accessibilityLabel={t('bank.fields.phone')}
                      style={styles.call}
                    >
                      <Phone size={16} color={colors.accentDeep} strokeWidth={2.3} />
                    </PressableScale>
                  }
                  last
                />
              ) : null}
            </GlassCard>
          </FadeIn>
        )}

        {d.notes ? (
          <FadeIn index={5} style={styles.section}>
            <GlassCard variant="strong">
              <Text variant="body">{d.notes}</Text>
            </GlassCard>
          </FadeIn>
        ) : null}

        <Button
          label={t('common.delete')}
          icon={Trash2}
          variant="ghost"
          onPress={() => setConfirmDelete(true)}
          style={styles.delete}
        />
      </ScrollView>
      <ConfirmDialog
        visible={confirmDelete}
        title={t('bank.detail.deleteTitle')}
        body={t('bank.detail.deleteBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        icon={Trash2}
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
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
  hero: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xl },
  actions: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xl },
  section: { marginBottom: spacing.xl },
  sectionTitle: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  call: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  delete: { alignSelf: 'center' },
});
