import { Check } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';

import { PressableScale, Tint } from '@/components/ui';
import { colors, spacing } from '@/theme';

import { CARD_THEMES, CARD_THEME_NAMES, isLightTheme, type CardThemeName } from './cardThemes';

/** A row of glossy swatches for picking a card finish. */
export function ThemePicker({
  value,
  onChange,
  bank,
  onBank,
}: {
  /** The picked finish, or null while the bank's colours are in use. */
  value: CardThemeName | null;
  onChange: (theme: CardThemeName) => void;
  /** The card's bank, when we know its colours: offered first. */
  bank?: { name: string; bg: string; accent: string } | null;
  onBank?: () => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {bank ? (
        <PressableScale
          onPress={onBank}
          haptic="select"
          scaleTo={0.88}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === null }}
          accessibilityLabel={bank.name}
          style={[styles.ring, value === null && styles.ringOn]}
        >
          <View style={[styles.swatch, { backgroundColor: bank.bg }]}>
            <View style={[styles.bankDot, { backgroundColor: bank.accent }]} />
            {value === null && (
              <View>
                <Check size={18} color="#FFFFFF" strokeWidth={3} />
              </View>
            )}
          </View>
        </PressableScale>
      ) : null}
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
              <Tint
                colors={CARD_THEMES[name].colors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              {selected && (
                <View>
                  <Check size={18} color={isLightTheme(name) ? '#1A1916' : '#FFFFFF'} strokeWidth={3} />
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
  bankDot: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    right: -16,
    top: -16,
    opacity: 0.55,
  },
  row: { gap: spacing.md, paddingVertical: spacing.xs, paddingRight: spacing.lg },
  ring: { padding: 3, borderRadius: 30, borderWidth: 2, borderColor: 'transparent' },
  ringOn: { borderColor: '#3F6656' },
  swatch: {
    width: 46,
    height: 46,
    borderRadius: 23,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.hairline,
  },
});
