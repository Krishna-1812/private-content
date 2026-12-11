import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { GLASS_RIMS, glassFace } from '@/components/glass/ClearGlass';
import { haptics } from '@/lib/haptics';
import { colors, fonts, isDark, radii, spacing } from '@/theme';

import { Text } from './Text';

export interface TextFieldProps extends TextInputProps {
  label: string;
  hint?: string;
  error?: string;
  /** A gentle note (e.g. "this doesn't look like a PAN") that doesn't block saving. */
  warning?: string;
  mono?: boolean;
}

export function TextField({ label, hint, error, warning, mono, style, ...rest }: TextFieldProps) {
  const [focused, setFocused] = useState(false);
  // A buzz when a field turns invalid (not on every keystroke while it stays invalid).
  const hadError = useRef(!!error);
  useEffect(() => {
    if (error && !hadError.current) haptics.warning();
    hadError.current = !!error;
  }, [error]);
  return (
    <View style={styles.wrap}>
      <Text variant="overline" tone={error ? 'danger' : focused ? 'accent' : 'muted'}>
        {label}
      </Text>
      <TextInput
        placeholderTextColor={colors.textFaint}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        accessibilityLabel={label}
        style={[
          styles.input,
          mono && styles.mono,
          focused && styles.focused,
          error ? styles.error : null,
          style,
        ]}
      />
      {error ? (
        <Text variant="caption" tone="danger">
          {error}
        </Text>
      ) : warning ? (
        <Text variant="caption" color={colors.warning}>
          {warning}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  input: {
    height: 54,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.md,
    ...glassFace('strong'),
    borderWidth: 1,
    borderColor: 'transparent',
    fontFamily: fonts.semibold,
    fontSize: 16,
    color: colors.text,
    outlineStyle: 'none',
  } as object,
  mono: { fontFamily: fonts.monoMedium, letterSpacing: 2 },
  focused: {
    borderColor: colors.accent,
    boxShadow: `${GLASS_RIMS}, 0px 0px 0px 4px ${isDark ? 'rgba(140,190,165,0.16)' : 'rgba(63,102,86,0.12)'}`,
  },
  error: { borderColor: colors.danger },
});
