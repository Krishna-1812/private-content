import { Sparkles } from 'lucide-react-native';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { isDark } from '@/theme';

/** AI's own mark: champagne sparkles on an ink jewel, the same in light and dark. */
export const AI_INK = '#1A1916';
export const AI_GOLD = '#D9C49A';

export function AiMark({ size = 32, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[
        styles.mark,
        { width: size, height: size, borderRadius: size / 2 },
        isDark && styles.markDark,
        style,
      ]}
    >
      <Sparkles size={Math.round(size * 0.5)} color={AI_GOLD} strokeWidth={2.2} />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { backgroundColor: AI_INK, alignItems: 'center', justifyContent: 'center' },
  markDark: { borderWidth: 1, borderColor: 'rgba(217,196,154,0.35)' },
});
