import { Image } from 'expo-image';
import { Check, Info } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';

import { FadeIn, GlassCard, PressableScale, Screen, Text, toast } from '@/components/ui';
import {
  APP_ICONS,
  canChangeAppIcon,
  setAppIcon,
  useAppIcon,
  type AppIconName,
} from '@/features/security/appIcon';
import { withAutoLockSuspended } from '@/features/security/session';
import { colors, fonts, radii, shadows, spacing } from '@/theme';

const IMAGES: Record<AppIconName | 'Default', number> = {
  Default: require('../../../assets/icon.png'),
  Calculator: require('../../../assets/icons/calculator.png'),
  Notes: require('../../../assets/icons/notes.png'),
  Weather: require('../../../assets/icons/weather.png'),
};

const OPTIONS: (AppIconName | null)[] = [null, ...APP_ICONS];

export default function AppIconScreen() {
  const { t } = useTranslation();
  const current = useAppIcon((s) => s.icon);
  const [supported] = useState(canChangeAppIcon);
  const [busy, setBusy] = useState(false);

  const choose = async (name: AppIconName | null) => {
    if (!supported || busy || name === current) return;
    setBusy(true);
    try {
      const ok = await withAutoLockSuspended(() => setAppIcon(name));
      toast(ok ? t('stealth.iconChanged') : t('stealth.iconFailed'));
    } catch {
      toast(t('stealth.iconFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen world="settings" back title={t('stealth.iconTitle')} subtitle={t('stealth.iconSubtitle')}>
      <FadeIn index={1}>
        <Text variant="callout" tone="secondary" style={styles.intro}>
          {t('stealth.iconBody')}
        </Text>
      </FadeIn>

      <FadeIn index={2} style={styles.grid}>
        {OPTIONS.map((name) => {
          const key = name ?? 'Default';
          const selected = current === name;
          return (
            <PressableScale
              key={key}
              onPress={() => void choose(name)}
              disabled={!supported}
              scaleTo={0.95}
              haptic="select"
              accessibilityRole="radio"
              accessibilityState={{ selected, disabled: !supported }}
              accessibilityLabel={t(`stealth.icon_${key}`)}
              style={[styles.option, selected && styles.optionOn]}
            >
              <View style={styles.iconWrap}>
                <Image source={IMAGES[key]} style={styles.icon} contentFit="cover" />
                {selected && (
                  <View style={styles.tick}>
                    <Check size={14} color="#FFFFFF" strokeWidth={3.2} />
                  </View>
                )}
              </View>
              <Text variant="label" style={selected ? styles.labelOn : undefined}>
                {t(`stealth.icon_${key}`)}
              </Text>
            </PressableScale>
          );
        })}
      </FadeIn>

      <FadeIn index={3}>
        <GlassCard variant="subtle" elevated={false} style={styles.note}>
          <Info size={18} color={colors.accentDeep} strokeWidth={2.2} />
          <Text variant="caption" tone="secondary" style={styles.flex}>
            {!supported
              ? t('stealth.iconUnavailable')
              : Platform.OS === 'ios'
                ? t('stealth.iconNoteIos')
                : t('stealth.iconNoteAndroid')}
          </Text>
        </GlassCard>
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  intro: { marginBottom: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginBottom: spacing.xxl },
  option: {
    width: '47.5%',
    flexGrow: 1,
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
    borderRadius: radii.xl,
    backgroundColor: colors.glassStrong,
    borderWidth: 2,
    borderColor: colors.glassBorder,
    boxShadow: shadows.sm,
  },
  optionOn: { borderColor: colors.accent, backgroundColor: colors.surface },
  iconWrap: { width: 84, height: 84 },
  icon: { width: 84, height: 84, borderRadius: 20, boxShadow: shadows.md },
  tick: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelOn: { color: colors.accentDeep, fontFamily: fonts.bold },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.lg },
});
