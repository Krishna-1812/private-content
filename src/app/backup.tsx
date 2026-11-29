import { router } from 'expo-router';
import {
  AlertTriangle,
  CheckCircle2,
  FolderOpen,
  HardDriveDownload,
  History,
  KeyRound,
  Layers,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ProgressRing } from '@/components/photos/ProgressRing';
import { Button, FadeIn, GlassCard, ListRow, Screen, Text, toast } from '@/components/ui';
import { BackupInterruptedError, backupSizeEstimate, makeBackup } from '@/features/backup/flow';
import { agoKey } from '@/features/backup/when';
import { formatBytes } from '@/features/photos/model';
import { useSession } from '@/features/security/session';
import { useItems } from '@/features/vault/items';
import { colors, fonts, isDark, radii, spacing } from '@/theme';
import { celebrate } from '@/components/ui/Celebration';

function Point({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <View style={styles.point}>
      <View style={styles.pointIcon}>
        <Icon size={18} color={colors.accentDeep} strokeWidth={2.4} />
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" tone="muted">
          {body}
        </Text>
      </View>
    </View>
  );
}

export default function BackupScreen() {
  const { t } = useTranslation();
  const lastBackupAt = useSession((s) => s.prefs.lastBackupAt);
  const decoyMode = useSession((s) => !!s.session?.decoy);
  const itemCount = useItems((s) => s.items.length);
  const [estimate, setEstimate] = useState<number | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void backupSizeEstimate().then((n) => live && setEstimate(n));
    return () => {
      live = false;
    };
  }, []);

  const run = async () => {
    setError(null);
    setProgress(0);
    try {
      await makeBackup(setProgress);
      celebrate();
      toast(t('backup.done'), t('backup.doneBody'));
    } catch (e) {
      setError(e instanceof BackupInterruptedError ? t('backup.interrupted') : t('backup.failed'));
    } finally {
      setProgress(null);
    }
  };

  const ago = lastBackupAt ? agoKey(lastBackupAt) : null;
  const stale = !ago || ago.count > 30;

  if (progress !== null) {
    return (
      <Screen world="settings">
        <View style={styles.working}>
          <ProgressRing size={190} stroke={14} progress={progress}>
            <Text style={styles.percent}>{Math.round(progress * 100)}%</Text>
          </ProgressRing>
          <Text variant="title" align="center">
            {t('backup.working')}
          </Text>
          <Text variant="callout" tone="secondary" align="center" style={styles.workingBody}>
            {t('backup.workingBody')}
          </Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen world="settings" back title={t('backup.title')} subtitle={t('backup.subtitle')}>
      <FadeIn index={1}>
        <GlassCard variant="strong" style={[styles.status, stale && styles.statusStale]}>
          <View style={[styles.statusIcon, stale ? styles.statusIconStale : styles.statusIconOk]}>
            {stale ? (
              <AlertTriangle size={22} color={colors.warning} strokeWidth={2.4} />
            ) : (
              <CheckCircle2 size={22} color={colors.positive} strokeWidth={2.4} />
            )}
          </View>
          <View style={styles.flex}>
            <Text variant="headline">
              {ago
                ? t('backup.last', { when: t(`backup.ago_${ago.key}`, { count: ago.count }) })
                : t('backup.lastNever')}
            </Text>
            <Text variant="caption" tone="secondary">
              {ago ? t('backup.lastBody') : t('backup.lastNeverBody')}
            </Text>
          </View>
        </GlassCard>
      </FadeIn>

      <FadeIn index={2} style={styles.stats}>
        <View style={styles.stat}>
          {estimate === null ? (
            <ActivityIndicator color={colors.accentDeep} />
          ) : (
            <Text style={styles.statNum}>{formatBytes(estimate)}</Text>
          )}
          <Text variant="caption" tone="muted">
            {t('backup.sizeLabel')}
          </Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statNum}>{itemCount}</Text>
          <Text variant="caption" tone="muted">
            {t('backup.itemsLabel')}
          </Text>
        </View>
      </FadeIn>

      <FadeIn index={3}>
        <GlassCard variant="strong" style={styles.points}>
          <Point icon={KeyRound} title={t('backup.point1Title')} body={t('backup.point1Body')} />
          <Point icon={Layers} title={t('backup.point2Title')} body={t('backup.point2Body')} />
          <Point icon={FolderOpen} title={t('backup.point3Title')} body={t('backup.point3Body')} />
        </GlassCard>
      </FadeIn>

      <FadeIn index={4} style={styles.actions}>
        {error && (
          <Text variant="callout" tone="danger" align="center">
            {error}
          </Text>
        )}
        <Button
          label={t('backup.backUpNow')}
          icon={HardDriveDownload}
          size="lg"
          fullWidth
          onPress={() => void run()}
        />
        <Text variant="caption" tone="muted" align="center">
          {decoyMode ? t('backup.oldKitNote') : `${t('backup.notIncluded')} ${t('backup.oldKitNote')}`}
        </Text>
      </FadeIn>

      {!decoyMode && (
        <FadeIn index={5} style={styles.restore}>
          <GlassCard padding={0} radius={24}>
            <ListRow
              icon={History}
              gradient="ids"
              title={t('backup.restoreRow')}
              subtitle={t('backup.restoreRowBody')}
              onPress={() => router.push('/restore')}
              last
            />
          </GlassCard>
        </FadeIn>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  status: { flexDirection: 'row', gap: spacing.md, alignItems: 'center', marginBottom: spacing.lg },
  statusStale: { backgroundColor: isDark ? '#2E2618' : '#FFF9EE' },
  statusIcon: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  statusIconOk: { backgroundColor: 'rgba(78,127,98,0.12)' },
  statusIconStale: { backgroundColor: 'rgba(184,128,58,0.16)' },
  stats: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.glassStrong,
  },
  statNum: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.text },
  points: { gap: spacing.lg },
  point: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  pointIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { gap: spacing.md, marginTop: spacing.xxl },
  restore: { marginTop: spacing.xxl },
  working: { flex: 1, minHeight: 560, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  workingBody: { maxWidth: 300 },
  percent: { fontFamily: fonts.extrabold, fontSize: 40, color: colors.text },
});
