import { router } from 'expo-router';
import {
  AlertTriangle,
  ChevronRight,
  Clock,
  Copy,
  ShieldAlert,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ProgressRing } from '@/components/photos/ProgressRing';
import { SecretBadge } from '@/components/passwords/SecretBadge';
import {
  Button,
  FadeIn,
  GlassCard,
  PressableScale,
  Screen,
  Switch,
  Text,
  AnimatedNumber,
} from '@/components/ui';
import { checkBreaches } from '@/features/passwords/breachCheck';
import {
  healthScore,
  hostOf,
  passwordInsights,
  secretTitle,
  selectSecrets,
  type SecretItem,
} from '@/features/passwords/model';
import { logActivity } from '@/features/security/activity';
import { useSession } from '@/features/security/session';
import { useItems } from '@/features/vault/items';
import { colors, fonts, radii, spacing } from '@/theme';

function Group({
  icon: Icon,
  tone,
  title,
  body,
  list,
}: {
  icon: LucideIcon;
  tone: string;
  title: string;
  body: string;
  list: SecretItem[];
}) {
  if (!list.length) return null;
  return (
    <GlassCard variant="strong" padding={0} style={styles.group}>
      <View style={styles.groupHead}>
        <View style={[styles.groupIcon, { backgroundColor: `${tone}22` }]}>
          <Icon size={18} color={tone} strokeWidth={2.4} />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">
            {title} · {list.length}
          </Text>
          <Text variant="caption" tone="muted">
            {body}
          </Text>
        </View>
      </View>
      {list.map((s) => (
        <PressableScale
          key={s.id}
          onPress={() => router.push({ pathname: '/passwords/edit', params: { id: s.id } })}
          scaleTo={0.98}
          accessibilityLabel={secretTitle(s.data)}
          style={styles.item}
        >
          <SecretBadge data={s.data} size={34} />
          <View style={styles.flex}>
            <Text variant="label" numberOfLines={1}>
              {secretTitle(s.data)}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {s.data.username || hostOf(s.data.url)}
            </Text>
          </View>
          <ChevronRight size={16} color={colors.textFaint} strokeWidth={2.2} />
        </PressableScale>
      ))}
    </GlassCard>
  );
}

export default function InsightsScreen() {
  const { t } = useTranslation();
  const items = useItems((s) => s.items);
  const secrets = useMemo(() => selectSecrets(items), [items]);
  const ins = useMemo(() => passwordInsights(secrets), [secrets]);
  const score = healthScore(secrets, ins);
  const allowed = useSession((s) => s.prefs.breachCheck);
  const setPrefs = useSession((s) => s.setPrefs);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const reused = [...new Map(ins.reused.flat().map((s) => [s.id, s])).values()];
  const lastChecked = Math.max(0, ...secrets.map((s) => s.data.breach?.checkedAt ?? 0));

  const run = async () => {
    setResult(null);
    setProgress({ done: 0, total: 1 });
    try {
      const r = await checkBreaches(secrets, (done, total) => setProgress({ done, total }));
      void logActivity('breachCheck', String(r.checked));
      setResult(
        [
          t('passwords.insights.breachDone', { count: r.checked }),
          r.breached
            ? t('passwords.insights.breachFound', { count: r.breached })
            : t('passwords.insights.breachClean'),
        ].join('. '),
      );
    } catch {
      setResult(t('passwords.insights.breachFailed'));
    } finally {
      setProgress(null);
    }
  };

  return (
    <Screen
      world="passwords"
      back
      title={t('passwords.insights.title')}
      subtitle={t('passwords.insights.subtitle')}
    >
      <FadeIn index={1} style={styles.hero}>
        {score === null ? (
          <Text variant="callout" tone="muted">
            {t('passwords.insights.none')}
          </Text>
        ) : (
          <>
            <ProgressRing
              size={150}
              stroke={12}
              progress={score / 100}
              colors={
                score >= 80
                  ? ['#5F8270', '#4E7F62']
                  : score >= 50
                    ? ['#C9A66B', '#B8803A']
                    : ['#B5524A', '#B5524A']
              }
            >
              <AnimatedNumber value={score} duration={900} style={styles.score} />
              <Text variant="caption" tone="muted">
                {t('passwords.insights.score')}
              </Text>
            </ProgressRing>
            <View style={styles.stats}>
              {[
                [t('passwords.insights.weak'), ins.weak.length],
                [t('passwords.insights.reused'), reused.length],
                [t('passwords.insights.old'), ins.old.length],
                [t('passwords.insights.breached'), ins.breached.length],
              ].map(([label, n]) => (
                <View key={label as string} style={styles.stat}>
                  <Text style={[styles.statNum, (n as number) > 0 && styles.statBad]}>{n}</Text>
                  <Text variant="caption" tone="muted">
                    {label}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
      </FadeIn>

      <FadeIn index={2} style={styles.groups}>
        <Group
          icon={ShieldAlert}
          tone={colors.danger}
          title={t('passwords.insights.breached')}
          body={t('passwords.insights.breachedBody')}
          list={ins.breached}
        />
        <Group
          icon={AlertTriangle}
          tone={colors.warning}
          title={t('passwords.insights.weak')}
          body={t('passwords.insights.weakBody')}
          list={ins.weak}
        />
        <Group
          icon={Copy}
          tone="#86698A"
          title={t('passwords.insights.reused')}
          body={t('passwords.insights.reusedBody')}
          list={reused}
        />
        <Group
          icon={Clock}
          tone={colors.accentDeep}
          title={t('passwords.insights.old')}
          body={t('passwords.insights.oldBody')}
          list={ins.old}
        />
      </FadeIn>

      <FadeIn index={3}>
        <GlassCard variant="strong" style={styles.breach}>
          <View style={styles.breachHead}>
            <ShieldCheck size={20} color={colors.accentDeep} strokeWidth={2.4} />
            <Text variant="headline">{t('passwords.insights.breachTitle')}</Text>
          </View>
          <Text variant="callout" tone="secondary">
            {t('passwords.insights.breachBody')}
          </Text>
          <View style={styles.toggle}>
            <Text variant="bodyStrong" style={styles.flex}>
              {t('passwords.insights.breachAllow')}
            </Text>
            <Switch
              value={allowed}
              onValueChange={(v) => void setPrefs({ breachCheck: v })}
              accessibilityLabel={t('passwords.insights.breachAllow')}
            />
          </View>
          {allowed && (
            <>
              {progress ? (
                <View style={styles.running}>
                  <ActivityIndicator color={colors.accentDeep} />
                  <Text variant="callout">{t('passwords.insights.breachRunning', progress)}</Text>
                </View>
              ) : (
                <Button
                  label={t('passwords.insights.breachRun')}
                  icon={ShieldCheck}
                  onPress={() => void run()}
                  disabled={!secrets.length}
                  fullWidth
                />
              )}
              {result && (
                <Text variant="callout" tone="secondary">
                  {result}
                </Text>
              )}
              {lastChecked > 0 && !result && (
                <Text variant="caption" tone="muted">
                  {t('passwords.insights.breachLast', { date: new Date(lastChecked).toLocaleString() })}
                </Text>
              )}
            </>
          )}
        </GlassCard>
      </FadeIn>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { alignItems: 'center', gap: spacing.xl, marginBottom: spacing.xxl },
  score: { fontFamily: fonts.extrabold, fontSize: 44, lineHeight: 50, color: colors.text },
  stats: { flexDirection: 'row', gap: spacing.md, alignSelf: 'stretch' },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.glassStrong,
  },
  statNum: { fontFamily: fonts.extrabold, fontSize: 22, color: colors.positive },
  statBad: { color: colors.danger },
  groups: { gap: spacing.lg, marginBottom: spacing.xl },
  group: { overflow: 'hidden' },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  groupIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  breach: { gap: spacing.md },
  breachHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  running: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
