import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';

import { colors, typography, type TypographyVariant } from '@/theme';

type Tone = 'default' | 'secondary' | 'muted' | 'faint' | 'accent' | 'positive' | 'danger' | 'inverse';

const toneColor: Record<Tone, string> = {
  default: colors.text,
  secondary: colors.textSecondary,
  muted: colors.textMuted,
  faint: colors.textFaint,
  accent: colors.accentDeep,
  positive: colors.positive,
  danger: colors.danger,
  inverse: colors.textOnAccent,
};

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  tone?: Tone;
  align?: TextStyle['textAlign'];
  color?: string;
}

export function Text({ variant = 'body', tone = 'default', align, color, style, ...rest }: TextProps) {
  return (
    <RNText
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[typography[variant], { color: color ?? toneColor[tone], textAlign: align }, style]}
    />
  );
}
