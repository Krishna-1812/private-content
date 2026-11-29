import { useLocalSearchParams } from 'expo-router';
import { Check, Copy, Send, ShieldCheck } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, View } from 'react-native';

import { QrCode } from '@/components/security/QrCode';
import { Button, ChoiceChip, ConfirmDialog, FadeIn, GlassCard, Screen, Text, toast } from '@/components/ui';
import {
  availableShareFields,
  composeShareText,
  defaultShareFields,
  isBankItem,
  upiPayUri,
  type ShareField,
} from '@/features/bank/model';
import { logActivity } from '@/features/security/activity';
import { withAutoLockSuspended } from '@/features/security/session';
import { findItem, useItems } from '@/features/vault/items';
import { copySecret } from '@/lib/secureClipboard';
import { colors, fonts, radii, spacing } from '@/theme';

/** Pick exactly what someone needs to pay you, preview it, then share or copy. */
export default function ShareBankDetails() {
  const { t } = useTranslation();
  const { id, qr } = useLocalSearchParams<{ id: string; qr?: string }>();
  const items = useItems((s) => s.items);
  const it = findItem(items, id);
  const b = it && isBankItem(it) ? it : undefined;
  const [fields, setFields] = useState<ShareField[]>(() => (b ? defaultShareFields(b.data) : []));
  const [vpa, setVpa] = useState(b?.data.upiIds[0] ?? '');
  const [confirm, setConfirm] = useState(false);

  const labels = useMemo(
    () =>
      ({
        holder: t('bank.fields.holder'),
        bank: t('bank.fields.bank'),
        accountNumber: t('bank.fields.accountNumber'),
        ifsc: t('bank.fields.ifsc'),
        accountType: t('bank.fields.accountType'),
        branch: t('bank.fields.branch'),
        swift: t('bank.fields.swift'),
        iban: t('bank.fields.iban'),
        upi: t('bank.fields.upi'),
      }) satisfies Record<ShareField, string>,
    [t],
  );
  if (!b) return null;
  const d = b.data;
  const text = composeShareText(d, fields, labels, t(`bank.types.${d.accountType}`));
  const toggle = (f: ShareField) =>
    setFields((list) => (list.includes(f) ? list.filter((x) => x !== f) : [...list, f]));

  const share = async () => {
    setConfirm(false);
    await withAutoLockSuspended(() => Share.share({ message: text })).catch(() => {});
    void logActivity('export', 'bank');
  };

  return (
    <Screen
      world="bank"
      back
      title={qr === '1' ? t('bank.share.qrTitle') : t('bank.share.title')}
      subtitle={qr === '1' ? undefined : t('bank.share.subtitle')}
    >
      {qr !== '1' && (
        <>
          <FadeIn index={1} style={styles.chips}>
            {availableShareFields(d).map((f) => (
              <ChoiceChip
                key={f}
                label={labels[f]}
                selected={fields.includes(f)}
                icon={fields.includes(f) ? Check : undefined}
                onPress={() => toggle(f)}
              />
            ))}
          </FadeIn>
          <FadeIn index={2}>
            <Text variant="overline" tone="muted" style={styles.label}>
              {t('bank.share.preview')}
            </Text>
            <GlassCard variant="strong" style={styles.preview}>
              <Text style={styles.previewText} selectable>
                {text || '—'}
              </Text>
            </GlassCard>
            <View style={styles.note}>
              <ShieldCheck size={14} color={colors.positive} strokeWidth={2.4} />
              <Text variant="caption" tone="muted" style={styles.flex}>
                {t('bank.share.note')}
              </Text>
            </View>
          </FadeIn>
          <FadeIn index={3} style={styles.actions}>
            <Button
              label={t('bank.share.send')}
              icon={Send}
              onPress={() => setConfirm(true)}
              disabled={!text}
              style={styles.flex}
            />
            <Button
              label={t('bank.share.copy')}
              icon={Copy}
              variant="secondary"
              onPress={() => void copySecret(text).then(() => toast(t('bank.detail.copied')))}
              disabled={!text}
              style={styles.flex}
            />
          </FadeIn>
        </>
      )}

      {d.upiIds.length > 0 && (
        <FadeIn index={4} style={styles.qrWrap}>
          {qr !== '1' && (
            <Text variant="overline" tone="muted" style={styles.label}>
              {t('bank.share.qrTitle')}
            </Text>
          )}
          <GlassCard variant="strong" style={styles.qrCard}>
            {d.upiIds.length > 1 && (
              <View style={styles.chips}>
                {d.upiIds.map((u) => (
                  <ChoiceChip key={u} label={u} selected={vpa === u} onPress={() => setVpa(u)} />
                ))}
              </View>
            )}
            <View style={styles.qr}>
              <QrCode value={upiPayUri(vpa, d.holder)} size={220} />
            </View>
            <Text variant="headline">{d.holder}</Text>
            <Text style={styles.vpa}>{vpa}</Text>
            <Text variant="caption" tone="muted" align="center">
              {t('bank.share.qrHint', { name: d.holder.split(' ')[0] })}
            </Text>
          </GlassCard>
        </FadeIn>
      )}

      <ConfirmDialog
        visible={confirm}
        title={t('bank.share.confirmTitle')}
        body={t('bank.share.confirmBody')}
        confirmLabel={t('bank.share.send')}
        cancelLabel={t('common.cancel')}
        icon={Send}
        gradient="bank"
        onConfirm={() => void share()}
        onCancel={() => setConfirm(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  label: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  preview: { padding: spacing.lg },
  previewText: { fontFamily: fonts.monoMedium, fontSize: 14, lineHeight: 22, color: colors.text },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  actions: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xxl },
  qrWrap: { marginBottom: spacing.xl },
  qrCard: { alignItems: 'center', gap: spacing.sm },
  qr: { padding: spacing.md, borderRadius: radii.lg, backgroundColor: '#FFFFFF', marginBottom: spacing.sm },
  vpa: { fontFamily: fonts.monoMedium, color: colors.accentDeep },
});
