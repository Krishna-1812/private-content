import { Image } from 'expo-image';
import { CreditCard } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { designSwatch } from '@/features/cards/catalog';
import { colors, palette } from '@/theme';

export const CARD_RATIO = 1.586;

/** A card's real picture (or its colour when there's none), at any size. */
export function CardArt({
  art,
  catalogId,
  width,
  radius,
  style,
}: {
  art: string | null;
  catalogId: string | null;
  width: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const height = Math.round(width / CARD_RATIO);
  const r = radius ?? Math.max(3, Math.round(width * 0.055));
  const swatch = designSwatch(catalogId);
  return (
    <View
      style={[
        styles.base,
        { width, height, borderRadius: r, backgroundColor: swatch?.[0] ?? palette.slate },
        style,
      ]}
    >
      {art ? (
        <Image source={{ uri: art }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <CreditCard size={Math.min(28, width * 0.35)} color={colors.onTint} strokeWidth={1.8} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
