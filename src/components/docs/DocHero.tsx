import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { attachmentAsPhoto } from '@/features/docs/attachments';
import { formatIsoDate } from '@/features/docs/dates';
import { docNumber, type DocAttachment, type DocData } from '@/features/docs/model';
import { usePhotoUri } from '@/features/photos/photoCache';
import { fonts } from '@/theme';

import { TemplateIcon, templateColors } from './templateIcons';

export const DOC_ASPECT = 1.586;

function ScanFace({
  attachment,
  width,
  height,
}: {
  attachment: DocAttachment;
  width: number;
  height: number;
}) {
  const photo = attachmentAsPhoto(attachment);
  const full = usePhotoUri(photo, 'display');
  const thumb = usePhotoUri(photo, 'thumb');
  const uri = full.uri ?? thumb.uri;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#0B1622' }]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width, height }}
          contentFit="cover"
          transition={160}
          cachePolicy="none"
        />
      ) : null}
    </View>
  );
}

/**
 * A document drawn as an ID card. Shows the scan when there is one,
 * otherwise a designed card with the key details.
 */
export function DocHero({
  data,
  width,
  attachment,
  revealed = false,
}: {
  data: DocData;
  width: number;
  /** The side to show; falls back to the designed card. */
  attachment?: DocAttachment | null;
  revealed?: boolean;
}) {
  const { t } = useTranslation();
  const height = width / DOC_ASPECT;
  const s = width / 340;
  const colors = templateColors(data.template);
  const name = t(`docs.templates.${data.template}.name` as 'docs.templates.custom.name');
  const number = docNumber(data, { masked: !revealed });
  const holder = data.fields.name || data.fields.owner || data.fields.insured || data.owner;
  const expiry = data.fields.expiryDate ? formatIsoDate(data.fields.expiryDate) : null;
  const radius = 22 * s;

  return (
    <View
      style={[
        styles.card,
        { width, height, borderRadius: radius, boxShadow: `0px ${16 * s}px ${34 * s}px ${colors[1]}55` },
      ]}
    >
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        {attachment && attachment.kind === 'image' ? (
          <ScanFace attachment={attachment} width={width} height={height} />
        ) : (
          <>
            <LinearGradient
              colors={colors}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={[styles.watermark, { right: -20 * s, bottom: -26 * s }]}>
              <TemplateIcon
                template={data.template}
                size={150 * s}
                color="rgba(255,255,255,0.13)"
                strokeWidth={1.4}
              />
            </View>
            <LinearGradient
              colors={['rgba(255,255,255,0.28)', 'rgba(255,255,255,0)']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 0.55 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={[styles.content, { padding: 20 * s }]}>
              <View style={styles.top}>
                <View style={[styles.iconWrap, { width: 34 * s, height: 34 * s, borderRadius: 11 * s }]}>
                  <TemplateIcon template={data.template} size={18 * s} color="#FFFFFF" strokeWidth={2.2} />
                </View>
                <Text style={[styles.kind, { fontSize: 13 * s }]} numberOfLines={1}>
                  {name.toUpperCase()}
                </Text>
              </View>
              <Text
                style={[
                  styles.number,
                  { fontSize: (number.length > 16 ? 17 : 21) * s, letterSpacing: 1.6 * s },
                ]}
                numberOfLines={1}
              >
                {number || ' '}
              </Text>
              <View style={styles.bottom}>
                <View style={styles.flex}>
                  {holder ? (
                    <>
                      <Text style={[styles.cap, { fontSize: 8.5 * s }]}>
                        {t('docs.fields.name').toUpperCase()}
                      </Text>
                      <Text style={[styles.value, { fontSize: 13 * s }]} numberOfLines={1}>
                        {holder}
                      </Text>
                    </>
                  ) : null}
                </View>
                {expiry ? (
                  <View>
                    <Text style={[styles.cap, { fontSize: 8.5 * s }]}>
                      {t('docs.fields.expiryDate').toUpperCase()}
                    </Text>
                    <Text style={[styles.value, styles.mono, { fontSize: 13 * s }]}>{expiry}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </>
        )}
        <View style={[StyleSheet.absoluteFill, styles.rim, { borderRadius: radius }]} pointerEvents="none" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#EAF2F9' },
  watermark: { position: 'absolute' },
  content: { flex: 1, justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconWrap: { backgroundColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' },
  kind: { color: '#FFFFFF', fontFamily: fonts.bold, letterSpacing: 1.4, flex: 1 },
  number: { color: '#FFFFFF', fontFamily: fonts.monoMedium },
  bottom: { flexDirection: 'row', alignItems: 'flex-end', gap: 16 },
  flex: { flex: 1 },
  cap: { color: 'rgba(255,255,255,0.75)', fontFamily: fonts.semibold, letterSpacing: 1.2 },
  value: { color: '#FFFFFF', fontFamily: fonts.semibold, letterSpacing: 0.4 },
  mono: { fontFamily: fonts.monoMedium },
  rim: { borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' },
});
