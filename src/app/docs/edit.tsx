import { router, useLocalSearchParams } from 'expo-router';
import { Check, Plus, Trash2, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AiMark } from '@/components/ai/AiMark';
import { AttachmentStrip, type AddKind } from '@/components/docs/AttachmentStrip';
import { DateField } from '@/components/docs/DateField';
import { DocHero } from '@/components/docs/DocHero';
import {
  AuroraBackground,
  Button,
  ChoiceChip,
  ConfirmDialog,
  FadeIn,
  GlassCard,
  IconButton,
  PressableScale,
  Switch,
  Text,
  TextField,
  toast,
} from '@/components/ui';
import { requestReminderPermission } from '@/features/cards/reminderSync';
import { encryptAttachment, removeAttachmentFiles, type AttachmentSource } from '@/features/docs/attachments';
import { useDocDraft } from '@/features/docs/draftStore';
import { saveDoc } from '@/features/docs/library';
import { localDateOrder } from '@/features/docs/locale';
import { emptyDoc, frontImage, selectDocs, type DocAttachment, type DocData } from '@/features/docs/model';
import { pickImages, pickPdf, scanPages, scannerAvailable } from '@/features/docs/pickers';
import { getTemplate, type FieldSpec } from '@/features/docs/templates';
import { CHECKS } from '@/features/docs/validators';
import { findItem, useItems } from '@/features/vault/items';
import { colors, layout, radii, spacing } from '@/theme';

function Section({ title, children, index }: { title: string; children: ReactNode; index: number }) {
  return (
    <FadeIn index={index} style={styles.section}>
      <Text variant="overline" tone="muted" style={styles.sectionTitle}>
        {title}
      </Text>
      <GlassCard variant="strong" style={styles.sectionCard}>
        {children}
      </GlassCard>
    </FadeIn>
  );
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function DocEditor() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { id, template: templateParam } = useLocalSearchParams<{ id?: string; template?: string }>();
  const items = useItems((s) => s.items);
  const existing = useMemo(() => {
    const it = findItem(items, id);
    return it && it.type === 'doc' ? (it as import('@/features/docs/model').DocItem) : undefined;
  }, [items, id]);

  // Pages scanned before choosing the template, and the fields Smart scan read
  // (new documents only). Read without clearing: a screen that suspends while
  // loading runs this again, so the hand-off is cleared once it's on screen.
  const [handoff] = useState(() => useDocDraft.getState().peek());
  const prefill = id ? null : handoff.prefill;
  const pending = handoff.pending;
  useEffect(() => {
    if (handoff.pending || handoff.prefill) useDocDraft.getState().set(null);
  }, [handoff]);
  const [draft, setDraft] = useState<DocData>(
    () => existing?.data ?? prefill ?? emptyDoc(templateParam ?? 'custom'),
  );
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const added = useRef<Set<string>>(new Set());
  const [order] = useState(localDateOrder);
  const tpl = getTemplate(draft.template);
  const templateName = t(`docs.templates.${tpl.id}.name` as 'docs.templates.custom.name');
  const heroWidth = Math.min(Math.min(width, layout.maxContentWidth) - spacing.gutter * 2, 360);

  const owners = useMemo(() => {
    const set = new Set<string>([t('docs.editor.me')]);
    for (const d of selectDocs(items)) if (d.data.owner) set.add(d.data.owner);
    return [...set].slice(0, 6);
  }, [items, t]);

  const setField = (key: string, value: string) =>
    setDraft((d) => ({ ...d, fields: { ...d.fields, [key]: value } }));

  const nextSide = (list: DocAttachment[]): DocAttachment['side'] => {
    const images = list.filter((a) => a.kind === 'image');
    if (!images.some((a) => a.side === 'front')) return 'front';
    if (tpl.twoSided && !images.some((a) => a.side === 'back')) return 'back';
    return 'page';
  };

  const addSources = async (sources: AttachmentSource[]) => {
    setBusy(true);
    try {
      for (const src of sources) {
        let list: DocAttachment[] = [];
        setDraft((d) => ((list = d.attachments), d));
        const att = await encryptAttachment(src, nextSide(list));
        added.current.add(att.id);
        setDraft((d) => ({
          ...d,
          attachments: [
            ...d.attachments,
            { ...att, side: att.kind === 'pdf' ? 'page' : nextSide(d.attachments) },
          ],
        }));
      }
    } catch (e) {
      toast(message(e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!pending?.length) return;
    void Promise.resolve().then(() => addSources(pending));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);

  const add = async (kind: AddKind) => {
    try {
      if (kind === 'scan' && !scannerAvailable() && Platform.OS !== 'web')
        toast(t('docs.editor.scanUnavailable'));
      const side = nextSide(draft.attachments);
      const sources =
        kind === 'scan'
          ? await scanPages(side === 'page' ? undefined : 1)
          : kind === 'photo'
            ? await pickImages(true)
            : await pickPdf().then((p) => (p ? [p] : null));
      if (sources?.length) await addSources(sources);
    } catch (e) {
      toast(message(e));
    }
  };

  const remove = (a: DocAttachment) => {
    setDraft((d) => ({ ...d, attachments: d.attachments.filter((x) => x.id !== a.id) }));
    // New this session: erase now. Saved ones are erased when you save.
    if (added.current.has(a.id)) {
      added.current.delete(a.id);
      void removeAttachmentFiles([a]);
    }
  };

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/docs');
  };

  const discard = () => {
    const fresh = draft.attachments.filter((a) => added.current.has(a.id));
    void removeAttachmentFiles(fresh);
    added.current.clear();
    setConfirmDiscard(false);
    close();
  };

  const onClose = () => (added.current.size > 0 ? setConfirmDiscard(true) : close());

  const save = async () => {
    if (saving || busy) return;
    setSaving(true);
    try {
      if (draft.remindExpiry && draft.fields.expiryDate) await requestReminderPermission();
      const saved = await saveDoc(draft, existing);
      added.current.clear();
      toast(t('docs.editor.saved'));
      if (existing) close();
      else router.replace({ pathname: '/docs/[id]', params: { id: saved.id } });
    } catch (e) {
      toast(message(e));
      setSaving(false);
    }
  };

  const renderField = (f: FieldSpec) => {
    const label = t(`docs.fields.${f.key}` as 'docs.fields.number');
    const value = draft.fields[f.key] ?? '';
    if (f.kind === 'date') {
      return (
        <DateField
          key={f.key}
          label={label}
          value={value}
          order={order}
          onChange={(iso) => setField(f.key, iso)}
        />
      );
    }
    if (f.kind === 'select') {
      return (
        <View key={f.key} style={styles.select}>
          <Text variant="overline" tone="muted">
            {label}
          </Text>
          <View style={styles.chips}>
            {f.options!.map((o) => (
              <ChoiceChip
                key={o}
                label={t(`docs.options.${o}` as 'docs.options.other')}
                selected={value === o}
                onPress={() => setField(f.key, value === o ? '' : o)}
              />
            ))}
          </View>
        </View>
      );
    }
    const check = f.check ? CHECKS[f.check](value) : 'empty';
    return (
      <TextField
        key={f.key}
        label={label}
        value={value}
        onChangeText={(v) => setField(f.key, v)}
        mono={f.kind === 'id'}
        multiline={f.kind === 'multiline'}
        style={f.kind === 'multiline' ? styles.multiline : undefined}
        autoCapitalize={f.upper ? 'characters' : f.kind === 'text' ? 'words' : 'sentences'}
        autoCorrect={false}
        keyboardType={
          f.kind === 'phone'
            ? 'phone-pad'
            : f.kind === 'money'
              ? 'decimal-pad'
              : f.numeric
                ? 'number-pad'
                : 'default'
        }
        maxLength={f.maxLength}
        warning={check === 'invalid' ? t(`docs.check.${f.check}` as 'docs.check.pan') : undefined}
      />
    );
  };

  const hasExpiryField = tpl.fields.some((f) => f.key === 'expiryDate');
  const side = nextSide(draft.attachments);
  const scanLabel =
    side === 'front'
      ? t('docs.editor.scanFront')
      : side === 'back'
        ? t('docs.editor.scanBack')
        : t('docs.editor.scan');

  return (
    <View style={styles.root}>
      <AuroraBackground world="ids" />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
          <IconButton icon={X} accessibilityLabel={t('common.close')} onPress={onClose} />
          <Text variant="headline" style={styles.barTitle} numberOfLines={1}>
            {existing ? t('docs.editor.editTitle') : t('docs.editor.newTitle', { name: templateName })}
          </Text>
          <View style={styles.barSpacer} />
        </View>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 130 }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <FadeIn index={0} style={styles.hero}>
            <DocHero data={draft} width={heroWidth} attachment={frontImage(draft)} />
          </FadeIn>

          {prefill ? (
            <FadeIn index={1}>
              <GlassCard variant="strong" style={styles.aiNote}>
                <AiMark size={30} />
                <Text variant="callout" tone="secondary" style={styles.flex}>
                  {t('ai.scan.checkBanner')}
                </Text>
              </GlassCard>
            </FadeIn>
          ) : null}

          <FadeIn index={1} style={styles.section}>
            <Text variant="overline" tone="muted" style={styles.sectionTitle}>
              {t('docs.editor.pages')}
            </Text>
            <AttachmentStrip
              attachments={draft.attachments}
              busy={busy}
              onAdd={(k) => void add(k)}
              onRemove={remove}
              nextScanLabel={scanLabel}
            />
          </FadeIn>

          <Section title={t('docs.editor.details')} index={2}>
            {tpl.fields.map(renderField)}
          </Section>

          <Section title={t('docs.editor.whose')} index={3}>
            <View style={styles.chips}>
              {owners.map((o) => (
                <ChoiceChip
                  key={o}
                  label={o}
                  selected={draft.owner === o}
                  onPress={() => setDraft((d) => ({ ...d, owner: d.owner === o ? '' : o }))}
                />
              ))}
            </View>
            <TextField
              label={t('docs.editor.whoseOther')}
              placeholder={t('docs.editor.whosePlaceholder')}
              value={draft.owner}
              onChangeText={(owner) => setDraft((d) => ({ ...d, owner }))}
              autoCapitalize="words"
            />
            <TextField
              label={t('docs.editor.title')}
              placeholder={t('docs.editor.titlePlaceholder')}
              value={draft.title}
              onChangeText={(title) => setDraft((d) => ({ ...d, title }))}
            />
          </Section>

          <Section title={t('docs.editor.extra')} index={4}>
            {draft.extra.map((e, i) => (
              <View key={i} style={styles.extraRow}>
                <View style={styles.flex}>
                  <TextField
                    label={t('docs.editor.fieldLabel')}
                    value={e.label}
                    onChangeText={(label) =>
                      setDraft((d) => ({
                        ...d,
                        extra: d.extra.map((x, j) => (j === i ? { ...x, label } : x)),
                      }))
                    }
                  />
                </View>
                <View style={styles.flex}>
                  <TextField
                    label={t('docs.editor.fieldValue')}
                    value={e.value}
                    onChangeText={(value) =>
                      setDraft((d) => ({
                        ...d,
                        extra: d.extra.map((x, j) => (j === i ? { ...x, value } : x)),
                      }))
                    }
                  />
                </View>
                <PressableScale
                  onPress={() => setDraft((d) => ({ ...d, extra: d.extra.filter((_, j) => j !== i) }))}
                  scaleTo={0.85}
                  accessibilityLabel={t('docs.editor.remove')}
                  style={styles.extraRemove}
                >
                  <Trash2 size={16} color={colors.danger} strokeWidth={2.2} />
                </PressableScale>
              </View>
            ))}
            <Button
              label={t('docs.editor.addField')}
              icon={Plus}
              variant="ghost"
              onPress={() => setDraft((d) => ({ ...d, extra: [...d.extra, { label: '', value: '' }] }))}
            />
            <TextField
              label={t('docs.editor.notes')}
              placeholder={t('docs.editor.notesPlaceholder')}
              value={draft.notes}
              onChangeText={(notes) => setDraft((d) => ({ ...d, notes }))}
              multiline
              style={styles.multiline}
            />
          </Section>

          {hasExpiryField && (
            <FadeIn index={5} style={styles.section}>
              <GlassCard variant="strong" style={styles.toggle}>
                <View style={styles.flex}>
                  <Text variant="bodyStrong">{t('docs.editor.remind')}</Text>
                  <Text variant="caption" tone="muted">
                    {draft.fields.expiryDate ? t('docs.editor.remindHint') : t('docs.editor.remindNeedsDate')}
                  </Text>
                </View>
                <Switch
                  value={draft.remindExpiry}
                  onValueChange={(remindExpiry) => setDraft((d) => ({ ...d, remindExpiry }))}
                  accessibilityLabel={t('docs.editor.remind')}
                />
              </GlassCard>
            </FadeIn>
          )}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]} pointerEvents="box-none">
          <Button
            label={t('docs.editor.save')}
            icon={Check}
            onPress={save}
            loading={saving}
            disabled={busy}
            fullWidth
          />
        </View>
      </KeyboardAvoidingView>
      <ConfirmDialog
        visible={confirmDiscard}
        title={t('docs.editor.discardTitle')}
        body={t('docs.editor.discardBody')}
        confirmLabel={t('docs.editor.discard')}
        cancelLabel={t('docs.editor.keepEditing')}
        icon={Trash2}
        destructive
        onConfirm={discard}
        onCancel={() => setConfirmDiscard(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  aiNote: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.xl },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.gutter, gap: spacing.md },
  barTitle: { flex: 1, textAlign: 'center' },
  barSpacer: { width: 44 },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.lg,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  hero: { alignItems: 'center', marginBottom: spacing.xl },
  section: { marginBottom: spacing.xl },
  sectionTitle: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  sectionCard: { gap: spacing.lg },
  select: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  multiline: { height: 96, paddingTop: spacing.md, textAlignVertical: 'top' },
  extraRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  extraRemove: {
    width: 40,
    height: 54,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dangerSoft,
  },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
  },
});
