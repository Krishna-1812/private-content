import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, ImageOff } from 'lucide-react-native';
import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { PressableScale } from '@/components/ui';
import type { PhotoItem } from '@/features/photos/model';
import { usePhotoUri } from '@/features/photos/photoCache';
import { colors } from '@/theme';

export interface PhotoTileProps {
  photo: PhotoItem;
  size: number;
  radius?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** A square, decrypted-in-memory thumbnail with a soft shimmer while it loads. */
export const PhotoTile = memo(function PhotoTile({
  photo,
  size,
  radius = 6,
  onPress,
  accessibilityLabel,
  style,
}: PhotoTileProps) {
  const { uri, failed } = usePhotoUri(photo, 'thumb');
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.94}
      haptic="none"
      accessibilityRole="imagebutton"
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
          style={StyleSheet.absoluteFill}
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
      {photo.favorite && (
        <View style={styles.heart}>
          <Heart size={12} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2.4} />
        </View>
      )}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  tile: { overflow: 'hidden', backgroundColor: '#E9F1F8' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  heart: {
    position: 'absolute',
    left: 6,
    bottom: 6,
    filter: 'drop-shadow(0px 1px 2px rgba(0,0,0,0.45))',
  },
});
