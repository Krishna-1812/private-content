import { Search, ScanLine } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { colors, fonts, radii, shadows, spacing } from '@/theme';

export interface SearchBarProps {
  placeholder: string;
  value?: string;
  onChangeText?: (text: string) => void;
  editable?: boolean;
}

export function SearchBar({ placeholder, value, onChangeText, editable = true }: SearchBarProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.wrap, focused && styles.focused]}>
      <Search size={19} color={focused ? colors.accent : colors.textMuted} strokeWidth={2.2} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.input}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel={placeholder}
      />
      <ScanLine size={19} color={colors.textMuted} strokeWidth={2} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    height: 54,
    paddingHorizontal: spacing.lg + 2,
    borderRadius: radii.pill,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    boxShadow: shadows.sm,
  },
  focused: {
    borderColor: 'rgba(59,168,245,0.45)',
    boxShadow: '0px 0px 0px 4px rgba(59,168,245,0.12)',
  },
  input: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 16,
    color: colors.text,
    paddingVertical: 0,
    outlineStyle: 'none',
  } as object,
});
