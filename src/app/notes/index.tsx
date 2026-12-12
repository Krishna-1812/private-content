import { router } from 'expo-router';
import { ListChecks, NotebookPen, PenLine } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useHeroReturn } from '@/components/motion/Hero';
import { NoteCard } from '@/components/notes/NoteCard';
import { Button, ChoiceChip, EmptyState, FadeIn, IconButton, Screen, SearchBar, Text } from '@/components/ui';
import { allTags, notePreview, selectNotes, type NoteItem } from '@/features/notes/model';
import { fold } from '@/features/vault/search';
import { useItems } from '@/features/vault/items';
import { spacing } from '@/theme';
import { NotebookArt } from '@/components/illustrations';

/** Splits notes into two columns, balancing their rough heights. */
function columns(notes: NoteItem[]): [NoteItem[], NoteItem[]] {
  const cols: [NoteItem[], NoteItem[]] = [[], []];
  const h = [0, 0];
  for (const n of notes) {
    const d = n.data;
    const est =
      70 +
      (d.title ? 24 : 0) +
      (d.kind === 'text'
        ? Math.min(9, Math.ceil(d.body.length / 22)) * 20
        : Math.min(6, d.items.length) * 22) +
      (d.tags.length ? 24 : 0);
    const i = h[0]! <= h[1]! ? 0 : 1;
    cols[i]!.push(n);
    h[i]! += est;
  }
  return cols;
}

export default function NotesScreen() {
  const { t } = useTranslation();
  // Opened from its Home tile: going back shrinks this page into the tile.
  useHeroReturn('tile-notes');
  const items = useItems((s) => s.items);
  const status = useItems((s) => s.status);
  const notes = useMemo(() => selectNotes(items), [items]);
  const tags = useMemo(() => allTags(notes), [notes]);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState<string | null>(null);

  const q = fold(query.trim());
  const visible = notes.filter(
    (n) =>
      (!tag || n.data.tags.includes(tag)) &&
      (!q ||
        fold([n.data.title, n.data.body, notePreview(n.data, 9999), ...n.data.tags].join(' ')).includes(q)),
  );
  const [left, right] = columns(visible);
  const open = (n: NoteItem) => router.push({ pathname: '/notes/edit', params: { id: n.id } });

  const headerRight = (
    <View style={styles.headerActions}>
      <IconButton
        icon={ListChecks}
        accessibilityLabel={t('notes.newList')}
        onPress={() => router.push({ pathname: '/notes/edit', params: { kind: 'checklist' } })}
      />
      <IconButton
        icon={PenLine}
        accessibilityLabel={t('notes.newNote')}
        onPress={() => router.push('/notes/edit')}
      />
    </View>
  );

  return (
    <Screen
      world="notes"
      back
      title={t('notes.title')}
      subtitle={notes.length ? t('notes.count', { count: notes.length }) : t('notes.subtitle')}
      headerRight={headerRight}
    >
      {status !== 'ready' ? null : notes.length === 0 ? (
        <FadeIn index={1}>
          <EmptyState
            art={<NotebookArt />}
            icon={NotebookPen}
            gradient="notes"
            title={t('notes.emptyTitle')}
            body={t('notes.emptyBody')}
            ctaLabel={t('notes.newNote')}
            onCta={() => router.push('/notes/edit')}
          />
          <Button
            label={t('notes.newList')}
            icon={ListChecks}
            variant="ghost"
            onPress={() => router.push({ pathname: '/notes/edit', params: { kind: 'checklist' } })}
            style={styles.center}
          />
        </FadeIn>
      ) : (
        <>
          <FadeIn index={1} style={styles.block}>
            <SearchBar placeholder={t('notes.search')} value={query} onChangeText={setQuery} />
          </FadeIn>
          {tags.length > 0 && (
            <FadeIn index={2} style={styles.filterWrap}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filters}
              >
                <ChoiceChip label={t('notes.all')} selected={!tag} onPress={() => setTag(null)} />
                {tags.map(({ tag: tg }) => (
                  <ChoiceChip
                    key={tg}
                    label={`#${tg}`}
                    selected={tag === tg}
                    onPress={() => setTag(tag === tg ? null : tg)}
                  />
                ))}
              </ScrollView>
            </FadeIn>
          )}
          {visible.length === 0 ? (
            <Text variant="callout" tone="muted" align="center">
              {t('search.empty', { query: query || `#${tag}` })}
            </Text>
          ) : (
            <View style={styles.board}>
              {[left, right].map((col, ci) => (
                <View key={ci} style={styles.col}>
                  {col.map((n, i) => (
                    <Animated.View
                      key={n.id}
                      entering={FadeInDown.delay(60 + (i * 2 + ci) * 45)
                        .springify()
                        .damping(18)}
                    >
                      <NoteCard note={n} onPress={() => open(n)} />
                    </Animated.View>
                  ))}
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerActions: { flexDirection: 'row', gap: spacing.sm },
  center: { alignSelf: 'center' },
  block: { marginBottom: spacing.lg },
  filterWrap: { marginHorizontal: -spacing.gutter, marginBottom: spacing.lg },
  filters: { paddingHorizontal: spacing.gutter, gap: spacing.sm },
  board: { flexDirection: 'row', gap: spacing.md },
  col: { flex: 1, gap: spacing.md },
});
