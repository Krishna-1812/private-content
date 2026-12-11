import { Check, Moon, RefreshCw, Smartphone, Sun } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ConfirmDialog, FadeIn, GlassCard, PressableScale, Screen, Text } from '@/components/ui';
import { restartForAppearance, useAppearance } from '@/features/appearance/store';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radii, spacing } from '@/theme';
import type { AppearancePref } from '@/theme/preference';

/** Fixed preview colours: each tile shows its own look, whatever the app is in now. */
const LOOKS = {
  light: {
    bg: '#F2EFE9',
    pools: ['#A3C1AE', '#E3B59C', '#A9B8D2'],
    glass: 'rgba(255,255,255,0.5)',
    rim: 'inset 0px 1px 0px rgba(255,255,255,0.95), inset 0px 0px 0px 0.5px rgba(255,255,255,0.6)',
    line: '#1A1916',
    tiles: ['#5C6F86', '#86698A', '#5F8270', '#4F7F84'],
  },
  dark: {
    bg: '#131210',
    pools: ['#22443A', '#4E2E25', '#24365A'],
    glass: 'rgba(255,255,255,0.08)',
    rim: 'inset 0px 1px 0px rgba(255,255,255,0.3), inset 0px 0px 0px 0.5px rgba(255,255,255,0.1)',
    line: '#F2EFE9',
    tiles: ['#5E7290', '#8C6E91', '#5F8672', '#4F8388'],
  },
} as const;

/** A tiny Home: colour pools behind clear glass tiles, each with its solid icon, and the split tab bar. */
function MiniPhone({ look }: { look: keyof typeof LOOKS }) {
  const l = LOOKS[look];
  const pane = { backgroundColor: l.glass, boxShadow: l.rim };
  const tile = (i: number, style: object) => (
    <View style={[style, pane]}>
      <View style={[styles.miniIcon, { backgroundColor: l.tiles[i] }]} />
    </View>
  );
  return (
    <View style={[styles.mini, { backgroundColor: l.bg }]}>
      <View style={[styles.pool, styles.poolA, { backgroundColor: l.pools[0] }]} />
      <View style={[styles.pool, styles.poolB, { backgroundColor: l.pools[1] }]} />
      <View style={[styles.pool, styles.poolC, { backgroundColor: l.pools[2] }]} />
      <View style={[styles.miniTitle, { backgroundColor: l.line }]} />
      <View style={[styles.miniSearch, pane]} />
      <View style={styles.miniGrid}>
        {tile(0, styles.miniTall)}
        <View style={styles.miniCol}>
          {tile(1, styles.miniTile)}
          {tile(2, styles.miniTile)}
        </View>
      </View>
      {tile(3, styles.miniWide)}
      <View style={styles.miniTabs}>
        <View style={[styles.miniBar, pane]} />
        <View style={[styles.miniAdd, { backgroundColor: l.line }]} />
      </View>
    </View>
  );
}

function Preview({ pref }: { pref: AppearancePref }) {
  if (pref !== 'system') return <MiniPhone look={pref} />;
  // Half light, half dark: a hard split, not a blend.
  return (
    <View style={styles.split}>
      <View style={styles.half}>
        <View style={[styles.double, styles.fromLeft]}>
          <MiniPhone look="light" />
        </View>
      </View>
      <View style={styles.half}>
        <View style={[styles.double, styles.fromRight]}>
          <MiniPhone look="dark" />
        </View>
      </View>
    </View>
  );
}

const OPTIONS: { pref: AppearancePref; icon: typeof Sun }[] = [
  { pref: 'system', icon: Smartphone },
  { pref: 'light', icon: Sun },
  { pref: 'dark', icon: Moon },
];

export default function AppearanceScreen() {
  const { t } = useTranslation();
  const pref = useAppearance((s) => s.pref);
  const pending = useAppearance((s) => s.pending);
  const setPref = useAppearance((s) => s.setPref);
  const [ask, setAsk] = useState(false);

  return (
    <Screen back world="settings" title={t('appearance.title')} subtitle={t('appearance.subtitle')}>
      <FadeIn index={1} style={styles.row}>
        {OPTIONS.map(({ pref: p, icon: Icon }) => {
          const on = pref === p;
          return (
            <PressableScale
              key={p}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t(`appearance.${p}`)}
              onPress={() => {
                if (on) return;
                haptics.select();
                setPref(p);
                if (useAppearance.getState().pending) setAsk(true);
              }}
              style={styles.option}
            >
              <View style={[styles.frame, on && styles.frameOn]}>
                <Preview pref={p} />
              </View>
              <View style={styles.label}>
                <Icon size={15} color={on ? colors.text : colors.textMuted} strokeWidth={2.2} />
                <Text variant="label" style={on ? styles.labelOn : styles.labelOff}>
                  {t(`appearance.${p}`)}
                </Text>
              </View>
              <View style={[styles.radio, on && styles.radioOn]}>
                {on ? <Check size={12} color={colors.onInk} strokeWidth={3.2} /> : null}
              </View>
            </PressableScale>
          );
        })}
      </FadeIn>

      <FadeIn index={2}>
        <GlassCard padding={spacing.lg} radius={radii.lg} style={styles.note}>
          <Text variant="callout" tone="secondary">
            {t(`appearance.${pref}Hint`)}
          </Text>
          {pending ? (
            <PressableScale onPress={restartForAppearance} style={styles.restart} accessibilityRole="button">
              <RefreshCw size={16} color={colors.onInk} strokeWidth={2.2} />
              <Text variant="label" style={styles.restartText}>
                {t('appearance.restartNow')}
              </Text>
            </PressableScale>
          ) : null}
        </GlassCard>
      </FadeIn>

      <ConfirmDialog
        visible={ask}
        icon={RefreshCw}
        gradient="sky"
        title={t('appearance.restartTitle')}
        body={t('appearance.restartBody')}
        confirmLabel={t('appearance.restartNow')}
        cancelLabel={t('appearance.later')}
        onCancel={() => setAsk(false)}
        onConfirm={() => {
          setAsk(false);
          restartForAppearance();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xl },
  option: { flex: 1, alignItems: 'center', gap: spacing.sm },
  frame: {
    width: '100%',
    aspectRatio: 0.56,
    borderRadius: 22,
    padding: 5,
    backgroundColor: colors.glassStrong,
    borderWidth: 2,
    borderColor: colors.hairline,
    overflow: 'hidden',
  },
  frameOn: { borderColor: colors.text },
  mini: { flex: 1, borderRadius: 17, padding: 9, gap: 6, overflow: 'hidden' },
  miniTitle: { width: '62%', height: 7, borderRadius: 4, marginTop: 6, opacity: 0.9 },
  miniSearch: { height: 12, borderRadius: 6 },
  pool: { position: 'absolute', width: '90%', aspectRatio: 1, borderRadius: 999, opacity: 0.6, filter: 'blur(14px)' } as object,
  poolA: { top: '-10%', left: '-30%' },
  poolB: { top: '30%', right: '-40%' },
  poolC: { bottom: '-20%', left: '-20%' },
  miniIcon: { width: 9, height: 9, borderRadius: 3, margin: 5 },
  miniTabs: { flexDirection: 'row', gap: 4, height: 14 },
  miniBar: { flex: 1, borderRadius: 7 },
  miniAdd: { width: 14, borderRadius: 7 },
  miniGrid: { flexDirection: 'row', gap: 5, flex: 1 },
  miniTall: { flex: 1, borderRadius: 9 },
  miniCol: { flex: 1, gap: 5 },
  miniTile: { flex: 1, borderRadius: 9 },
  miniWide: { height: '22%', borderRadius: 9 },
  split: { flex: 1, flexDirection: 'row', borderRadius: 17, overflow: 'hidden' },
  half: { flex: 1, overflow: 'hidden' },
  double: { position: 'absolute', top: 0, bottom: 0, width: '200%', flexDirection: 'row' },
  fromLeft: { left: 0 },
  fromRight: { right: 0 },
  label: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  labelOn: { fontFamily: fonts.semibold, color: colors.text },
  labelOff: { color: colors.textMuted },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.hairlineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  note: { gap: spacing.md },
  restart: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.ink,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radii.pill,
  },
  restartText: { color: colors.onInk, fontFamily: fonts.semibold },
});
