import { Image } from 'expo-image';
import {
  AlertTriangle,
  Download,
  Ghost,
  History,
  KeyRound,
  LockKeyhole,
  ScanFace,
  ShieldCheck,
  ShieldX,
  Trash2,
  Unlock,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import {
  ConfirmDialog,
  EmptyState,
  FadeIn,
  GlassCard,
  IconButton,
  PressableScale,
  Screen,
  Text,
  toast,
} from '@/components/ui';
import { b64 } from '@/features/security/crypto/bytes';
import { getVault, useSession } from '@/features/security/session';
import { useBiometricLabel } from '@/features/security/useBiometricLabel';
import type { LogEvent, LogEventType } from '@/features/security/vaultService';
import { colors, fonts, radii, spacing } from '@/theme';
import { ShieldLogArt } from '@/components/illustrations';

const DAY = 86_400_000;

const STYLE: Record<LogEventType, { icon: LucideIcon; tone: string }> = {
  unlockPin: { icon: Unlock, tone: colors.positive },
  unlockBiometric: { icon: ScanFace, tone: colors.positive },
  unlockRecovery: { icon: KeyRound, tone: colors.accentDeep },
  unlockDecoy: { icon: Ghost, tone: '#86698A' },
  failedPin: { icon: AlertTriangle, tone: colors.danger },
  lockedOut: { icon: ShieldX, tone: colors.danger },
  pinChanged: { icon: LockKeyhole, tone: colors.accentDeep },
  kitRotated: { icon: KeyRound, tone: colors.accentDeep },
  decoyCreated: { icon: Ghost, tone: '#86698A' },
  decoyRemoved: { icon: Ghost, tone: colors.textMuted },
  export: { icon: Download, tone: '#94672C' },
  breachCheck: { icon: ShieldCheck, tone: colors.accentDeep },
};

function IntruderPhoto({ id, label }: { id: string; label: string }) {
  const session = useSession((s) => s.session);
  const [uri, setUri] = useState<string | null>(null);
  const [big, setBig] = useState(false);

  useEffect(() => {
    let live = true;
    if (!session) return;
    void getVault()
      .then(({ service }) => service.readIntruderPhoto(session, id))
      .then((bytes) => {
        if (live && bytes) setUri(`data:image/jpeg;base64,${b64.encode(bytes)}`);
      });
    return () => {
      live = false;
    };
  }, [session, id]);

  return (
    <PressableScale
      onPress={() => setBig((v) => !v)}
      scaleTo={0.97}
      accessibilityRole="imagebutton"
      accessibilityLabel={label}
      style={[styles.photo, big && styles.photoBig]}
    >
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
      ) : (
        <ActivityIndicator color={colors.textMuted} />
      )}
    </PressableScale>
  );
}

function dayLabel(at: number, t: (k: string) => string, now: number) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (at >= start.getTime()) return t('stealth.today');
  if (at >= start.getTime() - DAY) return t('stealth.yesterday');
  return new Date(at).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}

export default function ActivityScreen() {
  const { t } = useTranslation();
  const { label: biometric } = useBiometricLabel();
  const session = useSession((s) => s.session);
  const [events, setEvents] = useState<LogEvent[] | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    let live = true;
    if (!session) return;
    void getVault()
      .then(({ service }) => service.readLog(session))
      .then((log) => live && setEvents(log))
      .catch(() => live && setEvents([]));
    return () => {
      live = false;
    };
  }, [session]);

  const stats = useMemo(() => {
    const recent = (events ?? []).filter((e) => e.at >= now - 7 * DAY);
    return [
      {
        label: t('stealth.activityStatUnlocks'),
        n: recent.filter((e) => e.type.startsWith('unlock')).length,
        bad: false,
      },
      {
        label: t('stealth.activityStatFailed'),
        n: recent.filter((e) => e.type === 'failedPin').length,
        bad: true,
      },
      { label: t('stealth.activityStatPhotos'), n: recent.filter((e) => e.photo).length, bad: true },
    ];
  }, [events, now, t]);

  const sections = useMemo(() => {
    const out: { label: string; items: LogEvent[] }[] = [];
    for (const e of events ?? []) {
      const label = dayLabel(e.at, t, now);
      const last = out.at(-1);
      if (last?.label === label) last.items.push(e);
      else out.push({ label, items: [e] });
    }
    return out;
  }, [events, now, t]);

  const detail = (e: LogEvent): string | null => {
    if (!e.detail) return null;
    const count = Number(e.detail);
    if (e.type === 'failedPin' || e.type === 'lockedOut') return t('stealth.detail_failed', { count });
    if (e.type === 'breachCheck') return t('stealth.detail_breachCheck', { count });
    if (e.type === 'export') {
      if (e.detail === 'bank') return t('stealth.detail_exportBank');
      if (e.detail === 'backup') return t('stealth.detail_exportBackup');
      if (e.detail.startsWith('share:'))
        return t(`stealth.detail_share_${e.detail.slice(6)}` as 'stealth.detail_share_doc');
      return t('stealth.detail_exportMedia', { count });
    }
    return null;
  };

  const remove = async (e: LogEvent) => {
    if (!session) return;
    const { service } = await getVault();
    await service.deleteLogEntry(session, e);
    setEvents((list) => list?.filter((x) => x.key !== e.key) ?? null);
  };

  const clear = async () => {
    setConfirmClear(false);
    if (!session) return;
    const { service } = await getVault();
    await service.clearLog(session);
    setEvents([]);
    toast(t('stealth.activityCleared'));
  };

  return (
    <Screen
      world="settings"
      back
      title={t('stealth.activityTitle')}
      subtitle={t('stealth.activitySubtitle')}
      headerRight={
        events?.length ? (
          <IconButton
            icon={Trash2}
            accessibilityLabel={t('stealth.activityClear')}
            onPress={() => setConfirmClear(true)}
          />
        ) : undefined
      }
    >
      {events === null ? (
        <ActivityIndicator color={colors.accentDeep} style={styles.loading} />
      ) : events.length === 0 ? (
        <EmptyState
          art={<ShieldLogArt />}
          icon={History}
          gradient="ids"
          title={t('stealth.activityEmptyTitle')}
          body={t('stealth.activityEmptyBody')}
        />
      ) : (
        <>
          <FadeIn index={1} style={styles.block}>
            <Text variant="overline" tone="muted" style={styles.overline}>
              {t('stealth.activityLast7')}
            </Text>
            <View style={styles.stats}>
              {stats.map((s) => (
                <View key={s.label} style={styles.stat}>
                  <Text style={[styles.statNum, s.bad && s.n > 0 && styles.statBad]}>{s.n}</Text>
                  <Text variant="caption" tone="muted" align="center">
                    {s.label}
                  </Text>
                </View>
              ))}
            </View>
          </FadeIn>

          {sections.map((sec, si) => (
            <FadeIn key={sec.label} index={Math.min(si + 2, 8)} style={styles.block}>
              <Text variant="overline" tone="muted" style={styles.overline}>
                {sec.label}
              </Text>
              <GlassCard padding={0} radius={24}>
                {sec.items.map((e, i) => {
                  const { icon: Icon, tone } = STYLE[e.type] ?? STYLE.pinChanged;
                  const sub = detail(e);
                  const title = t(`stealth.event_${e.type}`, { biometric });
                  return (
                    <View key={e.key} style={[styles.row, i > 0 && styles.divider]}>
                      <View style={[styles.rowIcon, { backgroundColor: `${tone}1F` }]}>
                        <Icon size={17} color={tone} strokeWidth={2.4} />
                      </View>
                      <View style={styles.flex}>
                        <Text variant="bodyStrong" numberOfLines={1}>
                          {title}
                        </Text>
                        <Text variant="caption" tone="muted" numberOfLines={1}>
                          {new Date(e.at).toLocaleTimeString(undefined, {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                          {sub ? ` · ${sub}` : ''}
                        </Text>
                        {e.photo && <IntruderPhoto id={e.photo} label={t('stealth.intruderPhoto')} />}
                      </View>
                      <PressableScale
                        onPress={() => void remove(e)}
                        scaleTo={0.9}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={`${t('stealth.activityDelete')}: ${title}`}
                        style={styles.delete}
                      >
                        <Trash2 size={16} color={colors.textFaint} strokeWidth={2.2} />
                      </PressableScale>
                    </View>
                  );
                })}
              </GlassCard>
            </FadeIn>
          ))}
        </>
      )}

      <ConfirmDialog
        visible={confirmClear}
        icon={Trash2}
        gradient="medical"
        title={t('stealth.activityClearTitle')}
        body={t('stealth.activityClearBody')}
        confirmLabel={t('stealth.activityClear')}
        cancelLabel={t('common.cancel')}
        destructive
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => void clear()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  loading: { marginTop: spacing.huge },
  block: { marginBottom: spacing.xxl },
  overline: { marginBottom: spacing.sm, marginLeft: spacing.sm },
  stats: { flexDirection: 'row', gap: spacing.md },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: colors.glassStrong,
  },
  statNum: { fontFamily: fonts.extrabold, fontSize: 24, color: colors.text },
  statBad: { color: colors.danger },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    paddingVertical: spacing.md,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairlineStrong },
  rowIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  photo: {
    width: 72,
    height: 96,
    marginTop: spacing.sm,
    borderRadius: radii.sm,
    overflow: 'hidden',
    backgroundColor: colors.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delete: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  photoBig: { width: '100%', height: 300 },
});
