import { router } from 'expo-router';
import { AlertTriangle, FileLock2, FolderOpen, History, LogIn } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ProgressRing } from '@/components/photos/ProgressRing';
import { FlowShell } from '@/components/security/FlowShell';
import { PhraseInput, usePhrase } from '@/components/security/PhraseInput';
import { Button, ConfirmDialog, FadeIn, GlassCard, GradientIcon, Text } from '@/components/ui';
import { WrongRecoveryKitError, inspectBackup } from '@/features/backup/backup';
import { pickBackupFile, type PickedBackup } from '@/features/backup/files';
import { restoreBackup, type RestorePhase } from '@/features/backup/flow';
import { BackupFormatError, type BackupPreamble } from '@/features/backup/format';
import { accountWords, signInWithGoogle } from '@/features/cloud/account';
import { CloudError, cloudAvailable } from '@/features/cloud/api';
import { formatBytes } from '@/features/photos/model';
import { isValidPhrase } from '@/features/security/crypto/recovery';
import { useSession } from '@/features/security/session';
import { colors, fonts, radii, spacing } from '@/theme';

type Picked = PickedBackup & { preamble: BackupPreamble };

export default function RestoreScreen() {
  const { t } = useTranslation();
  const replacing = useSession((s) => s.status === 'unlocked');
  // Never from inside the decoy vault: it would erase the real one.
  const decoyMode = useSession((s) => !!s.session?.decoy);
  const { text, setText, words, complete } = usePhrase();
  const [file, setFile] = useState<Picked | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [work, setWork] = useState<{ phase: RestorePhase; fraction: number } | null>(null);
  // Backups open with the Google account; one from before that needs its 12 words.
  const [needsWords, setNeedsWords] = useState(!cloudAvailable());

  const choose = async () => {
    setError(null);
    const picked = await pickBackupFile();
    if (!picked) return;
    try {
      const preamble = await inspectBackup(picked.source);
      file?.source.close?.();
      setFile({ ...picked, preamble });
    } catch (e) {
      picked.source.close?.();
      setError(
        e instanceof BackupFormatError && /newer/.test(e.message) ? t('backup.newer') : t('backup.notBackup'),
      );
    }
  };

  const run = async () => {
    setConfirm(false);
    if (!file) return;
    if (needsWords && !isValidPhrase(words)) {
      setError(t('recover.invalid'));
      return;
    }
    setError(null);
    let key = words;
    if (!needsWords) {
      try {
        key = await accountWords((await signInWithGoogle()).token);
      } catch (e) {
        setError(e instanceof CloudError || e instanceof Error ? e.message : t('backup.restoreFailed'));
        return;
      }
    }
    setWork({ phase: 'checking', fraction: 0 });
    try {
      await restoreBackup(file.source, key, (phase, fraction) => setWork({ phase, fraction }));
      // The lock screen sends the restored vault on to "choose a new PIN".
      router.replace('/recover-pin');
    } catch (e) {
      setWork(null);
      if (e instanceof WrongRecoveryKitError && !needsWords) {
        // Another Google account, or a backup made before sign-in with Google.
        setNeedsWords(true);
        setError(t('backup.wrongAccount'));
        return;
      }
      setError(
        e instanceof WrongRecoveryKitError
          ? t('backup.wrongKit')
          : e instanceof BackupFormatError || (e as Error)?.name === 'DecryptionError'
            ? t('backup.damaged')
            : t('backup.restoreFailed'),
      );
    }
  };

  if (decoyMode) return null;

  if (work) {
    return (
      <FlowShell back={false}>
        <View style={styles.working}>
          <ProgressRing
            size={190}
            stroke={14}
            progress={work.phase === 'checking' ? work.fraction * 0.5 : 0.5 + work.fraction * 0.5}
          >
            <Text style={styles.percent}>
              {Math.round(
                (work.phase === 'checking' ? work.fraction * 0.5 : 0.5 + work.fraction * 0.5) * 100,
              )}
              %
            </Text>
          </ProgressRing>
          <Text variant="title" align="center">
            {work.phase === 'checking' ? t('backup.checking') : t('backup.restoring')}
          </Text>
          <Text variant="callout" tone="secondary" align="center" style={styles.narrow}>
            {t('backup.restoringBody')}
          </Text>
        </View>
      </FlowShell>
    );
  }

  return (
    <FlowShell scroll>
      <FadeIn index={0} style={styles.head}>
        <GradientIcon icon={History} gradient="ids" size={64} />
        <Text variant="display">{t('backup.restoreTitle')}</Text>
        <Text variant="body" tone="secondary">
          {t('backup.restoreIntro')}
        </Text>
      </FadeIn>

      {replacing && (
        <FadeIn index={1}>
          <GlassCard variant="subtle" elevated={false} style={styles.warn}>
            <AlertTriangle size={18} color={colors.danger} strokeWidth={2.4} />
            <Text variant="caption" tone="danger" style={styles.flex}>
              {t('backup.restoreReplaceWarning')}
            </Text>
          </GlassCard>
        </FadeIn>
      )}

      {file ? (
        <>
          <FadeIn index={1}>
            <GlassCard variant="strong" style={styles.file}>
              <View style={styles.fileIcon}>
                <FileLock2 size={22} color={colors.accentDeep} strokeWidth={2.2} />
              </View>
              <View style={styles.flex}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {file.name}
                </Text>
                <Text variant="caption" tone="muted">
                  {t('backup.madeOn', {
                    date: new Date(file.preamble.createdAt).toLocaleDateString(undefined, {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    }),
                  })}{' '}
                  · {formatBytes(file.source.size)}
                </Text>
              </View>
            </GlassCard>
          </FadeIn>
          {needsWords ? (
            <>
              <FadeIn index={2}>
                <Text variant="headline" style={styles.wordsTitle}>
                  {t('backup.wordsTitle')}
                </Text>
              </FadeIn>
              <PhraseInput
                text={text}
                words={words}
                onChangeText={(v) => {
                  setText(v);
                  setError(null);
                }}
                accessibilityLabel={t('backup.wordsTitle')}
                startIndex={3}
              />
            </>
          ) : null}
          <FadeIn index={5} style={styles.actions}>
            <Text variant="caption" tone="danger" align="center" style={styles.error}>
              {error ?? ' '}
            </Text>
            <Button
              label={needsWords ? t('backup.restore') : t('backup.restoreGoogle')}
              icon={needsWords ? History : LogIn}
              size="lg"
              fullWidth
              disabled={needsWords && !complete}
              onPress={() => (replacing ? setConfirm(true) : void run())}
            />
            <Button
              label={t('backup.chooseAnother')}
              icon={FolderOpen}
              variant="ghost"
              fullWidth
              onPress={() => void choose()}
            />
          </FadeIn>
        </>
      ) : (
        <FadeIn index={2} style={styles.actions}>
          <Text variant="caption" tone="danger" align="center" style={styles.error}>
            {error ?? ' '}
          </Text>
          <Button
            label={t('backup.choose')}
            icon={FolderOpen}
            size="lg"
            fullWidth
            onPress={() => void choose()}
          />
        </FadeIn>
      )}

      <ConfirmDialog
        visible={confirm}
        icon={AlertTriangle}
        gradient="medical"
        title={t('backup.replaceTitle')}
        body={t('backup.replaceBody')}
        confirmLabel={t('backup.replaceConfirm')}
        cancelLabel={t('common.cancel')}
        destructive
        onCancel={() => setConfirm(false)}
        onConfirm={() => void run()}
      />
    </FlowShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  head: { gap: spacing.md, marginBottom: spacing.xl },
  warn: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  file: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  fileIcon: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordsTitle: { marginTop: spacing.xxl },
  actions: { gap: spacing.sm, marginTop: spacing.lg },
  error: { minHeight: 18 },
  working: { flex: 1, minHeight: 600, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  narrow: { maxWidth: 300 },
  percent: { fontFamily: fonts.extrabold, fontSize: 40, color: colors.text },
});
