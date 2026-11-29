import { Check, Copy, Dices, Minus, Plus } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button, ChoiceChip, GlassCard, PressableScale, Switch, Text } from '@/components/ui';
import {
  DEFAULT_MEMORABLE,
  DEFAULT_RANDOM,
  generatorEntropy,
  memorablePassword,
  randomPassword,
  type MemorableOptions,
  type RandomOptions,
} from '@/features/passwords/generator';
import { colors, fonts, radii, spacing } from '@/theme';

import { StrengthMeter } from './StrengthMeter';

/** Digits and symbols get their own colours so the password is easy to read aloud. */
export function ColoredPassword({ value, size = 22 }: { value: string; size?: number }) {
  return (
    <Text style={[styles.pw, { fontSize: size, lineHeight: size * 1.35 }]} selectable>
      {[...value].map((c, i) => (
        <Text key={i} style={/\d/.test(c) ? styles.digit : /[^A-Za-z\d]/.test(c) ? styles.symbol : undefined}>
          {c}
        </Text>
      ))}
    </Text>
  );
}

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <View style={styles.stepper}>
      <Text variant="bodyStrong" style={styles.flex}>
        {label}
      </Text>
      <PressableScale
        onPress={() => onChange(Math.max(min, value - 1))}
        scaleTo={0.85}
        accessibilityLabel={`${label} −`}
        style={styles.stepBtn}
      >
        <Minus size={16} color={colors.accentDeep} strokeWidth={2.6} />
      </PressableScale>
      <Text style={styles.stepValue}>{value}</Text>
      <PressableScale
        onPress={() => onChange(Math.min(max, value + 1))}
        scaleTo={0.85}
        accessibilityLabel={`${label} +`}
        style={styles.stepBtn}
      >
        <Plus size={16} color={colors.accentDeep} strokeWidth={2.6} />
      </PressableScale>
    </View>
  );
}

function Toggle({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.toggle}>
      <Text variant="bodyStrong" style={styles.flex}>
        {label}
      </Text>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

export function GeneratorPanel({
  onUse,
  onCopy,
}: {
  onUse?: (pw: string) => void;
  onCopy: (pw: string) => void;
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'random' | 'memorable'>('random');
  const [rnd, setRnd] = useState<RandomOptions>(DEFAULT_RANDOM);
  const [mem, setMem] = useState<MemorableOptions>(DEFAULT_MEMORABLE);
  const make = useCallback(
    (m = mode, r = rnd, w = mem) => (m === 'random' ? randomPassword(r) : memorablePassword(w)),
    [mode, rnd, mem],
  );
  const [value, setValue] = useState(() => randomPassword(DEFAULT_RANDOM));

  const updateRnd = (patch: Partial<RandomOptions>) => {
    const next = { ...rnd, ...patch };
    setRnd(next);
    setValue(make('random', next));
  };
  const updateMem = (patch: Partial<MemorableOptions>) => {
    const next = { ...mem, ...patch };
    setMem(next);
    setValue(make('memorable', rnd, next));
  };
  const switchMode = (m: 'random' | 'memorable') => {
    setMode(m);
    setValue(make(m));
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.modes}>
        <ChoiceChip
          label={t('passwords.gen.random')}
          selected={mode === 'random'}
          onPress={() => switchMode('random')}
        />
        <ChoiceChip
          label={t('passwords.gen.memorable')}
          selected={mode === 'memorable'}
          onPress={() => switchMode('memorable')}
        />
      </View>

      <GlassCard variant="strong" style={styles.display}>
        <Animated.View key={value} entering={FadeIn.duration(220)}>
          <ColoredPassword value={value} />
        </Animated.View>
        <StrengthMeter password={value} detail="none" />
        <Text variant="caption" tone="muted">
          {t('passwords.gen.entropy', {
            bits: Math.round(generatorEntropy(mode, mode === 'random' ? rnd : mem)),
          })}
        </Text>
        <View style={styles.actions}>
          <Button
            label={t('passwords.gen.regenerate')}
            icon={Dices}
            variant="secondary"
            onPress={() => setValue(make())}
            style={styles.flex}
          />
          <Button
            label={t('passwords.gen.copy')}
            icon={Copy}
            variant="secondary"
            onPress={() => onCopy(value)}
            style={styles.flex}
          />
        </View>
      </GlassCard>

      <GlassCard variant="strong" style={styles.options}>
        {mode === 'random' ? (
          <>
            <Stepper
              label={t('passwords.gen.length')}
              value={rnd.length}
              min={8}
              max={64}
              onChange={(length) => updateRnd({ length })}
            />
            <View style={styles.chips}>
              {(['upper', 'lower', 'digits', 'symbols'] as const).map((k) => (
                <ChoiceChip
                  key={k}
                  label={t(`passwords.gen.${k}`)}
                  selected={rnd[k]}
                  onPress={() => updateRnd({ [k]: !rnd[k] })}
                />
              ))}
            </View>
            <Toggle
              label={t('passwords.gen.avoidAmbiguous')}
              value={rnd.avoidAmbiguous}
              onChange={(avoidAmbiguous) => updateRnd({ avoidAmbiguous })}
            />
          </>
        ) : (
          <>
            <Stepper
              label={t('passwords.gen.words')}
              value={mem.words}
              min={3}
              max={8}
              onChange={(words) => updateMem({ words })}
            />
            <View style={styles.chips}>
              {['-', '.', '_', ' '].map((sep) => (
                <ChoiceChip
                  key={sep}
                  label={sep === ' ' ? '␣' : sep}
                  selected={mem.separator === sep}
                  onPress={() => updateMem({ separator: sep })}
                />
              ))}
            </View>
            <Toggle
              label={t('passwords.gen.capitalize')}
              value={mem.capitalize}
              onChange={(capitalize) => updateMem({ capitalize })}
            />
            <Toggle
              label={t('passwords.gen.addNumber')}
              value={mem.addNumber}
              onChange={(addNumber) => updateMem({ addNumber })}
            />
          </>
        )}
      </GlassCard>

      {onUse && <Button label={t('passwords.gen.use')} icon={Check} onPress={() => onUse(value)} fullWidth />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  flex: { flex: 1 },
  modes: { flexDirection: 'row', gap: spacing.sm },
  display: { gap: spacing.md },
  pw: { fontFamily: fonts.monoMedium, color: colors.text, letterSpacing: 0.6 },
  digit: { color: '#2D7FE0' },
  symbol: { color: '#E0566A' },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  options: { gap: spacing.lg },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  stepValue: {
    fontFamily: fonts.monoMedium,
    fontSize: 18,
    minWidth: 28,
    textAlign: 'center',
    color: colors.text,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
