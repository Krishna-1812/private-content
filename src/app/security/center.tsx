import { useCameraPermissions } from 'expo-camera';
import { router, type Href } from 'expo-router';
import {
  BellOff,
  CalendarX,
  Camera,
  Check,
  Eraser,
  Ghost,
  HardDriveDownload,
  History,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  Smartphone,
  Timer,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { LiquidGlass } from '@/components/glass';
import { ProgressRing } from '@/components/photos/ProgressRing';
import {
  ChoiceChip,
  ConfirmDialog,
  FadeIn,
  GlassCard,
  ListRow,
  PressableScale,
  Screen,
  Switch,
  Text,
  AnimatedNumber,
} from '@/components/ui';
import { useAppIcon } from '@/features/security/appIcon';
import { scoreBand, securityScore, type SecurityCheckId } from '@/features/security/score';
import { useSession, withAutoLockSuspended } from '@/features/security/session';
import { useBiometricLabel } from '@/features/security/useBiometricLabel';
import { useSecurityScore } from '@/features/security/useSecurityScore';
import { WIPE_OPTIONS } from '@/features/security/vaultService';
import { colors, fonts, radii, spacing, type GradientName } from '@/theme';

const BAND_COLORS: Record<ReturnType<typeof scoreBand>, [string, string]> = {
  strong: ['#4E7F62', '#4E7F62'],
  good: ['#5C6F86', '#5C6F86'],
  weak: ['#B8803A', '#B8803A'],
};

const CHECK_ICONS: Record<SecurityCheckId, LucideIcon> = {
  pin: LockKeyhole,
  recoveryKit: KeyRound,
  biometrics: ShieldCheck,
  autoLock: Timer,
  passwords: KeyRound,
  expired: CalendarX,
  intruder: Camera,
  decoy: Ghost,
  wipe: Eraser,
  backup: HardDriveDownload,
};

const CHECK_ROUTES: Partial<Record<SecurityCheckId, Href>> = {
  recoveryKit: '/security/recovery-kit',
  biometrics: '/security',
  autoLock: '/security',
  passwords: '/passwords/insights',
  expired: '/',
  decoy: '/security/decoy',
  backup: '/backup',
};

function Group({ title, children, index }: { title: string; children: React.ReactNode; index: number }) {
  return (
    <FadeIn index={index} style={styles.group}>
      <Text variant="overline" tone="muted" style={styles.groupTitle}>
        {title}
      </Text>
      <GlassCard padding={0} radius={24}>
        {children}
      </GlassCard>
    </FadeIn>
  );
}

export default function SecurityCenter() {
  const { t } = useTranslation();
  const { label: biometric, icon: bioIcon } = useBiometricLabel();
  const prefs = useSession((s) => s.prefs);
  const setPrefs = useSession((s) => s.setPrefs);
  const decoyMode = useSession((s) => !!s.session?.decoy);
  const hasDecoy = useSession((s) => s.hasDecoy);
  const { checks } = useSecurityScore();
  const [cameraPermission, requestCamera] = useCameraPermissions();
  const [cameraNote, setCameraNote] = useState(false);
  const [pendingWipe, setPendingWipe] = useState<number | null>(null);

  // Inside the decoy vault nothing may hint that another vault (or its traps) exists.
  const visibleChecks = decoyMode
    ? checks.filter((c) => c.id !== 'decoy' && c.id !== 'intruder' && c.id !== 'wipe')
    : checks;
  const score = securityScore(visibleChecks);
  const band = scoreBand(score);
  const icon = useAppIcon((st) => st.icon);

  const toggleIntruder = async (next: boolean) => {
    setCameraNote(false);
    if (!next) return void setPrefs({ intruderSelfie: false });
    let granted = cameraPermission?.granted ?? false;
    if (!granted) {
      const res = await withAutoLockSuspended(() => requestCamera());
      granted = res.granted;
    }
    if (!granted) return setCameraNote(true);
    await setPrefs({ intruderSelfie: true });
  };

  const fix = (id: SecurityCheckId) => {
    if (id === 'intruder') return void toggleIntruder(true);
    if (id === 'wipe') return setPendingWipe(10);
    const href = CHECK_ROUTES[id];
    if (href) router.push(href);
  };

  return (
    <Screen world="settings" back title={t('stealth.title')} subtitle={t('stealth.subtitle')}>
      <FadeIn index={1}>
        <LiquidGlass radius={radii.xxl} sheen={0.9} style={styles.hero}>
          <ProgressRing size={168} stroke={13} progress={score / 100} colors={BAND_COLORS[band]}>
            <AnimatedNumber
              value={score}
              duration={900}
              style={styles.score}
              accessibilityLabel={`${t('stealth.score')}: ${score}`}
            />
            <Text variant="caption" tone="muted">
              {t('stealth.score')}
            </Text>
          </ProgressRing>
          <View style={styles.heroText}>
            <Text variant="headline" align="center">
              {t(`stealth.band_${band}`)}
            </Text>
            <Text variant="caption" tone="muted" align="center">
              {t('stealth.stepsDone', {
                done: visibleChecks.filter((c) => c.done).length,
                total: visibleChecks.length,
              })}
            </Text>
          </View>
        </LiquidGlass>
      </FadeIn>

      <Group title={t('stealth.checklist')} index={2}>
        {visibleChecks.map((c, i) => {
          const Icon = c.id === 'biometrics' ? bioIcon : CHECK_ICONS[c.id];
          const canFix = !c.done && (CHECK_ROUTES[c.id] || c.id === 'intruder' || c.id === 'wipe');
          return (
            <PressableScale
              key={c.id}
              onPress={canFix ? () => fix(c.id) : undefined}
              disabled={!canFix}
              scaleTo={0.98}
              accessibilityRole={canFix ? 'button' : undefined}
              accessibilityState={{ checked: c.done }}
              accessibilityLabel={t(`stealth.check_${c.id}`, { biometric })}
              style={[styles.check, i > 0 && styles.divider]}
            >
              <View style={[styles.checkIcon, c.done ? styles.checkIconDone : styles.checkIconTodo]}>
                <Icon size={17} color={c.done ? colors.positive : '#94672C'} strokeWidth={2.4} />
              </View>
              <View style={styles.flex}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {t(`stealth.check_${c.id}`, { biometric })}
                </Text>
                <Text variant="caption" tone="muted" numberOfLines={2}>
                  {t(`stealth.checkBody_${c.id}`)}
                </Text>
              </View>
              {c.done ? (
                <View style={styles.tick}>
                  <Check size={13} color="#FFFFFF" strokeWidth={3.2} />
                </View>
              ) : (
                <View style={styles.points}>
                  <Text style={styles.pointsText}>+{c.weight}</Text>
                </View>
              )}
            </PressableScale>
          );
        })}
      </Group>

      {!decoyMode && (
        <>
          <Group title={t('stealth.sectionStealth')} index={3}>
            <ListRow
              icon={Ghost}
              gradient="photos"
              title={t('stealth.decoyRow')}
              value={hasDecoy ? t('security.bioOn') : t('security.bioOff')}
              onPress={() => router.push('/security/decoy')}
            />
            <ListRow
              icon={Smartphone}
              gradient="cards"
              title={t('stealth.iconRow')}
              value={t(`stealth.icon_${icon ?? 'Default'}`)}
              onPress={() => router.push('/security/icon')}
            />
            <ListRow
              icon={BellOff}
              gradient="notes"
              title={t('stealth.discreetRow')}
              subtitle={t('stealth.discreetRowBody')}
              right={
                <Switch
                  value={prefs.discreetNotifications}
                  onValueChange={(v) => void setPrefs({ discreetNotifications: v })}
                  accessibilityLabel={t('stealth.discreetRow')}
                />
              }
              last
            />
          </Group>

          <Group title={t('stealth.sectionProtection')} index={4}>
            <ListRow
              icon={Camera}
              gradient="medical"
              title={t('stealth.intruderRow')}
              subtitle={t('stealth.intruderRowBody')}
              right={
                <Switch
                  value={prefs.intruderSelfie}
                  onValueChange={(v) => void toggleIntruder(v)}
                  accessibilityLabel={t('stealth.intruderRow')}
                />
              }
              last
            />
          </Group>
          {cameraNote && (
            <Text variant="caption" tone="danger" style={styles.note}>
              {t('stealth.intruderDenied')}
            </Text>
          )}

          <FadeIn index={5} style={styles.group}>
            <GlassCard variant="strong" style={styles.wipe}>
              <View style={styles.wipeHead}>
                <WipeBadge gradient={prefs.wipeAfter ? 'medical' : 'sky'} />
                <View style={styles.flex}>
                  <Text variant="headline">{t('stealth.wipeTitle')}</Text>
                  <Text variant="caption" tone="muted">
                    {t('stealth.wipeBody')}
                  </Text>
                </View>
              </View>
              <View style={styles.chips}>
                {WIPE_OPTIONS.map((n) => (
                  <ChoiceChip
                    key={n}
                    label={n ? t('stealth.wipeN', { count: n }) : t('stealth.wipeOff')}
                    selected={prefs.wipeAfter === n}
                    onPress={() => (n ? setPendingWipe(n) : void setPrefs({ wipeAfter: 0 }))}
                  />
                ))}
              </View>
            </GlassCard>
          </FadeIn>

          <Group title={t('stealth.sectionActivity')} index={6}>
            <ListRow
              icon={History}
              gradient="ids"
              title={t('stealth.activityRow')}
              subtitle={t('stealth.activityRowBody')}
              onPress={() => router.push('/security/activity')}
              last
            />
          </Group>
        </>
      )}

      <ConfirmDialog
        visible={pendingWipe !== null}
        icon={Eraser}
        gradient="medical"
        title={t('stealth.wipeConfirmTitle', { count: pendingWipe ?? 10 })}
        body={t('stealth.wipeConfirmBody', { count: pendingWipe ?? 10 })}
        confirmLabel={t('stealth.wipeConfirm')}
        cancelLabel={t('common.cancel')}
        destructive
        onCancel={() => setPendingWipe(null)}
        onConfirm={() => {
          const n = pendingWipe ?? 0;
          setPendingWipe(null);
          void setPrefs({ wipeAfter: n });
        }}
      />
    </Screen>
  );
}

function WipeBadge({ gradient }: { gradient: GradientName }) {
  return (
    <View
      style={[
        styles.wipeBadge,
        { backgroundColor: gradient === 'medical' ? colors.dangerSoft : colors.accentSoft },
      ]}
    >
      <Eraser
        size={20}
        color={gradient === 'medical' ? colors.danger : colors.accentDeep}
        strokeWidth={2.4}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: {
    alignItems: 'center',
    gap: spacing.lg,
    marginBottom: spacing.xxl,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.xl,
  },
  heroText: { alignItems: 'center', gap: 2 },
  score: { fontFamily: fonts.extrabold, fontSize: 48, lineHeight: 54, color: colors.text },
  group: { marginBottom: spacing.xxl },
  groupTitle: { marginBottom: spacing.sm, marginLeft: spacing.sm },
  check: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairlineStrong },
  checkIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  checkIconDone: { backgroundColor: 'rgba(78,127,98,0.12)' },
  checkIconTodo: { backgroundColor: 'rgba(184,128,58,0.16)' },
  tick: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.positive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  points: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.accentSoft,
  },
  pointsText: { fontFamily: fonts.bold, fontSize: 12, color: colors.accentDeep },
  note: { marginTop: -spacing.lg, marginBottom: spacing.xl, marginHorizontal: spacing.sm },
  wipe: { gap: spacing.lg },
  wipeHead: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  wipeBadge: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
