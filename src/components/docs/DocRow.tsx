import { Image } from 'expo-image';
import { ChevronRight, FileText, Heart, Share2 } from 'lucide-react-native';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { PressableScale, Text } from '@/components/ui';
import { attachmentAsPhoto } from '@/features/docs/attachments';
import { docNumber, frontImage, type DocItem } from '@/features/docs/model';
import { usePhotoUri } from '@/features/photos/photoCache';
import { colors, fonts, palette, radii, shadows, spacing } from '@/theme';

import { TemplateBadge } from './TemplateBadge';
import { useDocExpiryLabel } from './useDocExpiry';

function Thumb({ doc }: { doc: DocItem }) {
  const front = frontImage(doc.data);
  const { uri } = usePhotoUri(front ? attachmentAsPhoto(front) : undefined, 'thumb');
  const pdfs = doc.data.attachments.filter((a) => a.kind === 'pdf').length;
  if (uri) return <Image source={{ uri }} style={styles.thumb} contentFit="cover" cachePolicy="none" />;
  if (pdfs)
    return (
      <View style={[styles.thumb, styles.pdf]}>
        <FileText size={18} color={colors.accentDeep} strokeWidth={2} />
      </View>
    );
  return null;
}

/** A document in the list: badge, name, whose it is, masked number, expiry. */
export const DocRow = memo(function DocRow({
  doc,
  onPress,
  onShare,
}: {
  doc: DocItem;
  onPress: () => void;
  onShare?: () => void;
}) {
  const { t } = useTranslation();
  const expiry = useDocExpiryLabel()(doc.data);
  const templateName = t(`docs.templates.${doc.data.template}.name` as 'docs.templates.custom.name');
  const title = doc.data.title || templateName;
  const number = docNumber(doc.data, { masked: true });
  const sub = [doc.data.title ? templateName : null, doc.data.owner || doc.data.fields.name, number]
    .filter(Boolean)
    .join(' · ');
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      accessibilityLabel={`${title}, ${sub}`}
      style={styles.row}
    >
      <TemplateBadge template={doc.data.template} size={50} />
      <View style={styles.text}>
        <View style={styles.titleRow}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.flexShrink}>
            {title}
          </Text>
          {doc.favorite && <Heart size={13} color="#B5524A" fill="#B5524A" strokeWidth={2.4} />}
        </View>
        {sub ? (
          <Text variant="caption" tone="muted" numberOfLines={1} style={number ? styles.mono : undefined}>
            {sub}
          </Text>
        ) : null}
        {expiry && expiry.state !== 'ok' && (
          <View style={[styles.chip, expiry.state === 'expired' ? styles.chipRed : styles.chipAmber]}>
            <Text
              style={[styles.chipText, { color: expiry.state === 'expired' ? colors.danger : '#94672C' }]}
            >
              {expiry.label}
            </Text>
          </View>
        )}
      </View>
      <Thumb doc={doc} />
      {onShare ? (
        <PressableScale
          onPress={onShare}
          scaleTo={0.85}
          accessibilityLabel={t('share.shareFile', { name: title })}
          style={styles.share}
        >
          <Share2 size={16} color={colors.accentDeep} strokeWidth={2.4} />
        </PressableScale>
      ) : (
        <ChevronRight size={18} color={colors.textFaint} strokeWidth={2.2} />
      )}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.sm,
  },
  text: { flex: 1, gap: 2 },
  share: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flexShrink: { flexShrink: 1 },
  mono: { fontFamily: fonts.medium, letterSpacing: 0.2 },
  thumb: { width: 54, height: 40, borderRadius: 8, backgroundColor: palette.canvasDeep },
  pdf: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft },
  chip: {
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  chipAmber: { backgroundColor: 'rgba(184,128,58,0.16)' },
  chipRed: { backgroundColor: colors.dangerSoft },
  chipText: { fontFamily: fonts.semibold, fontSize: 11.5, lineHeight: 16 },
});
