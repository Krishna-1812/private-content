import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Check, Heart, ImageOff, Play } from 'lucide-react-native';
import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { PressableScale, Text } from '@/components/ui';
import { formatDuration, type PhotoItem } from '@/features/photos/model';
import { usePhotoUri } from '@/features/photos/photoCache';
import { colors, fonts } from '@/theme';

export interface PhotoTileProps {
  photo: PhotoItem;
  size: number;
  radius?: number;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Selection mode: shows a check circle. */
  selecting?: boolean;
  selected?: boolean;
  /** Small label at the top-right (e.g. days left in Trash). */
  badge?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** A square, decrypted-in-memory thumbnail with a soft shimmer while it loads. */
export const PhotoTile = memo(function PhotoTile({
  photo,
  size,
  radius = 6,
  onPress,
  onLongPress,
  selecting,
  selected,
  badge,
  accessibilityLabel,
  style,
}: PhotoTileProps) {
  const { uri, failed } = usePhotoUri(photo, 'thumb');
  const video = photo.data.kind === 'video';
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={320}
      scaleTo={selecting ? 0.97 : 0.94}
      haptic={selecting ? 'select' : 'none'}
      accessibilityRole="imagebutton"
      accessibilityState={selecting ? { selected: !!selected } : undefined}
      accessibilityLabel={accessibilityLabel}
      style={[{ width: size, height: size, borderRadius: radius }, styles.tile, style]}
    >
      <LinearGradient
        colors={['#E6EEF9', '#EEF5FB', '#E2ECF7']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {uri ? (
        <Image
          source={{ uri }}
          style={[StyleSheet.absoluteFill, selected && styles.dimmed]}
          contentFit="cover"
          transition={180}
          cachePolicy="none"
          recyclingKey={photo.id}
          accessibilityIgnoresInvertColors
        />
      ) : failed ? (
        <View style={styles.center}>
          <ImageOff size={18} color={colors.textFaint} strokeWidth={2} />
        </View>
      ) : null}
      {video && (
        <LinearGradient
          colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.45)']}
          start={{ x: 0.5, y: 0.45 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
      )}
      {video && (
        <View style={styles.duration} pointerEvents="none">
          <Play size={10} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2.4} />
          <Text style={styles.durationText}>{formatDuration(photo.data.durationMs)}</Text>
        </View>
      )}
      {photo.favorite && (
        <View style={styles.heart} pointerEvents="none">
          <Heart size={12} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2.4} />
        </View>
      )}
      {badge ? (
        <View style={styles.badge} pointerEvents="none">
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
      {selecting && (
        <View style={[styles.check, selected && styles.checkOn]} pointerEvents="none">
          {selected && <Check size={13} color="#FFFFFF" strokeWidth={3.2} />}
        </View>
      )}
      {selected && (
        <View style={[StyleSheet.absoluteFill, styles.ring, { borderRadius: radius }]} pointerEvents="none" />
      )}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  tile: { overflow: 'hidden', backgroundColor: '#E9F1F8' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  dimmed: { opacity: 0.78 },
  heart: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    filter: 'drop-shadow(0px 1px 2px rgba(0,0,0,0.45))',
  },
  duration: { position: 'absolute', right: 6, bottom: 5, flexDirection: 'row', alignItems: 'center', gap: 3 },
  durationText: { color: '#FFFFFF', fontFamily: fonts.semibold, fontSize: 11, lineHeight: 14 },
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(14,42,63,0.55)',
  },
  badgeText: { color: '#FFFFFF', fontFamily: fonts.semibold, fontSize: 10.5, lineHeight: 14 },
  check: {
    position: 'absolute',
    right: 6,
    top: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.6,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(14,42,63,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.accent, borderColor: '#FFFFFF' },
  ring: { borderWidth: 3, borderColor: colors.accent },
});
