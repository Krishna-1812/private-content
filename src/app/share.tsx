import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, useLocalSearchParams } from 'expo-router';
import {
  Check,
  Copy,
  CreditCard,
  FileText,
  HeartPulse,
  Images,
  Lock,
  MessageSquareText,
  NotebookPen,
  Share2,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn as RFadeIn, LinearTransition } from 'react-native-reanimated';

import { attachmentLabel } from '@/components/docs/AttachmentStrip';
import {
  Button,
  ChoiceChip,
  ConfirmDialog,
  FadeIn,
  GlassCard,
  GradientIcon,
  PressableScale,
  Screen,
  Text,
  toast,
} from '@/components/ui';
import { attachmentAsPhoto } from '@/features/docs/attachments';
import type { DocAttachment } from '@/features/docs/model';
import { usePhotoUri } from '@/features/photos/photoCache';
import { logActivity } from '@/features/security/activity';
import { attachmentFileName, shareAttachments } from '@/features/share/files';
import { shareFiles, shareText, type ShareOutcome } from '@/features/share/out';
import { recordPdfHtml, renderRecordPdf, scanImages } from '@/features/share/pdf';
import {
  chosenFields,
  composeShareText,
  defaultSelection,
  shareSpecFor,
  toggleField,
  type ShareKind,
} from '@/features/share/records';
import { releaseTempFile } from '@/features/media/tempFiles';
import { findItem, useItems } from '@/features/vault/items';
import { copySecret } from '@/lib/secureClipboard';
import { colors, fonts, gradients, radii, shadows, spacing, type GradientName } from '@/theme';

type Mode = 'text' | 'pdf' | 'files';

const KIND: Record<ShareKind, { icon: LucideIcon; gradient: GradientName }> = {
  card: { icon: CreditCard, gradient: 'cards' },
  doc: { icon: FileText, gradient: 'ids' },
  note: { icon: NotebookPen, gradient: 'notes' },
  medical: { icon: HeartPulse, gradient: 'medical' },
};

function ModeTile({
  icon: Icon,
  label,
  hint,
  selected,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  hint: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.95}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      accessibilityHint={hint}
      style={[styles.mode, selected && styles.modeOn]}
    >
      {selected ? (
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.modeIcon}
        >
          <Icon size={20} color="#FFFFFF" strokeWidth={2.3} />
        </LinearGradient>
      ) : (
        <View style={[styles.modeIcon, styles.modeIconOff]}>
          <Icon size={20} color={colors.accentDeep} strokeWidth={2.1} />
        </View>
      )}
      <Text variant="bodyStrong" style={styles.modeLabel}>
        {label}
      </Text>
      <Text variant="caption" tone="muted" numberOfLines={2} align="center">
        {hint}
      </Text>
    </PressableScale>
  );
}

function ScanPick({
  a,
  label,
  selected,
  onPress,
}: {
  a: DocAttachment;
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { uri } = usePhotoUri(a.kind === 'image' ? attachmentAsPhoto(a) : undefined, 'thumb');
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.95}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      style={[styles.scan, selected && styles.scanOn]}
    >
      {a.kind === 'image' && uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="none" />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.scanPdf]}>
          <FileText size={24} color={colors.accentDeep} strokeWidth={1.8} />
        </View>
      )}
      {!selected && <View style={[StyleSheet.absoluteFill, styles.scanDim]} />}
      <View style={styles.scanLabel}>
        <Text style={styles.scanLabelText} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <View style={[styles.tick, selected ? styles.tickOn : styles.tickOff]}>
        {selected && <Check size={12} color="#FFFFFF" strokeWidth={3.4} />}
      </View>
    </PressableScale>
  );
}

/**
 * Share any record — a card, ID, note or Medical ID — as text, a tidy PDF or
 * (for documents) the original scans. You choose exactly which details go.
 */
export default function ShareRecord() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const item = findItem(items, id);
  const spec = useMemo(() => (item ? shareSpecFor(item, items, t as never) : null), [item, items, t]);
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [scans, setScans] = useState<Set<string> | null>(null);
  const [mode, setMode] = useState<Mode>('text');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  if (!spec) return status === 'ready' ? <Redirect href="/" /> : null;

  const chosen = selected ?? defaultSelection(spec);
  const files = spec.attachments;
  const chosenScans = scans ?? new Set(files.map((a) => a.id));
  const label = (a: DocAttachment) => attachmentLabel(t as never, a, files);
  const fields = chosenFields(spec, chosen);
  const text = composeShareText(spec, chosen);
  const pickedFiles = files.filter((a) => chosenScans.has(a.id));
  const pdfImages = pickedFiles.filter((a) => a.kind === 'image');
  const sensitive = fields.some((f) => f.sensitive);
  const { icon, gradient } = KIND[spec.kind];
  const modes: Mode[] = files.length ? ['text', 'pdf', 'files'] : ['text', 'pdf'];

  const empty =
    mode === 'text' ? !text : mode === 'files' ? !pickedFiles.length : !fields.length && !pdfImages.length;

  const report = (o: ShareOutcome) => {
    if (o === 'copied') toast(t('share.copiedInstead'));
    else if (o === 'downloaded') toast(t('share.downloaded'));
    if (o !== 'cancelled') void logActivity('export', `share:${spec.kind}`);
  };

  const send = async () => {
    setConfirm(false);
    try {
      if (mode === 'text') {
        report(await shareText(text, spec.title));
      } else if (mode === 'files') {
        report(
          await shareAttachments(
            pickedFiles.map((a) => ({ a, name: attachmentFileName(a, spec.title, label(a)) })),
            {
              title: spec.title,
              onEach: (i) =>
                setBusy(
                  pickedFiles.length > 1
                    ? t('share.fileOf', { n: i + 1, count: pickedFiles.length })
                    : t('share.preparing'),
                ),
            },
          ),
        );
      } else {
        setBusy(t('share.preparing'));
        const images = await scanImages(pdfImages, label);
        const html = recordPdfHtml(spec, chosen, images, {
          sharedOn: t('share.sharedOn', {
            date: new Date().toLocaleDateString(undefined, {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }),
          }),
        });
        const uri = await renderRecordPdf(html, `${spec.title}.pdf`);
        if (uri) {
          try {
            report(await shareFiles([{ uri, name: `${spec.title}.pdf`, mime: 'application/pdf' }]));
          } finally {
            releaseTempFile(uri);
          }
        } else {
          report('shared');
        }
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const modeInfo: Record<Mode, { icon: LucideIcon; label: string; hint: string }> = {
    text: { icon: MessageSquareText, label: t('share.modeText'), hint: t('share.modeTextHint') },
    pdf: { icon: FileText, label: t('share.modePdf'), hint: t('share.modePdfHint') },
    files: {
      icon: Images,
      label: t('share.modeFiles'),
      hint: t('share.modeFilesHint', { count: files.length }),
    },
  };

  return (
    <Screen back title={t('share.title')} subtitle={t('share.subtitle')}>
      <FadeIn index={0}>
        <GlassCard variant="strong" style={styles.hero}>
          <GradientIcon icon={icon} gradient={gradient} size={52} />
          <View style={styles.flex}>
            <Text variant="overline" tone="muted">
              {spec.subtitle}
            </Text>
            <Text variant="title" numberOfLines={2}>
              {spec.title}
            </Text>
          </View>
        </GlassCard>
      </FadeIn>

      <FadeIn index={1}>
        <Text variant="overline" tone="muted" style={styles.label}>
          {t('share.sendAs')}
        </Text>
        <View style={styles.modes} accessibilityRole="radiogroup">
          {modes.map((m) => (
            <ModeTile key={m} {...modeInfo[m]} selected={mode === m} onPress={() => setMode(m)} />
          ))}
        </View>
      </FadeIn>

      {mode !== 'files' && spec.fields.length > 0 && (
        <FadeIn index={2}>
          <Text variant="overline" tone="muted" style={styles.label}>
            {t('share.include')}
          </Text>
          <View style={styles.chips}>
            {spec.fields.map((f) => {
              const on = chosen.has(f.key);
              return (
                <ChoiceChip
                  key={f.key}
                  label={f.label}
                  selected={on}
                  icon={on ? Check : f.sensitive ? Lock : undefined}
                  onPress={() => setSelected(toggleField(spec, chosen, f.key))}
                />
              );
            })}
          </View>
        </FadeIn>
      )}

      {mode !== 'text' && files.length > 0 && (
        <FadeIn index={3}>
          <Text variant="overline" tone="muted" style={styles.label}>
            {mode === 'pdf' ? t('share.scansInPdf') : t('share.filesToSend')}
          </Text>
          <View style={styles.scans}>
            {(mode === 'pdf' ? files.filter((a) => a.kind === 'image') : files).map((a) => (
              <ScanPick
                key={a.id}
                a={a}
                label={label(a)}
                selected={chosenScans.has(a.id)}
                onPress={() => {
                  const next = new Set(chosenScans);
                  if (next.has(a.id)) next.delete(a.id);
                  else next.add(a.id);
                  setScans(next);
                }}
              />
            ))}
          </View>
          {mode === 'pdf' && files.some((a) => a.kind === 'pdf') && (
            <Text variant="caption" tone="muted" style={styles.hint}>
              {t('share.pdfFilesHint')}
            </Text>
          )}
        </FadeIn>
      )}

      {mode !== 'files' && (
        <FadeIn index={4}>
          <Text variant="overline" tone="muted" style={styles.label}>
            {t('share.preview')}
          </Text>
          <Animated.View layout={LinearTransition.springify().damping(18)}>
            <GlassCard variant="strong" style={styles.preview}>
              {mode === 'pdf' && (
                <LinearGradient
                  colors={gradients[gradient]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.previewBand}
                >
                  <Text variant="overline" color="rgba(255,255,255,0.85)">
                    {spec.subtitle}
                  </Text>
                  <Text variant="headline" color="#FFFFFF" numberOfLines={1}>
                    {spec.title}
                  </Text>
                </LinearGradient>
              )}
              {fields.length === 0 ? (
                <Text variant="callout" tone="muted" align="center" style={styles.previewEmpty}>
                  {t('share.nothing')}
                </Text>
              ) : (
                fields.map((f, i) => (
                  <Animated.View
                    key={f.key}
                    entering={RFadeIn.duration(220)}
                    style={[styles.previewRow, i > 0 && styles.previewDivider]}
                  >
                    {!f.bare && (
                      <Text variant="caption" tone="muted">
                        {f.label}
                      </Text>
                    )}
                    <Text
                      variant={f.bare && f.key === 'title' ? 'headline' : 'body'}
                      style={!f.bare && styles.previewValue}
                      selectable
                    >
                      {f.value}
                    </Text>
                  </Animated.View>
                ))
              )}
              {mode === 'pdf' && pdfImages.length > 0 && (
                <Text variant="caption" tone="accent" style={styles.previewScans}>
                  {t('share.plusScans', { count: pdfImages.length })}
                </Text>
              )}
            </GlassCard>
          </Animated.View>
        </FadeIn>
      )}

      <FadeIn index={5}>
        <View style={styles.note}>
          <ShieldCheck size={15} color={colors.positive} strokeWidth={2.4} />
          <Text variant="caption" tone="muted" style={styles.flex}>
            {t('share.note')}
          </Text>
        </View>
        <View style={styles.actions}>
          <Button
            label={busy ?? t('share.send')}
            icon={Share2}
            size="lg"
            fullWidth
            loading={!!busy}
            disabled={empty || !!busy}
            onPress={() => setConfirm(true)}
          />
          {mode === 'text' && (
            <Button
              label={t('share.copy')}
              icon={Copy}
              variant="ghost"
              fullWidth
              disabled={!text}
              onPress={() =>
                void copySecret(text).then(() => {
                  toast(t('share.copied'));
                  void logActivity('export', `share:${spec.kind}`);
                })
              }
            />
          )}
        </View>
      </FadeIn>

      <ConfirmDialog
        visible={confirm}
        icon={Share2}
        gradient={gradient}
        title={t('share.confirmTitle')}
        body={sensitive ? t('share.confirmSensitive') : t('share.confirmBody')}
        confirmLabel={Platform.OS === 'web' && mode === 'pdf' ? t('share.print') : t('share.send')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirm(false)}
        onConfirm={() => void send()}
      />
    </Screen>
  );
}

const SCAN_W = 104;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginBottom: spacing.xxl },
  label: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  modes: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.xxl },
  mode: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.lg,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderWidth: 1.5,
    borderColor: colors.hairline,
  },
  modeOn: { backgroundColor: '#FFFFFF', borderColor: colors.accent, boxShadow: shadows.glow },
  modeIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  modeIconOff: { backgroundColor: colors.accentSoft },
  modeLabel: { marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xxl },
  scans: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.sm },
  scan: {
    width: SCAN_W,
    height: SCAN_W / 1.4,
    borderRadius: radii.sm,
    overflow: 'hidden',
    backgroundColor: '#E9F1F8',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  scanOn: { borderColor: colors.accent },
  scanPdf: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft },
  scanDim: { backgroundColor: 'rgba(244,248,252,0.55)' },
  scanLabel: {
    position: 'absolute',
    left: 5,
    bottom: 5,
    maxWidth: SCAN_W - 34,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: 'rgba(14,42,63,0.6)',
  },
  scanLabelText: { color: '#FFFFFF', fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14 },
  tick: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  tickOn: { backgroundColor: colors.accent },
  tickOff: { backgroundColor: 'rgba(14,42,63,0.25)' },
  hint: { marginLeft: spacing.xs, marginBottom: spacing.lg },
  preview: { padding: 0, overflow: 'hidden', marginBottom: spacing.md },
  previewBand: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: 2 },
  previewEmpty: { padding: spacing.xl },
  previewRow: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: 2 },
  previewDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  previewValue: { fontFamily: fonts.semibold },
  previewScans: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  note: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.lg },
  actions: { gap: spacing.sm, marginBottom: spacing.xxl },
});
