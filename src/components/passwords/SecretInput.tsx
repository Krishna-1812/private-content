import { Dices, Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { glassFace } from '@/components/glass/ClearGlass';
import { PressableScale, Text } from '@/components/ui';
import { colors, fonts, radii, spacing } from '@/theme';

/** A password box with show/hide and an optional "generate" button. */
export function SecretInput({
  label,
  value,
  onChangeText,
  onGenerate,
  generateLabel,
  showLabel,
  hideLabel,
  ...rest
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  onGenerate?: () => void;
  generateLabel?: string;
  showLabel: string;
  hideLabel: string;
} & Omit<TextInputProps, 'value' | 'onChangeText'>) {
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <Text variant="overline" tone={focused ? 'accent' : 'muted'}>
        {label}
      </Text>
      <View style={[styles.box, focused && styles.focused]}>
        <TextInput
          {...rest}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          textContentType="password"
          placeholderTextColor={colors.textFaint}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          accessibilityLabel={label}
          style={styles.input}
        />
        <PressableScale
          onPress={() => setVisible((v) => !v)}
          scaleTo={0.85}
          accessibilityLabel={visible ? hideLabel : showLabel}
          style={styles.icon}
        >
          {visible ? (
            <EyeOff size={19} color={colors.textSecondary} strokeWidth={2.2} />
          ) : (
            <Eye size={19} color={colors.textSecondary} strokeWidth={2.2} />
          )}
        </PressableScale>
        {onGenerate && (
          <PressableScale
            onPress={onGenerate}
            scaleTo={0.85}
            accessibilityLabel={generateLabel ?? 'Generate'}
            style={[styles.icon, styles.gen]}
          >
            <Dices size={19} color={colors.accentDeep} strokeWidth={2.2} />
          </PressableScale>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    paddingLeft: spacing.lg,
    paddingRight: 6,
    borderRadius: radii.md,
    ...glassFace('strong'),
    borderWidth: 1,
    borderColor: 'transparent',
    gap: 4,
  },
  focused: { borderColor: colors.accent },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: fonts.monoMedium,
    fontSize: 16,
    color: colors.text,
    letterSpacing: 0.5,
  },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  gen: { backgroundColor: colors.accentSoft },
});
