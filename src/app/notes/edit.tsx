import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import {
  AlignLeft,
  Check,
  ChevronLeft,
  ListChecks,
  Pin,
  Plus,
  Share2,
  Square,
  SquareCheck,
  Trash2,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, Layout } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog, IconButton, PressableScale, Text, toast } from '@/components/ui';
import { deleteNote, saveNote, setNotePinned } from '@/features/notes/library';
import {
  NOTE_THEMES,
  NOTE_THEME_NAMES,
  convertNote,
  emptyNote,
  isEmptyNote,
  isNoteItem,
  parseTags,
  type NoteData,
  type NoteItem,
} from '@/features/notes/model';
import { randomId } from '@/features/security/crypto/random';
import { useRecents } from '@/features/vault/recents';
import { findItem, useItems } from '@/features/vault/items';
import { colors, fonts, layout, radii, spacing, typography } from '@/theme';

/** Notes save themselves as you type (and when you leave). */
export default function NoteEditor() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id, kind } = useLocalSearchParams<{ id?: string; kind?: 'text' | 'checklist' }>();
  const items = useItems((s) => s.items);
  const initial = useMemo(() => {
    const it = findItem(items, id);
    return it && isNoteItem(it) ? it : undefined;
    // Only the note we opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [draft, setDraft] = useState<NoteData>(
    () => initial?.data ?? emptyNote(kind === 'checklist' ? 'checklist' : 'text'),
  );
  const [tagsText, setTagsText] = useState(() => (initial?.data.tags ?? []).join(', '));
  const [pinned, setPinned] = useState(!!initial?.favorite);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [focusId, setFocusId] = useState<string | null>(null);
  const saved = useRef<NoteItem | undefined>(initial);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const dirty = useRef(false);
  const inputs = useRef(new Map<string, ComponentRef<typeof TextInput> | null>());
  const [editedAt, setEditedAt] = useState<number | null>(initial?.updatedAt ?? null);

  useEffect(() => {
    if (initial) useRecents.getState().record(initial.id);
  }, [initial]);

  const flush = () => {
    queue.current = queue.current.then(async () => {
      if (!dirty.current) return;
      dirty.current = false;
      const latest = draftRef.current;
      if (isEmptyNote(latest)) return;
      try {
        saved.current = await saveNote(latest, saved.current);
        setEditedAt(saved.current.updatedAt);
      } catch {
        dirty.current = true;
      }
    });
    return queue.current;
  };
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
    if (!dirty.current) return;
    const timer = setTimeout(() => void flush(), 700);
    return () => clearTimeout(timer);
  }, [draft]);

  // Save whatever is left if the screen goes away (e.g. My Wallet locks).
  useEffect(
    () => () => {
      void flush();
    },
    [],
  );

  // Focus a new / previous row once it's on screen (after the tap that created it settles).
  useEffect(() => {
    if (!focusId) return;
    const timer = setTimeout(() => inputs.current.get(focusId)?.focus(), 60);
    return () => clearTimeout(timer);
  }, [focusId, draft.items.length]);

  const update = (patch: Partial<NoteData> | ((d: NoteData) => NoteData)) => {
    dirty.current = true;
    setDraft((d) => (typeof patch === 'function' ? patch(d) : { ...d, ...patch }));
  };

  const done = async () => {
    await flush();
    if (router.canGoBack()) router.back();
    else router.replace('/notes');
  };

  const togglePin = async () => {
    const next = !pinned;
    setPinned(next);
    await flush();
    if (saved.current) saved.current = (await setNotePinned(saved.current, next)) as NoteItem;
  };

  // Save first, so the share screen sees exactly what's on screen.
  const share = async () => {
    dirty.current = true;
    await flush();
    if (saved.current && !isEmptyNote(draftRef.current))
      router.push({ pathname: '/share', params: { id: saved.current.id } });
    else toast(t('share.nothing'));
  };

  const remove = async () => {
    setConfirmDelete(false);
    dirty.current = false;
    await queue.current;
    if (saved.current) {
      await deleteNote(saved.current);
      useRecents.getState().forget(saved.current.id);
      toast(t('notes.deleted'));
    }
    if (router.canGoBack()) router.back();
    else router.replace('/notes');
  };

  const addItem = (after?: string) => {
    const item = { id: randomId(), text: '', done: false };
    update((d) => {
      const at = after ? d.items.findIndex((i) => i.id === after) + 1 : d.items.length;
      const next = [...d.items];
      next.splice(at, 0, item);
      return { ...d, items: next };
    });
    setFocusId(item.id);
  };

  const theme = NOTE_THEMES[draft.theme] ?? NOTE_THEMES.paper;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={theme}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
          <PressableScale
            onPress={() => void done()}
            scaleTo={0.92}
            accessibilityLabel={t('notes.done')}
            style={styles.doneBtn}
          >
            <ChevronLeft size={20} color={colors.text} strokeWidth={2.4} />
            <Text variant="label">{t('notes.done')}</Text>
          </PressableScale>
          <View style={styles.flex} />
          <IconButton
            icon={Pin}
            accessibilityLabel={pinned ? t('notes.unpin') : t('notes.pin')}
            color={pinned ? colors.accentDeep : undefined}
            onPress={() => void togglePin()}
          />
          <IconButton
            icon={draft.kind === 'text' ? ListChecks : AlignLeft}
            accessibilityLabel={draft.kind === 'text' ? t('notes.toChecklist') : t('notes.toText')}
            onPress={() => update((d) => convertNote(d, d.kind === 'text' ? 'checklist' : 'text', randomId))}
          />
          <IconButton icon={Share2} accessibilityLabel={t('common.share')} onPress={() => void share()} />
          <IconButton
            icon={Trash2}
            accessibilityLabel={t('common.delete')}
            onPress={() => setConfirmDelete(true)}
          />
        </View>

        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 200 }]}
          keyboardShouldPersistTaps="handled"
        >
          <TextInput
            value={draft.title}
            onChangeText={(title) => update({ title })}
            placeholder={t('notes.titlePlaceholder')}
            placeholderTextColor={colors.textFaint}
            style={styles.title}
            accessibilityLabel={t('notes.titlePlaceholder')}
            multiline
            blurOnSubmit
          />
          {draft.kind === 'text' ? (
            <TextInput
              value={draft.body}
              onChangeText={(body) => update({ body })}
              placeholder={t('notes.bodyPlaceholder')}
              placeholderTextColor={colors.textFaint}
              style={styles.body}
              multiline
              autoFocus={!initial}
              scrollEnabled={false}
              accessibilityLabel={t('notes.bodyPlaceholder')}
            />
          ) : (
            <View style={styles.list}>
              {draft.items.map((item) => (
                <Animated.View
                  key={item.id}
                  entering={FadeIn.duration(160)}
                  layout={Layout.springify().damping(20)}
                  style={styles.itemRow}
                >
                  <PressableScale
                    onPress={() =>
                      update((d) => ({
                        ...d,
                        items: d.items.map((i) => (i.id === item.id ? { ...i, done: !i.done } : i)),
                      }))
                    }
                    scaleTo={0.85}
                    haptic="select"
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: item.done }}
                    accessibilityLabel={item.text || t('notes.itemPlaceholder')}
                  >
                    {item.done ? (
                      <SquareCheck size={22} color={colors.positive} strokeWidth={2.2} />
                    ) : (
                      <Square size={22} color={colors.textMuted} strokeWidth={2.2} />
                    )}
                  </PressableScale>
                  <TextInput
                    ref={(r) => void inputs.current.set(item.id, r)}
                    value={item.text}
                    onChangeText={(text) =>
                      update((d) => ({
                        ...d,
                        items: d.items.map((i) => (i.id === item.id ? { ...i, text } : i)),
                      }))
                    }
                    onSubmitEditing={() => addItem(item.id)}
                    onKeyPress={(e) => {
                      if (e.nativeEvent.key === 'Backspace' && !item.text) {
                        const idx = draft.items.findIndex((i) => i.id === item.id);
                        update((d) => ({ ...d, items: d.items.filter((i) => i.id !== item.id) }));
                        setFocusId(draft.items[idx - 1]?.id ?? null);
                      }
                    }}
                    placeholder={t('notes.itemPlaceholder')}
                    placeholderTextColor={colors.textFaint}
                    blurOnSubmit={false}
                    autoFocus={item.id === focusId}
                    returnKeyType="next"
                    style={[styles.itemInput, item.done && styles.itemDone]}
                    accessibilityLabel={t('notes.itemPlaceholder')}
                  />
                  <PressableScale
                    onPress={() => update((d) => ({ ...d, items: d.items.filter((i) => i.id !== item.id) }))}
                    scaleTo={0.85}
                    accessibilityLabel={t('notes.removeItem')}
                    style={styles.itemRemove}
                  >
                    <X size={15} color={colors.textFaint} strokeWidth={2.4} />
                  </PressableScale>
                </Animated.View>
              ))}
              <PressableScale
                onPress={() => addItem()}
                scaleTo={0.97}
                accessibilityLabel={t('notes.addItem')}
                style={styles.addItem}
              >
                <Plus size={20} color={colors.accentDeep} strokeWidth={2.4} />
                <Text variant="callout" tone="accent">
                  {t('notes.addItem')}
                </Text>
              </PressableScale>
            </View>
          )}
        </ScrollView>

        <View style={[styles.tray, { paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.swatches}>
            {NOTE_THEME_NAMES.map((n) => (
              <PressableScale
                key={n}
                onPress={() => update({ theme: n })}
                scaleTo={0.85}
                haptic="select"
                accessibilityRole="radio"
                accessibilityState={{ selected: draft.theme === n }}
                accessibilityLabel={n}
                style={[styles.swatchRing, draft.theme === n && styles.swatchOn]}
              >
                <View style={styles.swatch}>
                  <LinearGradient colors={NOTE_THEMES[n]} style={StyleSheet.absoluteFill} />
                  {draft.theme === n && (
                    <View>
                      <Check size={14} color={colors.accentDeep} strokeWidth={3} />
                    </View>
                  )}
                </View>
              </PressableScale>
            ))}
          </View>
          <View style={styles.tagRow}>
            <Text style={styles.hash}>#</Text>
            <TextInput
              value={tagsText}
              onChangeText={(v) => {
                setTagsText(v);
                update({ tags: parseTags(v) });
              }}
              placeholder={t('notes.tagsPlaceholder')}
              placeholderTextColor={colors.textFaint}
              autoCapitalize="none"
              style={styles.tagInput}
              accessibilityLabel={t('notes.tags')}
            />
            {editedAt ? (
              <Text variant="caption" tone="muted">
                {t('notes.edited', {
                  date: new Date(editedAt).toLocaleString(undefined, {
                    day: 'numeric',
                    month: 'short',
                    hour: 'numeric',
                    minute: '2-digit',
                  }),
                })}
              </Text>
            ) : null}
          </View>
        </View>
      </KeyboardAvoidingView>
      <ConfirmDialog
        visible={confirmDelete}
        title={t('notes.deleteTitle')}
        body={t('notes.deleteBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        icon={Trash2}
        gradient="notes"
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
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: 8,
    paddingRight: 14,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  content: {
    paddingHorizontal: spacing.gutter + 4,
    paddingTop: spacing.xl,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  title: { ...typography.title, color: colors.text, paddingVertical: 0, marginBottom: spacing.md },
  body: {
    ...typography.body,
    fontSize: 17,
    lineHeight: 26,
    color: colors.text,
    minHeight: 300,
    textAlignVertical: 'top',
    paddingVertical: 0,
  },
  list: { gap: 2 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  itemInput: { flex: 1, ...typography.body, fontSize: 17, color: colors.text, paddingVertical: 8 },
  itemDone: { color: colors.textMuted, textDecorationLine: 'line-through' },
  itemRemove: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  addItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 10 },
  tray: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.md,
    gap: spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.72)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairlineStrong,
  },
  swatches: { flexDirection: 'row', gap: spacing.sm },
  swatchRing: { padding: 2, borderRadius: 18, borderWidth: 2, borderColor: 'transparent' },
  swatchOn: { borderColor: colors.accent },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
  },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, borderRadius: radii.sm },
  hash: { fontFamily: fonts.bold, fontSize: 16, color: colors.accentDeep },
  tagInput: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, color: colors.text, paddingVertical: 4 },
});
