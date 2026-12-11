import { Redirect, router, useLocalSearchParams } from 'expo-router';
import {
  AlertTriangle,
  ChevronLeft,
  ExternalLink,
  Heart,
  Pencil,
  QrCode as QrIcon,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { haptics } from '@/lib/haptics';
import { useRecordRecent } from '@/features/vault/useRecordRecent';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn as RFadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StrengthMeter } from '@/components/passwords/StrengthMeter';
import { SecretBadge } from '@/components/passwords/SecretBadge';
import { QrCode } from '@/components/security/QrCode';
import {
  AuroraBackground,
  Button,
  ConfirmDialog,
  DetailRow,
  FadeIn,
  GlassCard,
  IconButton,
  PressableScale,
  Text,
  toast,
} from '@/components/ui';
import { formatIsoDate } from '@/features/docs/dates';
import { deleteSecret, setSecretFavorite, toggleCode } from '@/features/passwords/library';
import {
  hostOf,
  isSecretItem,
  passwordInsights,
  secretTitle,
  selectSecrets,
  wifiQrPayload,
} from '@/features/passwords/model';
import { findItem, useItems } from '@/features/vault/items';
import { copySecret } from '@/lib/secureClipboard';
import { colors, fonts, layout, radii, spacing } from '@/theme';

const dots = (n: number) => '•'.repeat(Math.min(Math.max(n, 8), 16));

function Banner({
  tone,
  icon: Icon,
  text,
}: {
  tone: 'warn' | 'ok' | 'bad';
  icon: typeof ShieldAlert;
  text: string;
}) {
  const c = tone === 'ok' ? colors.positive : tone === 'bad' ? colors.danger : '#94672C';
  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor:
            tone === 'ok'
              ? 'rgba(78,127,98,0.1)'
              : tone === 'bad'
                ? colors.dangerSoft
                : 'rgba(184,128,58,0.14)',
        },
      ]}
    >
      <Icon size={16} color={c} strokeWidth={2.4} />
      <Text variant="caption" style={[styles.flex, { color: c, fontFamily: fonts.semibold }]}>
        {text}
      </Text>
    </View>
  );
}

export default function SecretDetail() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const it = findItem(items, id);
  const s = it && isSecretItem(it) ? it : undefined;
  useRecordRecent(id, !!s);
  const [showQr, setShowQr] = useState(false);
  const [revealSeed, setRevealSeed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!s) return status === 'ready' ? <Redirect href="/passwords" /> : null;
  const d = s.data;
  const title = secretTitle(d) || t(`passwords.kinds.${d.kind}`);
  const ins = passwordInsights(selectSecrets(items));
  const reused = ins.reused.find((g) => g.some((x) => x.id === s.id));
  const weak = ins.weak.some((x) => x.id === s.id);

  const copy = async (v: string) => {
    await copySecret(v);
    toast(t('passwords.detail.copied'));
  };

  const remove = async () => {
    await deleteSecret(s);
    setConfirmDelete(false);
    toast(t('passwords.detail.deleted'));
    router.back();
  };

  const pwRow = (label: string, last = false) => (
    <DetailRow
      label={label}
      value={d.password}
      masked={dots(d.password.length)}
      mono
      holdHint={t('docs.detail.holdToReveal')}
      onCopy={() => void copy(d.password)}
      copyLabel={t('passwords.detail.copyPassword')}
      accessory={<StrengthMeter password={d.password} />}
      last={last}
    />
  );

  return (
    <View style={styles.root}>
      <AuroraBackground world="passwords" />
      <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
        <IconButton
          icon={ChevronLeft}
          accessibilityLabel={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/passwords'))}
        />
        <View style={styles.flex} />
        <IconButton
          icon={Heart}
          accessibilityLabel={t('docs.detail.favorite')}
          color={s.favorite ? '#B5524A' : undefined}
          onPress={() => void setSecretFavorite(s, !s.favorite)}
        />
        <IconButton
          icon={Pencil}
          accessibilityLabel={t('common.edit')}
          onPress={() => router.push({ pathname: '/passwords/edit', params: { id: s.id } })}
        />
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.huge }]}>
        <FadeIn index={0} style={styles.head}>
          <SecretBadge data={d} size={72} />
          <Text variant="title" align="center">
            {title}
          </Text>
          <Text variant="callout" tone="muted" align="center">
            {d.kind === 'login'
              ? hostOf(d.url) || t('passwords.kinds.login')
              : t(`passwords.kinds.${d.kind}`)}
          </Text>
        </FadeIn>

        {d.kind === 'login' && (
          <FadeIn index={1} style={styles.banners}>
            {d.breach && d.breach.count > 0 && (
              <Banner
                tone="bad"
                icon={ShieldAlert}
                text={t('passwords.detail.breached', { count: d.breach.count })}
              />
            )}
            {reused && (
              <Banner
                tone="warn"
                icon={AlertTriangle}
                text={t('passwords.detail.reused', { count: reused.length - 1 })}
              />
            )}
            {weak && !d.breach?.count && (
              <Banner tone="warn" icon={AlertTriangle} text={t('passwords.strength.1')} />
            )}
            {d.breach && d.breach.count === 0 && (
              <Banner tone="ok" icon={ShieldCheck} text={t('passwords.detail.notBreached')} />
            )}
          </FadeIn>
        )}

        <FadeIn index={2} style={styles.section}>
          <GlassCard variant="strong" padding={0}>
            {d.kind === 'login' && (
              <>
                {d.username ? (
                  <DetailRow
                    label={t('passwords.fields.username')}
                    value={d.username}
                    onCopy={() => void copy(d.username)}
                    copyLabel={t('passwords.detail.copyUsername')}
                  />
                ) : null}
                {d.password ? pwRow(t('passwords.fields.password'), !d.url) : null}
                {d.url ? (
                  <DetailRow
                    label={t('passwords.fields.url')}
                    value={d.url}
                    right={
                      <PressableScale
                        onPress={() => void Linking.openURL(d.url)}
                        scaleTo={0.85}
                        accessibilityLabel={t('passwords.detail.open')}
                        style={styles.iconBtn}
                      >
                        <ExternalLink size={17} color={colors.accentDeep} strokeWidth={2.2} />
                      </PressableScale>
                    }
                    last
                  />
                ) : null}
              </>
            )}
            {d.kind === 'wifi' && (
              <>
                <DetailRow
                  label={t('passwords.fields.network')}
                  value={d.title}
                  onCopy={() => void copy(d.title)}
                  copyLabel={t('docs.detail.copy')}
                />
                {d.security !== 'nopass' && d.password ? pwRow(t('passwords.fields.password')) : null}
                <DetailRow
                  label={t('passwords.fields.security')}
                  value={t(`passwords.security.${d.security}`)}
                  last
                />
              </>
            )}
            {d.kind === 'licence' && (
              <>
                <DetailRow
                  label={t('passwords.fields.licenseKey')}
                  value={d.licenseKey}
                  mono
                  onCopy={() => void copy(d.licenseKey)}
                  copyLabel={t('docs.detail.copy')}
                  last={!d.email && !d.expiryDate}
                />
                {d.email ? (
                  <DetailRow label={t('passwords.fields.email')} value={d.email} last={!d.expiryDate} />
                ) : null}
                {d.expiryDate ? (
                  <DetailRow
                    label={t('passwords.fields.expiryDate')}
                    value={formatIsoDate(d.expiryDate)}
                    last
                  />
                ) : null}
              </>
            )}
            {d.kind === 'codes' && (
              <View style={styles.codes}>
                <Text variant="label" tone="secondary">
                  {t('passwords.codes.left', {
                    left: d.codes.filter((c) => !c.used).length,
                    total: d.codes.length,
                  })}
                </Text>
                <View style={styles.codeGrid}>
                  {d.codes.map((c, i) => (
                    <PressableScale
                      key={`${c.code}-${i}`}
                      onPress={() => void copy(c.code)}
                      onLongPress={() => void toggleCode(s, i)}
                      scaleTo={0.94}
                      accessibilityLabel={`${c.code}${c.used ? `, ${t('passwords.codes.used')}` : ''}`}
                      accessibilityHint={
                        c.used ? t('passwords.codes.markUnused') : t('passwords.codes.markUsed')
                      }
                      style={[styles.code, c.used && styles.codeUsed]}
                    >
                      <Text style={[styles.codeText, c.used && styles.codeTextUsed]}>{c.code}</Text>
                    </PressableScale>
                  ))}
                </View>
                <Text variant="caption" tone="muted">
                  {t('passwords.codes.hint')}
                </Text>
              </View>
            )}
            {d.kind === 'seed' && (
              <View style={styles.codes}>
                <Banner tone="warn" icon={ShieldAlert} text={t('passwords.seed.warning')} />
                <Pressable
                  onPressIn={() => {
                    haptics.reveal();
                    setRevealSeed(true);
                  }}
                  onPressOut={() => setRevealSeed(false)}
                  accessibilityLabel={t('passwords.seed.reveal')}
                >
                  <View style={styles.seedGrid}>
                    {d.words.map((w, i) => (
                      <View key={i} style={styles.seedWord}>
                        <Text style={styles.seedNum}>{String(i + 1).padStart(2, '0')}</Text>
                        <Text style={styles.seedText}>{revealSeed ? w : '••••••'}</Text>
                      </View>
                    ))}
                  </View>
                </Pressable>
                <Text variant="caption" tone="muted" align="center">
                  {t('passwords.seed.reveal')}
                </Text>
              </View>
            )}
          </GlassCard>
        </FadeIn>

        {d.kind === 'wifi' && (
          <FadeIn index={3} style={styles.section}>
            {showQr ? (
              <Animated.View entering={ZoomIn.springify().damping(16)}>
                <GlassCard variant="strong" style={styles.qrCard}>
                  <View style={styles.qr}>
                    <QrCode value={wifiQrPayload(d)} size={220} />
                  </View>
                  <Text variant="headline">{d.title}</Text>
                  <Text variant="caption" tone="muted" align="center">
                    {t('passwords.detail.shareHint')}
                  </Text>
                </GlassCard>
              </Animated.View>
            ) : (
              <Button
                label={t('passwords.detail.share')}
                icon={QrIcon}
                onPress={() => setShowQr(true)}
                fullWidth
              />
            )}
          </FadeIn>
        )}

        {d.kind === 'login' && d.passwordChangedAt ? (
          <FadeIn index={3}>
            <Text variant="caption" tone="muted" align="center">
              {t('passwords.detail.changed', {
                date: new Date(d.passwordChangedAt).toLocaleDateString(undefined, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                }),
              })}
            </Text>
          </FadeIn>
        ) : null}

        {d.history.length > 0 && (
          <FadeIn index={4} style={styles.section}>
            <Text variant="overline" tone="muted" style={styles.sectionTitle}>
              {t('passwords.detail.history')}
            </Text>
            <GlassCard variant="strong" padding={0}>
              {d.history.map((h, i) => (
                <DetailRow
                  key={i}
                  label={new Date(h.changedAt).toLocaleDateString()}
                  value={h.password}
                  masked={dots(h.password.length)}
                  mono
                  holdHint={t('docs.detail.holdToReveal')}
                  onCopy={() => void copy(h.password)}
                  copyLabel={t('docs.detail.copy')}
                  last={i === d.history.length - 1}
                />
              ))}
            </GlassCard>
          </FadeIn>
        )}

        {d.notes ? (
          <FadeIn index={5} style={styles.section}>
            <Text variant="overline" tone="muted" style={styles.sectionTitle}>
              {t('passwords.fields.notes')}
            </Text>
            <GlassCard variant="strong">
              <Text variant="body">{d.notes}</Text>
            </GlassCard>
          </FadeIn>
        ) : null}

        <Animated.View entering={RFadeIn.delay(300)}>
          <Button
            label={t('common.delete')}
            icon={Trash2}
            variant="ghost"
            onPress={() => setConfirmDelete(true)}
            style={styles.delete}
          />
        </Animated.View>
      </ScrollView>
      <ConfirmDialog
        visible={confirmDelete}
        title={t('passwords.detail.deleteTitle')}
        body={t('passwords.detail.deleteBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        icon={Trash2}
        destructive
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.gutter },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.lg,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  head: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xl },
  banners: { gap: spacing.sm, marginBottom: spacing.lg },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
  },
  section: { marginBottom: spacing.xl },
  sectionTitle: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  codes: { padding: spacing.lg, gap: spacing.md },
  codeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  code: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
  },
  codeUsed: { backgroundColor: colors.hairline },
  codeText: { fontFamily: fonts.monoMedium, fontSize: 15, color: colors.text },
  codeTextUsed: { color: colors.textFaint, textDecorationLine: 'line-through' },
  seedGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  seedWord: {
    width: '31.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  seedNum: { fontFamily: fonts.monoMedium, fontSize: 11, color: colors.textFaint },
  seedText: { fontFamily: fonts.monoMedium, fontSize: 14, color: colors.text },
  qrCard: { alignItems: 'center', gap: spacing.md },
  qr: { padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surface },
  delete: { alignSelf: 'center' },
});
