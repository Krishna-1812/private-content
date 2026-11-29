import { EyeOff, Ghost, KeyRound, Sparkles, Trash2, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { FlowShell } from '@/components/security/FlowShell';
import { PinEntry } from '@/components/security/PinEntry';
import { Button, ConfirmDialog, FadeIn, GlassCard, GradientIcon, Screen, Text, toast } from '@/components/ui';
import { wipeVaultMedia } from '@/features/media/wipe';
import { logActivity } from '@/features/security/activity';
import { pinProblem } from '@/features/security/pinRules';
import { getVault, useSession } from '@/features/security/session';
import { useBiometricLabel } from '@/features/security/useBiometricLabel';
import { PinInUseError } from '@/features/security/vaultService';
import { colors, radii, spacing } from '@/theme';

type Stage = 'info' | 'pin' | 'confirm';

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

export default function DecoyScreen() {
  const { t } = useTranslation();
  const { label: biometric } = useBiometricLabel();
  const session = useSession((s) => s.session);
  const hasDecoy = useSession((s) => s.hasDecoy);
  const refreshDecoy = useSession((s) => s.refreshDecoy);
  const [stage, setStage] = useState<Stage>('info');
  const [first, setFirst] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState(false);

  // Never reachable from inside the decoy vault itself.
  if (session?.decoy) return null;

  if (stage !== 'info') {
    const isPin = stage === 'pin';
    return (
      <FlowShell step={isPin ? 1 : 2} total={2} onBack={() => setStage('info')}>
        <PinEntry
          key={stage}
          title={isPin ? t('stealth.decoyPinTitle') : t('stealth.decoyConfirmTitle')}
          subtitle={isPin ? t('stealth.decoyPinBody') : t('stealth.decoyConfirmBody')}
          onComplete={async (pin) => {
            if (isPin) {
              const problem = pinProblem(pin);
              if (problem) return { ok: false, message: t(`onboarding.pinWeak_${problem}`) };
              setFirst(pin);
              setTimeout(() => setStage('confirm'), 200);
              return { ok: true };
            }
            if (pin !== first || !session) {
              setTimeout(() => setStage('pin'), 1200);
              return { ok: false, message: t('onboarding.pinMismatch') };
            }
            const { service } = await getVault();
            try {
              const replaced = await service.createDecoy(session, pin);
              if (replaced) await wipeVaultMedia(replaced);
            } catch (e) {
              if (e instanceof PinInUseError) {
                setTimeout(() => setStage('pin'), 1400);
                return { ok: false, message: t('stealth.pinInUse') };
              }
              throw e;
            }
            await refreshDecoy();
            void logActivity('decoyCreated');
            toast(t('stealth.decoyCreated'));
            setTimeout(() => setStage('info'), 400);
            return { ok: true };
          }}
        />
      </FlowShell>
    );
  }

  const remove = async () => {
    setBusy(true);
    try {
      const { service } = await getVault();
      const id = await service.removeDecoy();
      if (id) await wipeVaultMedia(id);
      await refreshDecoy();
      void logActivity('decoyRemoved');
      toast(t('stealth.decoyRemoved'));
    } finally {
      setBusy(false);
      setConfirmRemove(false);
    }
  };

  return (
    <Screen world="settings" back title={t('stealth.decoyTitle')} subtitle={t('stealth.decoySubtitle')}>
      <FadeIn index={1} style={styles.hero}>
        <View style={styles.ghosts}>
          <View style={[styles.ghostBack, hasDecoy && styles.ghostBackOn]}>
            <GradientIcon icon={KeyRound} gradient="sky" size={64} glow={false} />
          </View>
          <GradientIcon icon={Ghost} gradient="photos" size={92} />
        </View>
        <Text variant="title" align="center" style={styles.heroTitle}>
          {hasDecoy ? t('stealth.decoyOnTitle') : t('stealth.decoyHero')}
        </Text>
        {hasDecoy && (
          <Text variant="callout" tone="secondary" align="center">
            {t('stealth.decoyOnBody')}
          </Text>
        )}
      </FadeIn>

      {hasDecoy ? (
        <>
          <FadeIn index={2}>
            <GlassCard variant="subtle" elevated={false} style={styles.tip}>
              <Sparkles size={18} color={colors.accentDeep} strokeWidth={2.2} />
              <Text variant="caption" tone="secondary" style={styles.flex}>
                {t('stealth.decoyFillHint')}
              </Text>
            </GlassCard>
          </FadeIn>
          <FadeIn index={3} style={styles.actions}>
            <Button
              label={t('stealth.decoyReset')}
              icon={KeyRound}
              variant="secondary"
              onPress={() => setStage('pin')}
              fullWidth
            />
            <Text variant="caption" tone="muted" align="center">
              {t('stealth.decoyResetBody')}
            </Text>
            <Button
              label={t('stealth.decoyRemove')}
              icon={Trash2}
              variant="danger"
              onPress={() => setConfirmRemove(true)}
              fullWidth
            />
          </FadeIn>
        </>
      ) : (
        <>
          <FadeIn index={2}>
            <GlassCard variant="strong" style={styles.points}>
              <Point
                icon={KeyRound}
                title={t('stealth.decoyPoint1Title')}
                body={t('stealth.decoyPoint1Body')}
              />
              <Point
                icon={Sparkles}
                title={t('stealth.decoyPoint2Title')}
                body={t('stealth.decoyPoint2Body')}
              />
              <Point
                icon={EyeOff}
                title={t('stealth.decoyPoint3Title')}
                body={t('stealth.decoyPoint3Body')}
              />
            </GlassCard>
          </FadeIn>
          <FadeIn index={3} style={styles.actions}>
            <Button
              label={t('stealth.decoySetUp')}
              icon={Ghost}
              onPress={() => setStage('pin')}
              fullWidth
              size="lg"
            />
          </FadeIn>
        </>
      )}

      <FadeIn index={4}>
        <Text variant="caption" tone="muted" align="center" style={styles.bio}>
          {t('stealth.decoyBioNote', { biometric })}
        </Text>
      </FadeIn>

      <ConfirmDialog
        visible={confirmRemove}
        icon={Trash2}
        gradient="medical"
        title={t('stealth.decoyRemoveTitle')}
        body={t('stealth.decoyRemoveBody')}
        confirmLabel={t('stealth.decoyRemove')}
        cancelLabel={t('common.cancel')}
        destructive
        loading={busy}
        onCancel={() => setConfirmRemove(false)}
        onConfirm={() => void remove()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { alignItems: 'center', gap: spacing.md, marginBottom: spacing.xxl },
  ghosts: { width: 160, height: 120, alignItems: 'center', justifyContent: 'center' },
  ghostBack: { position: 'absolute', left: 6, top: 8, opacity: 0.55, transform: [{ rotate: '-12deg' }] },
  ghostBackOn: { opacity: 0.9 },
  heroTitle: { maxWidth: 320 },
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
  tip: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.lg },
  bio: { marginTop: spacing.xl },
});
