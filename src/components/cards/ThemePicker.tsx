import { LinearGradient } from 'expo-linear-gradient';
import { Check } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/ui';
import { spacing } from '@/theme';

import { CARD_THEMES, CARD_THEME_NAMES, isLightTheme, type CardThemeName } from './cardThemes';

/** A row of glossy swatches for picking a card finish. */
export function ThemePicker({
  value,
  onChange,
}: {
  value: CardThemeName;
  onChange: (theme: CardThemeName) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {CARD_THEME_NAMES.map((name) => {
        const selected = name === value;
        return (
          <PressableScale
            key={name}
            onPress={() => onChange(name)}
            haptic="select"
            scaleTo={0.88}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={name}
            style={[styles.ring, selected && styles.ringOn]}
          >
            <View style={styles.swatch}>
              <LinearGradient
                colors={CARD_THEMES[name].colors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              {selected && (
                <View>
                  <Check size={18} color={isLightTheme(name) ? '#0E2A3F' : '#FFFFFF'} strokeWidth={3} />
                </View>
              )}
            </View>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.md, paddingVertical: spacing.xs, paddingRight: spacing.lg },
  ring: { padding: 3, borderRadius: 30, borderWidth: 2, borderColor: 'transparent' },
  ringOn: { borderColor: '#3BA8F5' },
  swatch: {
    width: 46,
    height: 46,
    borderRadius: 23,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(14,42,63,0.08)',
  },
});
