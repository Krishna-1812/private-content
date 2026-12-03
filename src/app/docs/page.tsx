import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Share2, X } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { FlatList } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptics } from '@/lib/haptics';
import { attachmentLabel } from '@/components/docs/AttachmentStrip';
import { ZoomableImage } from '@/components/photos/ZoomableImage';
import { useAttachmentShare } from '@/components/share/useAttachmentShare';
import { PressableScale, Text } from '@/components/ui';
import { attachmentAsPhoto } from '@/features/docs/attachments';
import { isDocItem, type DocAttachment } from '@/features/docs/model';
import { findItem, useItems } from '@/features/vault/items';
import { spacing } from '@/theme';

/** Full-screen, zoomable view of a document's scans. */
export default function DocPageViewer() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { doc: docId, att } = useLocalSearchParams<{ doc: string; att: string }>();
  const items = useItems((s) => s.items);
  const item = findItem(items, docId);
  const doc = item && isDocItem(item) ? item : undefined;
  const pages = useMemo(() => doc?.data.attachments.filter((a) => a.kind === 'image') ?? [], [doc]);
  const initial = Math.max(
    0,
    pages.findIndex((a) => a.id === att),
  );
  const [index, setIndex] = useState(initial);
  const [zoomed, setZoomed] = useState(false);
  const [chrome, setChrome] = useState(true);
  const sharing = useAttachmentShare();
  const dismiss = useSharedValue(0);
  const bg = useAnimatedStyle(() => ({ opacity: 1 - dismiss.value * 0.85 }));

  const close = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/docs')), []);
  const toggle = useCallback(() => setChrome((c) => !c), []);

  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index) haptics.select();
    setIndex(i);
  };
  const current: DocAttachment | undefined = pages[Math.min(index, pages.length - 1)];

  return (
    <View style={styles.root}>
      <StatusBar style="light" hidden={!chrome} />
      <Animated.View style={[StyleSheet.absoluteFill, styles.bg, bg]} />
      <FlatList
        data={pages}
        keyExtractor={(a) => a.id}
        horizontal
        pagingEnabled
        scrollEnabled={!zoomed}
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={initial}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={onEnd}
        renderItem={({ item: a, index: i }) => (
          <ZoomableImage
            photo={attachmentAsPhoto(a)}
            width={width}
            height={height}
            active={Math.abs(i - index) <= 1}
            dismiss={dismiss}
            onTap={toggle}
            onZoomChange={setZoomed}
            onDismiss={close}
          />
        )}
      />
      {chrome && (
        <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]} pointerEvents="box-none">
          <PressableScale
            onPress={close}
            scaleTo={0.86}
            accessibilityLabel={t('common.close')}
            style={styles.btn}
          >
            <X size={22} color="#FFFFFF" strokeWidth={2.2} />
          </PressableScale>
          <Text variant="label" style={styles.label}>
            {current && doc ? attachmentLabel(t as never, current, doc.data.attachments) : ''}
          </Text>
          {current && doc ? (
            <PressableScale
              onPress={() =>
                sharing.share(
                  current,
                  doc.data.title ||
                    t(`docs.templates.${doc.data.template}.name` as 'docs.templates.custom.name'),
                  attachmentLabel(t as never, current, doc.data.attachments),
                )
              }
              scaleTo={0.86}
              accessibilityLabel={t('common.share')}
              style={styles.btn}
            >
              <Share2 size={20} color="#FFFFFF" strokeWidth={2.2} />
            </PressableScale>
          ) : (
            <View style={styles.btnSpacer} />
          )}
        </View>
      )}
      {sharing.element}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bg: { backgroundColor: '#0A0A09' },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  btn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  btnSpacer: { width: 46 },
  label: { flex: 1, textAlign: 'center', color: '#FFFFFF' },
});
