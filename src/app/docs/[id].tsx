import { Redirect, router, useLocalSearchParams } from 'expo-router';
import {
  CalendarClock,
  ChevronLeft,
  Copy,
  Heart,
  Maximize2,
  Pencil,
  Repeat,
  Share2,
  Trash2,
  UserRound,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { haptics } from '@/lib/haptics';
import { useRecordRecent } from '@/features/vault/useRecordRecent';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn as RFadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AttachmentStrip } from '@/components/docs/AttachmentStrip';
import { DocHero } from '@/components/docs/DocHero';
import { useAttachmentShare } from '@/components/share/useAttachmentShare';
import { useDocExpiryLabel } from '@/components/docs/useDocExpiry';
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
import { openPdf } from '@/features/docs/attachments';
import { formatIsoDate } from '@/features/docs/dates';
import { deleteDoc, setDocFavorite } from '@/features/docs/library';
import { docNumber, isDocItem, maskField, type DocAttachment } from '@/features/docs/model';
import { getTemplate, primaryField } from '@/features/docs/templates';
import { releaseTempFile } from '@/features/media/tempFiles';
import { findItem, useItems } from '@/features/vault/items';
import { copySecret } from '@/lib/secureClipboard';
import { colors, fonts, layout, radii, spacing } from '@/theme';

export default function DocDetail() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const item = findItem(items, id);
  const doc = item && isDocItem(item) ? item : undefined;
  useRecordRecent(id, !!doc);
  const expiryLabel = useDocExpiryLabel();
  const [side, setSide] = useState<'front' | 'back'>('front');
  const [revealed, setRevealed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const pdfCopies = useRef<string[]>([]);
  const sharing = useAttachmentShare();

  // Decrypted PDF copies opened from here go when you leave (and on lock).
  useEffect(() => () => pdfCopies.current.forEach(releaseTempFile), []);

  const images = useMemo(() => doc?.data.attachments.filter((a) => a.kind === 'image') ?? [], [doc]);
  if (!doc) return status === 'ready' ? <Redirect href="/docs" /> : null;

  const data = doc.data;
  const tpl = getTemplate(data.template);
  const templateName = t(`docs.templates.${tpl.id}.name` as 'docs.templates.custom.name');
  const front = images.find((a) => a.side === 'front') ?? images[0] ?? null;
  const back = images.find((a) => a.side === 'back') ?? null;
  const shown = side === 'back' && back ? back : front;
  const heroWidth = Math.min(Math.min(width, layout.maxContentWidth) - spacing.gutter * 2, 380);
  const expiry = expiryLabel(data);
  const primary = primaryField(tpl);
  const number = docNumber(data, { masked: false });

  const copy = async (value: string) => {
    await copySecret(value.replace(/\s/g, ''));
    toast(t('docs.detail.copied'));
  };

  const open = async (a: DocAttachment) => {
    if (a.kind === 'pdf') {
      try {
        pdfCopies.current.push(await openPdf(a));
      } catch (e) {
        toast(e instanceof Error ? e.message : String(e));
      }
    } else {
      router.push({ pathname: '/docs/page', params: { doc: doc.id, att: a.id } });
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteDoc(doc);
      setConfirmDelete(false);
      toast(t('docs.detail.deleted'));
      router.back();
    } catch (e) {
      setDeleting(false);
      toast(e instanceof Error ? e.message : String(e));
    }
  };

  const display = (key: string, value: string, kind: string) => {
    if (kind === 'date') return formatIsoDate(value);
    if (kind === 'select') return t(`docs.options.${value}` as 'docs.options.other');
    return value;
  };

  const rows = tpl.fields.filter((f) => data.fields[f.key]);

  return (
    <View style={styles.root}>
      <AuroraBackground world="ids" />
      <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
        <IconButton
          icon={ChevronLeft}
          accessibilityLabel={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/docs'))}
        />
        <View style={styles.flex} />
        <IconButton
          icon={Heart}
          accessibilityLabel={t('docs.detail.favorite')}
          color={doc.favorite ? '#B5524A' : undefined}
          onPress={() => void setDocFavorite(doc, !doc.favorite)}
        />
        <IconButton
          icon={Share2}
          accessibilityLabel={t('common.share')}
          onPress={() => router.push({ pathname: '/share', params: { id: doc.id } })}
        />
        <IconButton
          icon={Pencil}
          accessibilityLabel={t('common.edit')}
          onPress={() => router.push({ pathname: '/docs/edit', params: { id: doc.id } })}
        />
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.huge }]}
        showsVerticalScrollIndicator={false}
      >
        <FadeIn index={0}>
          <Text variant="display" numberOfLines={2}>
            {data.title || templateName}
          </Text>
          <View style={styles.metaRow}>
            {data.title ? (
              <Text variant="callout" tone="secondary">
                {templateName}
              </Text>
            ) : null}
            {data.owner ? (
              <View style={styles.owner}>
                <UserRound size={13} color={colors.accentDeep} strokeWidth={2.4} />
                <Text variant="caption" tone="accent">
                  {data.owner}
                </Text>
              </View>
            ) : null}
          </View>
        </FadeIn>

        <FadeIn index={1} style={styles.hero}>
          <Pressable
            onPress={() => {
              if (!shown) return;
              haptics.tap();
              void open(shown);
            }}
            onLongPress={() => {
              haptics.reveal();
              setRevealed(true);
            }}
            onPressOut={() => setRevealed(false)}
            delayLongPress={260}
            accessibilityLabel={shown ? t('docs.editor.front') : t('docs.detail.holdToReveal')}
          >
            <Animated.View key={shown?.id ?? 'art'} entering={RFadeIn.duration(220)}>
              <DocHero data={data} width={heroWidth} attachment={shown} revealed={revealed} glare />
            </Animated.View>
          </Pressable>
          {back && (
            <PressableScale
              onPress={() => setSide((s) => (s === 'front' ? 'back' : 'front'))}
              scaleTo={0.94}
              accessibilityLabel={t('docs.show.flip')}
              style={styles.flip}
            >
              <Repeat size={14} color={colors.accentDeep} strokeWidth={2.4} />
              <Text variant="label" tone="accent">
                {side === 'front' ? t('docs.editor.back') : t('docs.editor.front')}
              </Text>
            </PressableScale>
          )}
        </FadeIn>

        <FadeIn index={2} style={styles.actions}>
          <Button
            label={t('docs.detail.show')}
            icon={Maximize2}
            onPress={() => router.push({ pathname: '/docs/show', params: { id: doc.id } })}
            style={styles.flex}
          />
          {number ? (
            <Button
              label={t('docs.detail.copy')}
              icon={Copy}
              variant="secondary"
              onPress={() => void copy(number)}
              style={styles.flex}
            />
          ) : null}
        </FadeIn>

        {expiry && (
          <FadeIn index={3}>
            <View
              style={[
                styles.expiry,
                expiry.state === 'expired'
                  ? styles.expired
                  : expiry.state === 'soon'
                    ? styles.soon
                    : styles.ok,
              ]}
            >
              <CalendarClock
                size={16}
                color={
                  expiry.state === 'expired'
                    ? colors.danger
                    : expiry.state === 'soon'
                      ? '#94672C'
                      : colors.positive
                }
                strokeWidth={2.4}
              />
              <Text
                variant="label"
                style={{
                  color:
                    expiry.state === 'expired'
                      ? colors.danger
                      : expiry.state === 'soon'
                        ? '#94672C'
                        : colors.positive,
                }}
              >
                {expiry.label}
              </Text>
            </View>
          </FadeIn>
        )}

        {rows.length + data.extra.length > 0 && (
          <FadeIn index={4} style={styles.section}>
            <GlassCard variant="strong" padding={0}>
              {rows.map((f, i) => {
                const value = display(f.key, data.fields[f.key]!, f.kind);
                const masked = maskField(f, value);
                return (
                  <DetailRow
                    key={f.key}
                    label={t(`docs.fields.${f.key}` as 'docs.fields.number')}
                    value={value}
                    masked={masked}
                    mono={f.kind === 'id'}
                    holdHint={masked ? t('docs.detail.holdToReveal') : undefined}
                    onCopy={
                      f.kind === 'id' || f.kind === 'phone' || f.key === primary?.key
                        ? () => void copy(data.fields[f.key]!)
                        : undefined
                    }
                    copyLabel={t('docs.detail.copy')}
                    last={i === rows.length - 1 && data.extra.length === 0}
                  />
                );
              })}
              {data.extra.map((e, i) => (
                <DetailRow key={`x${i}`} label={e.label} value={e.value} last={i === data.extra.length - 1} />
              ))}
            </GlassCard>
          </FadeIn>
        )}

        <FadeIn index={5} style={styles.section}>
          <Text variant="overline" tone="muted" style={styles.sectionTitle}>
            {t('docs.editor.pages')}
          </Text>
          {data.attachments.length ? (
            <AttachmentStrip
              attachments={data.attachments}
              onOpen={(a) => void open(a)}
              onShare={(a, label) => sharing.share(a, data.title || templateName, label)}
            />
          ) : (
            <Button
              label={t('docs.detail.addScan')}
              variant="secondary"
              onPress={() => router.push({ pathname: '/docs/edit', params: { id: doc.id } })}
            />
          )}
        </FadeIn>

        {data.notes ? (
          <FadeIn index={6} style={styles.section}>
            <Text variant="overline" tone="muted" style={styles.sectionTitle}>
              {t('docs.editor.notes')}
            </Text>
            <GlassCard variant="strong">
              <Text variant="body">{data.notes}</Text>
            </GlassCard>
          </FadeIn>
        ) : null}

        <FadeIn index={7}>
          <Button
            label={t('docs.detail.delete')}
            icon={Trash2}
            variant="ghost"
            onPress={() => setConfirmDelete(true)}
            style={styles.delete}
          />
        </FadeIn>
      </ScrollView>
      {sharing.element}
      <ConfirmDialog
        visible={confirmDelete}
        title={t('docs.detail.deleteTitle')}
        body={t('docs.detail.deleteBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        icon={Trash2}
        destructive
        loading={deleting}
        onConfirm={remove}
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
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs,
    flexWrap: 'wrap',
  },
  owner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.accentSoft,
  },
  hero: { alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.lg },
  flip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.glassStrong,
  },
  actions: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.lg },
  expiry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
    marginBottom: spacing.lg,
  },
  expired: { backgroundColor: colors.dangerSoft },
  soon: { backgroundColor: 'rgba(184,128,58,0.16)' },
  ok: { backgroundColor: 'rgba(78,127,98,0.12)' },
  section: { marginBottom: spacing.xl },
  sectionTitle: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  delete: { alignSelf: 'center' },
  mono: { fontFamily: fonts.monoMedium },
});
