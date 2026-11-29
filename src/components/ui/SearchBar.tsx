import { Search, ScanLine } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, TextInput } from 'react-native';

import { LiquidGlass } from '@/components/glass';

import { colors, fonts, spacing } from '@/theme';

export interface SearchBarProps {
  placeholder: string;
  value?: string;
  onChangeText?: (text: string) => void;
  editable?: boolean;
}

export function SearchBar({ placeholder, value, onChangeText, editable = true }: SearchBarProps) {
  const [focused, setFocused] = useState(false);
  return (
    <LiquidGlass radius="pill" style={[styles.wrap, focused && styles.focused]}>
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
    </LiquidGlass>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    height: 54,
    paddingHorizontal: spacing.lg + 2,
  },
  focused: {
    boxShadow: '0px 0px 0px 3px rgba(63,102,86,0.18), 0px 10px 26px rgba(40,36,30,0.10)',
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
