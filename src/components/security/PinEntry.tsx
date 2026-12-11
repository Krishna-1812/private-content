import type { LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { haptics } from '@/lib/haptics';
import { colors, spacing } from '@/theme';

import { PinDots, PinPad } from './PinPad';

export type PinResult = { ok: true } | { ok: false; message?: string; keep?: boolean };

export interface PinEntryProps {
  title: string;
  subtitle?: string;
  length?: number;
  /** Called with the full PIN. Return `{ ok: false }` to shake and clear. */
  onComplete: (pin: string) => Promise<PinResult> | PinResult;
  header?: ReactNode;
  footer?: ReactNode;
  accessory?: { icon: LucideIcon; label: string; onPress: () => void };
  disabled?: boolean;
  /** Replaces the status line (e.g. a lockout countdown). */
  statusOverride?: ReactNode;
  /** What a right PIN feels like: `unlock` on the lock screen, a plain success elsewhere. */
  successHaptic?: 'success' | 'unlock';
}

/** Title + dots + status + keypad. Shared by onboarding, lock and settings. */
export function PinEntry({
  title,
  subtitle,
  length = 6,
  onComplete,
  header,
  footer,
  accessory,
  disabled,
  statusOverride,
  successHaptic = 'success',
}: PinEntryProps) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [state, setState] = useState<'idle' | 'error' | 'success'>('idle');
  const [shakeKey, setShakeKey] = useState(0);
  const mounted = useRef(true);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );

  const onChange = async (next: string) => {
    if (state === 'error') setState('idle');
    setPin(next);
    if (next.length !== length) return;
    setBusy(true);
    // Let the last dot animate in before the (CPU-heavy) check starts.
    await new Promise((r) => setTimeout(r, 120));
    let result: PinResult;
    try {
      result = await onComplete(next);
    } catch {
      result = { ok: false };
    }
    // Before the mounted check: a right PIN on the lock screen unmounts it at once.
    if (result.ok) haptics.play(successHaptic);
    if (!mounted.current) return;
    setBusy(false);
    if (result.ok) {
      setState('success');
      setMessage(null);
      return;
    }
    haptics.error();
    setState('error');
    setShakeKey((k) => k + 1);
    setMessage(result.message ?? null);
    setTimeout(() => mounted.current && !result.keep && setPin(''), 350);
  };

  return (
    <View style={styles.root}>
      <View style={styles.top}>
        {header}
        <Text variant="title" align="center" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="callout" tone="secondary" align="center" style={styles.subtitle}>
            {subtitle}
          </Text>
        ) : null}
        <View style={styles.dotsWrap}>
          <PinDots length={length} filled={pin.length} state={state} shakeKey={shakeKey} />
        </View>
        <View style={styles.status}>
          {statusOverride ??
            (busy ? (
              <ActivityIndicator color={colors.accent} />
            ) : message ? (
              <Text variant="caption" tone="danger" align="center" style={styles.message}>
                {message}
              </Text>
            ) : null)}
        </View>
      </View>
      <PinPad
        value={pin}
        length={length}
        onChange={onChange}
        disabled={busy || disabled}
        accessory={accessory}
      />
      <View style={styles.footer}>{footer}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'space-between' },
  top: { alignItems: 'center', paddingHorizontal: spacing.lg },
  subtitle: { marginTop: spacing.sm, maxWidth: 320 },
  dotsWrap: { marginTop: spacing.xxl },
  status: { height: 68, justifyContent: 'center', marginTop: spacing.sm, paddingHorizontal: spacing.md },
  message: { maxWidth: 300 },
  footer: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: spacing.md },
});
