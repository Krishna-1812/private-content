import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Heart, Images, Plus, Video, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { PressableScale, Text } from '@/components/ui';
import { ALBUM_THEMES, type AlbumTheme, type PhotoItem } from '@/features/photos/model';
import { usePhotoUri } from '@/features/photos/photoCache';
import { colors, fonts, radii, shadows, spacing } from '@/theme';

export interface AlbumCardProps {
  title: string;
  subtitle: string;
  theme: AlbumTheme;
  cover: PhotoItem | null;
  kind?: 'album' | 'all' | 'favorites' | 'videos';
  width: number;
  onPress: () => void;
}

const ICONS: Record<NonNullable<AlbumCardProps['kind']>, LucideIcon> = {
  album: Images,
  all: Images,
  favorites: Heart,
  videos: Video,
};

function Cover({ photo }: { photo: PhotoItem }) {
  const { uri } = usePhotoUri(photo, 'thumb');
  return uri ? (
    <Image
      source={{ uri }}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      transition={220}
      cachePolicy="none"
    />
  ) : null;
}

/** An album: cover photo (or its colour) in a soft frame, name and count below. */
export function AlbumCard({ title, subtitle, theme, cover, kind = 'album', width, onPress }: AlbumCardProps) {
  const Icon = ICONS[kind];
  const [a, b] = ALBUM_THEMES[theme];
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.95}
      accessibilityLabel={`${title}, ${subtitle}`}
      style={{ width }}
    >
      <View style={[styles.frame, { width, height: width * 1.12 }]}>
        <LinearGradient
          colors={[a, b]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {cover ? (
          <Cover photo={cover} />
        ) : (
          <View style={styles.center}>
            <View style={styles.glyph}>
              <Icon
                size={26}
                color="#FFFFFF"
                strokeWidth={2}
                fill={kind === 'favorites' ? '#FFFFFF' : 'transparent'}
              />
            </View>
          </View>
        )}
        <LinearGradient
          colors={['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)']}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 0.45 }}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        {kind !== 'album' && cover && (
          <View style={styles.badge}>
            <Icon
              size={13}
              color="#FFFFFF"
              strokeWidth={2.4}
              fill={kind === 'favorites' ? '#FFFFFF' : 'transparent'}
            />
          </View>
        )}
        <View style={styles.rim} pointerEvents="none" />
      </View>
      <Text variant="label" numberOfLines={1} style={styles.title}>
        {title}
      </Text>
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {subtitle}
      </Text>
    </PressableScale>
  );
}

/** Dashed "New album" tile. */
export function NewAlbumCard({
  width,
  label,
  onPress,
}: {
  width: number;
  label: string;
  onPress: () => void;
}) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.95} accessibilityLabel={label} style={{ width }}>
      <View style={[styles.frame, styles.dashed, { width, height: width * 1.12 }]}>
        <View style={styles.center}>
          <View style={styles.plus}>
            <Plus size={22} color={colors.accentDeep} strokeWidth={2.4} />
          </View>
        </View>
      </View>
      <Text variant="label" numberOfLines={1} style={styles.title} tone="accent">
        {label}
      </Text>
      <Text variant="caption" tone="muted">
        {' '}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: radii.lg, overflow: 'hidden', boxShadow: shadows.sm, backgroundColor: '#EAF2F9' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  glyph: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(14,42,63,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rim: {
    ...StyleSheet.absoluteFill,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  dashed: {
    backgroundColor: 'rgba(255,255,255,0.55)',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(59,168,245,0.45)',
    boxShadow: shadows.none,
  },
  plus: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { marginTop: spacing.sm, fontFamily: fonts.semibold },
});
