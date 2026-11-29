import { Image } from 'expo-image';
import { FileText, ImagePlus, Paperclip, ScanLine, Share2, X, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { PressableScale, Text } from '@/components/ui';
import { attachmentAsPhoto } from '@/features/docs/attachments';
import type { DocAttachment } from '@/features/docs/model';
import { usePhotoUri } from '@/features/photos/photoCache';
import { colors, fonts, palette, radii, spacing } from '@/theme';

const TILE_W = 128;
const TILE_H = TILE_W / 1.586;

export type AddKind = 'scan' | 'photo' | 'pdf';

function Tile({
  a,
  label,
  onPress,
  onRemove,
  onShare,
}: {
  a: DocAttachment;
  label: string;
  onPress?: () => void;
  onRemove?: () => void;
  onShare?: () => void;
}) {
  const { t } = useTranslation();
  const { uri } = usePhotoUri(a.kind === 'image' ? attachmentAsPhoto(a) : undefined, 'thumb');
  return (
    <Animated.View entering={ZoomIn.springify().damping(16)}>
      <PressableScale onPress={onPress} scaleTo={0.95} accessibilityLabel={label} style={styles.tile}>
        {a.kind === 'image' ? (
          uri ? (
            <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="none" />
          ) : null
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.pdf]}>
            <FileText size={26} color={colors.accentDeep} strokeWidth={1.8} />
            <Text variant="caption" tone="secondary" numberOfLines={1} style={styles.pdfName}>
              {a.name ?? 'PDF'}
            </Text>
          </View>
        )}
        <View style={styles.label}>
          <Text style={styles.labelText}>{label}</Text>
        </View>
      </PressableScale>
      {onShare && !onRemove && (
        <PressableScale
          onPress={onShare}
          scaleTo={0.85}
          hitSlop={8}
          accessibilityLabel={t('share.shareFile', { name: label })}
          style={styles.share}
        >
          <Share2 size={14} color={colors.accentDeep} strokeWidth={2.5} />
        </PressableScale>
      )}
      {onRemove && (
        <PressableScale
          onPress={onRemove}
          scaleTo={0.85}
          accessibilityLabel={`${t('docs.editor.remove')} ${label}`}
          style={styles.remove}
        >
          <X size={13} color="#FFFFFF" strokeWidth={3} />
        </PressableScale>
      )}
    </Animated.View>
  );
}

function AddButton({
  icon: Icon,
  label,
  onPress,
  primary,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.94}
      accessibilityLabel={label}
      style={[styles.add, primary && styles.addPrimary]}
    >
      <Icon size={20} color={primary ? '#FFFFFF' : colors.accentDeep} strokeWidth={2.2} />
      <Text style={[styles.addText, primary && styles.addTextPrimary]} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

export function attachmentLabel(
  t: (k: string, o?: object) => string,
  a: DocAttachment,
  all: DocAttachment[],
) {
  if (a.kind === 'pdf') return t('docs.detail.pdfPages');
  if (a.side === 'front') return t('docs.editor.front');
  if (a.side === 'back') return t('docs.editor.back');
  const n = all.filter((x) => x.kind === 'image' && x.side === 'page').indexOf(a) + 1;
  return `${t('docs.editor.page')} ${n}`;
}

/** Scans and files of a document, with add / remove when editing. */
export function AttachmentStrip({
  attachments,
  busy,
  onAdd,
  onRemove,
  onOpen,
  onShare,
  nextScanLabel,
}: {
  attachments: DocAttachment[];
  busy?: boolean;
  onAdd?: (kind: AddKind) => void;
  onRemove?: (a: DocAttachment) => void;
  onOpen?: (a: DocAttachment) => void;
  /** Shows a share button on each file. */
  onShare?: (a: DocAttachment, label: string) => void;
  nextScanLabel?: string;
}) {
  const { t } = useTranslation();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {attachments.map((a) => {
        const label = attachmentLabel(t as never, a, attachments);
        return (
          <Tile
            key={a.id}
            a={a}
            label={label}
            onPress={onOpen ? () => onOpen(a) : undefined}
            onRemove={onRemove ? () => onRemove(a) : undefined}
            onShare={onShare ? () => onShare(a, label) : undefined}
          />
        );
      })}
      {busy && (
        <View style={[styles.tile, styles.busy]}>
          <ActivityIndicator color={colors.accentDeep} />
          <Text variant="caption" tone="secondary">
            {t('docs.editor.adding')}
          </Text>
        </View>
      )}
      {onAdd && !busy && (
        <View style={styles.adds}>
          <AddButton
            icon={ScanLine}
            label={nextScanLabel ?? t('docs.editor.scan')}
            onPress={() => onAdd('scan')}
            primary
          />
          <View style={styles.addRow}>
            <AddButton icon={ImagePlus} label={t('docs.editor.photo')} onPress={() => onAdd('photo')} />
            <AddButton icon={Paperclip} label={t('docs.editor.pdf')} onPress={() => onAdd('pdf')} />
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.md, paddingVertical: spacing.sm, paddingRight: spacing.lg, alignItems: 'center' },
  tile: {
    width: TILE_W,
    height: TILE_H,
    borderRadius: radii.sm,
    overflow: 'hidden',
    backgroundColor: palette.canvasDeep,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  pdf: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.accentSoft,
  },
  pdfName: { maxWidth: TILE_W - 16 },
  label: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(26,25,22,0.6)',
  },
  labelText: { color: '#FFFFFF', fontFamily: fonts.semibold, fontSize: 11, lineHeight: 15 },
  remove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.danger,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  share: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.glassStrong,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 4px 10px rgba(26,25,22,0.18)',
  },
  busy: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  adds: { gap: spacing.sm },
  addRow: { flexDirection: 'row', gap: spacing.sm },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 36,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  addPrimary: { backgroundColor: colors.accent, borderColor: colors.accent, height: 40 },
  addText: { color: colors.accentDeep, fontFamily: fonts.semibold, fontSize: 13 },
  addTextPrimary: { color: '#FFFFFF' },
});
