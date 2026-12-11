import { router } from 'expo-router';
import {
  BadgePercent,
  Image as ImageIcon,
  LockKeyhole,
  LogIn,
  MessageCircle,
  PowerOff,
  ScanLine,
  Server,
  Sparkles,
  UserRound,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AiMark } from '@/components/ai/AiMark';
import { Button, ConfirmDialog, FadeIn, GlassCard, GradientIcon, Screen, Text, toast } from '@/components/ui';
import { checkServerAi, disableAi, enableAi, reconnectAi, useAi, useSessionAi } from '@/features/ai/account';
import { CloudError, cloudAvailable } from '@/features/cloud/api';
import { useSessionCloud } from '@/features/cloud/sync';
import { celebrate } from '@/components/ui/Celebration';
import { colors, spacing, type GradientName } from '@/theme';

const message = (e: unknown, fallback: string) =>
  e instanceof CloudError && e.message ? e.message : e instanceof Error && e.message ? e.message : fallback;

function Feature({ icon, gradient, title, body }: { icon: LucideIcon; gradient: GradientName; title: string; body: string }) {
  return (
    <View style={styles.feature}>
      <GradientIcon icon={icon} gradient={gradient} size={40} iconSize={19} />
      <View style={styles.flex}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="callout" tone="secondary">
          {body}
        </Text>
      </View>
    </View>
  );
}

function Point({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <View style={styles.point}>
      <Icon size={17} color={colors.textMuted} strokeWidth={2} style={styles.pointIcon} />
      <Text variant="callout" tone="secondary" style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

/** Settings → AI assistant: what it does, what gets sent, and the one-time switch. */
export default function AiScreen() {
  const { t } = useTranslation();
  const account = useSessionAi();
  const cloud = useSessionCloud();
  const serverReady = useAi((s) => s.serverReady);
  const signedOut = useAi((s) => s.signedOut);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);

  useEffect(() => {
    void checkServerAi();
  }, []);

  const available = cloudAvailable();
  const on = !!account;

  const turnOn = async () => {
    setBusy(true);
    setError(null);
    try {
      await enableAi();
      celebrate();
      toast(t('ai.turnedOn'));
    } catch (e) {
      setError(message(e, t('cloud.errorGeneric')));
    } finally {
      setBusy(false);
    }
  };

  const renew = async () => {
    setBusy(true);
    setError(null);
    try {
      await reconnectAi();
      if (cloud) router.push('/cloud');
    } catch (e) {
      setError(message(e, t('cloud.errorGeneric')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen world="settings" back title={t('ai.title')} subtitle={t('ai.subtitle')}>
      <FadeIn index={1}>
        <GlassCard variant="strong" padding={spacing.xl} style={styles.card}>
          <View style={styles.head}>
            <AiMark size={48} />
            <View style={styles.flex}>
              <Text variant="headline">{on ? t('ai.on') : t('ai.off')}</Text>
              <Text variant="callout" tone="secondary">
                {on ? t('ai.onBody', { email: account.email }) : t('ai.offBody')}
              </Text>
            </View>
          </View>
          <View style={styles.divider} />
          <Feature
            icon={ScanLine}
            gradient="ids"
            title={t('ai.featureScanTitle')}
            body={t('ai.featureScanBody')}
          />
          <Feature
            icon={MessageCircle}
            gradient="passwords"
            title={t('ai.featureAskTitle')}
            body={t('ai.featureAskBody')}
          />
          <Feature
            icon={BadgePercent}
            gradient="cards"
            title={t('ai.featureAdvisorTitle')}
            body={t('ai.featureAdvisorBody')}
          />
        </GlassCard>
      </FadeIn>

      <FadeIn index={2}>
        <Text variant="overline" tone="muted" style={styles.overline}>
          {t('ai.howTitle')}
        </Text>
        <GlassCard padding={spacing.lg} radius={24} style={styles.card}>
          <Point icon={ImageIcon} text={t('ai.how1')} />
          <Point icon={LockKeyhole} text={t('ai.how2')} />
          <Point icon={Server} text={t('ai.how3')} />
          <Point icon={UserRound} text={t('ai.how4')} />
        </GlassCard>
      </FadeIn>

      <FadeIn index={3} style={styles.actions}>
        {!available ? (
          <Text variant="callout" tone="secondary">
            {t('ai.notAvailable')}
          </Text>
        ) : serverReady === false && !on ? (
          <Text variant="callout" tone="secondary">
            {t('ai.notReady')}
          </Text>
        ) : null}
        {error ? (
          <Text variant="callout" tone="danger">
            {error}
          </Text>
        ) : null}
        {on && signedOut ? (
          <>
            <Text variant="callout" tone="secondary">
              {t('ai.signedOut')}
            </Text>
            <Button label={t('ai.signInAgain')} icon={LogIn} fullWidth loading={busy} onPress={() => void renew()} />
          </>
        ) : null}
        {on ? (
          <>
            <Button
              label={t('ai.ask.title')}
              icon={Sparkles}
              size="lg"
              fullWidth
              onPress={() => router.push('/ask')}
            />
            <Button
              label={t('ai.turnOff')}
              icon={PowerOff}
              variant="ghost"
              fullWidth
              onPress={() => setConfirmOff(true)}
            />
          </>
        ) : available && serverReady !== false ? (
          <>
            <Button
              label={cloud ? t('ai.agreeCloud') : t('ai.agree')}
              icon={cloud ? Sparkles : LogIn}
              size="lg"
              fullWidth
              loading={busy}
              disabled={busy}
              onPress={() => void turnOn()}
            />
            <Text variant="caption" tone="muted" align="center">
              {t('ai.agreeHint')}
            </Text>
          </>
        ) : null}
      </FadeIn>

      <ConfirmDialog
        visible={confirmOff}
        icon={PowerOff}
        gradient="medical"
        title={t('ai.turnOffTitle')}
        body={t('ai.turnOffBody')}
        confirmLabel={t('ai.turnOff')}
        cancelLabel={t('common.cancel')}
        destructive
        onCancel={() => setConfirmOff(false)}
        onConfirm={() => {
          setConfirmOff(false);
          void disableAi().then(() => toast(t('ai.turnedOff')));
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: spacing.lg, marginBottom: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.hairlineStrong },
  feature: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  overline: { marginBottom: spacing.sm, marginLeft: spacing.sm },
  point: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  pointIcon: { marginTop: 2 },
  actions: { gap: spacing.md, marginTop: spacing.sm },
});
