import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { colors } from '@/theme';

/** A Google profile photo, or the first letter of the name. */
export function Avatar({ uri, name, size = 44 }: { uri: string | null; name: string | null; size?: number }) {
  const initial = (name ?? '?').trim().charAt(0).toUpperCase() || '?';
  return uri ? (
    <Image
      source={{ uri }}
      style={{ width: size, height: size, borderRadius: size / 2 }}
      contentFit="cover"
    />
  ) : (
    <View style={[styles.initial, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text variant="bodyStrong" color={colors.onInk}>
        {initial}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  initial: { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
});
