import * as Brightness from 'expo-brightness';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Eye, EyeOff, Repeat, RotateCw, Sun, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DOC_ASPECT, DocHero } from '@/components/docs/DocHero';
import { PressableScale, Text } from '@/components/ui';
import { attachmentAsPhoto } from '@/features/docs/attachments';
import { formatIsoDate } from '@/features/docs/dates';
import { docNumber, isDocItem, type DocAttachment } from '@/features/docs/model';
import { getTemplate, primaryField } from '@/features/docs/templates';
import { usePhotoUri } from '@/features/photos/photoCache';
import { findItem, useItems } from '@/features/vault/items';
import { fonts, spacing } from '@/theme';

function Scan({ a, width, height }: { a: DocAttachment; width: number; height: number }) {
  const photo = attachmentAsPhoto(a);
  const full = usePhotoUri(photo, 'display');
  const thumb = usePhotoUri(photo, 'thumb');
  const uri = full.uri ?? thumb.uri;
  return uri ? <Image source={{ uri }} style={{ width, height }} contentFit="contain" transition={160} cachePolicy="none" /> : null;
}

function Pill({ icon: Icon, label, onPress }: { icon: typeof X; label: string; onPress: () => void }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.9} accessibilityLabel={label} style={styles.pill}>
      <Icon size={18} color="#0E2A3F" strokeWidth={2.4} />
      <Text variant="label" style={styles.pillText}>
        {label}
      </Text>
    </PressableScale>
  );
}

/**
 * Show mode: for a counter, a hotel desk or a police check. Full screen,
 * brightness up, screen kept awake, the scan big and the number in large type.
 */
export default function ShowMode() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const items = useItems((s) => s.items);
  const item = findItem(items, id);
  const doc = item && isDocItem(item) ? item : undefined;
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [rotated, setRotated] = useState(false);
  const tpl = getTemplate(doc?.data.template);
  const masksNumber = primaryField(tpl)?.mask === 'aadhaar';
  const [reveal, setReveal] = useState(!masksNumber);
  const rotation = useSharedValue(0);

  // Keep the screen on while it's being shown.
  useEffect(() => {
    let active = false;
    void activateKeepAwakeAsync('hush-show')
      .then(() => (active = true))
      .catch(() => {});
    return () => {
      if (active) void Promise.resolve(deactivateKeepAwake('hush-show')).catch(() => {});
    };
  }, []);

  // Brightness to full while open, then back to how it was.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let previous: number | null = null;
    void Brightness.getBrightnessAsync()
      .then((b) => {
        previous = b;
        return Brightness.setBrightnessAsync(1);
      })
      .catch(() => {});
    return () => {
      if (previous !== null) void Brightness.setBrightnessAsync(previous).catch(() => {});
    };
  }, []);

  useEffect(() => {
    rotation.set(withSpring(rotated ? 90 : 0, { damping: 18, stiffness: 140 }));
  }, [rotated, rotation]);
  const rotateStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));

  const images = useMemo(() => doc?.data.attachments.filter((a) => a.kind === 'image') ?? [], [doc]);
  if (!doc) return null;

  const data = doc.data;
  const front = images.find((a) => a.side === 'front') ?? images[0] ?? null;
  const back = images.find((a) => a.side === 'back') ?? null;
  const shown = side === 'back' && back ? back : front;
  const number = docNumber(data, { masked: !reveal });
  const name = data.fields.name || data.fields.owner || data.fields.insured;
  const expiry = data.fields.expiryDate ? formatIsoDate(data.fields.expiryDate) : null;

  // Rotated, the card fills the screen's height.
  const boxW = rotated ? Math.min(height - insets.top - insets.bottom - 220, (width - 40) * DOC_ASPECT) : width - 40;
  const boxH = boxW / DOC_ASPECT;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/docs'));

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.lg }]}>
      <StatusBar style="dark" hidden />
      <View style={styles.top}>
        <PressableScale onPress={close} scaleTo={0.86} accessibilityLabel={t('docs.show.close')} style={styles.close}>
          <X size={22} color="#0E2A3F" strokeWidth={2.4} />
        </PressableScale>
        <View style={styles.bright}>
          <Sun size={14} color="#B8741A" strokeWidth={2.4} />
          <Text variant="caption" style={styles.brightText} numberOfLines={1}>
            {t('docs.show.brightness')}
          </Text>
        </View>
      </View>

      <View style={styles.stage}>
        <Animated.View entering={FadeIn.duration(300)} style={[{ width: boxW, height: boxH }, rotateStyle]}>
          {shown ? (
            <View style={[styles.scanFrame, { width: boxW, height: boxH }]}>
              <Scan a={shown} width={boxW} height={boxH} />
            </View>
          ) : (
            <DocHero data={data} width={boxW} revealed={reveal} />
          )}
        </Animated.View>
      </View>

      {!rotated && (
        <Animated.View entering={FadeIn.delay(150)} style={styles.info}>
          <Text style={styles.kind}>{t(`docs.templates.${tpl.id}.name` as 'docs.templates.custom.name').toUpperCase()}</Text>
          {number ? (
            <Text style={[styles.number, { fontSize: number.length > 14 ? 28 : 34 }]} adjustsFontSizeToFit numberOfLines={1} selectable={reveal}>
              {number}
            </Text>
          ) : null}
          {name ? <Text style={styles.name}>{name}</Text> : null}
          {expiry ? (
            <Text style={styles.meta}>
              {t('docs.fields.expiryDate')}: {expiry}
            </Text>
          ) : null}
        </Animated.View>
      )}

      <View style={styles.controls}>
        <Pill icon={RotateCw} label={t('docs.show.rotate')} onPress={() => setRotated((r) => !r)} />
        {back && <Pill icon={Repeat} label={t('docs.show.flip')} onPress={() => setSide((s) => (s === 'front' ? 'back' : 'front'))} />}
        {masksNumber && <Pill icon={reveal ? EyeOff : Eye} label={reveal ? t('docs.show.hide') : t('docs.show.reveal')} onPress={() => setReveal((r) => !r)} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF', paddingHorizontal: 20 },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  close: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF3F8' },
  bright: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(242,169,59,0.14)',
  },
  brightText: { color: '#8A5A12', flexShrink: 1 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scanFrame: { borderRadius: 16, overflow: 'hidden', backgroundColor: '#F2F6FA' },
  info: { alignItems: 'center', gap: 6, marginBottom: spacing.xl },
  kind: { fontFamily: fonts.bold, fontSize: 14, letterSpacing: 2, color: '#46627A' },
  number: { fontFamily: fonts.monoMedium, color: '#0E2A3F', letterSpacing: 2 },
  name: { fontFamily: fonts.bold, fontSize: 24, color: '#0E2A3F', textAlign: 'center' },
  meta: { fontFamily: fonts.semibold, fontSize: 16, color: '#46627A' },
  controls: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 999,
    backgroundColor: '#EEF3F8',
  },
  pillText: { color: '#0E2A3F' },
});
