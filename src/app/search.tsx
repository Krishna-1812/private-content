import { router } from 'expo-router';
import { ChevronRight, Search, ShieldCheck, Star } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LivingItem } from '@/components/motion/Living';
import { AiMark } from '@/components/ai/AiMark';
import { EntryIcon } from '@/components/search/EntryIcon';
import { useSessionAi } from '@/features/ai/account';
import { AuroraBackground, ChoiceChip, PressableScale, Text } from '@/components/ui';
import { allTags, selectNotes } from '@/features/notes/model';
import type { CategoryId } from '@/features/vault/categories';
import { CATEGORY_IDS } from '@/features/vault/categories';
import { useItems } from '@/features/vault/items';
import { useRecents } from '@/features/vault/recents';
import { searchEntries, type SearchEntry } from '@/features/vault/search';
import { useSearchIndex } from '@/features/vault/useSearchIndex';
import { colors, fonts, layout, radii, shadows, spacing } from '@/theme';
import { glassFace } from '@/components/glass/ClearGlass';

function Row({ e, onPress }: { e: SearchEntry; onPress: () => void }) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      accessibilityLabel={`${e.title}, ${e.subtitle}`}
      style={styles.row}
    >
      <EntryIcon entry={e} size={40} />
      <View style={styles.flex}>
        <View style={styles.titleRow}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.shrink}>
            {e.title}
          </Text>
          {e.favorite && <Star size={12} color="#B8803A" fill="#B8803A" strokeWidth={2} />}
        </View>
        {e.subtitle ? (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {e.subtitle}
          </Text>
        ) : null}
      </View>
      <ChevronRight size={16} color={colors.textFaint} strokeWidth={2.2} />
    </PressableScale>
  );
}

/** Search across the whole vault, on the phone. */
export default function SearchScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const entries = useSearchIndex();
  const items = useItems((s) => s.items);
  const recentIds = useRecents((s) => s.ids);
  const [query, setQuery] = useState('');
  const aiOn = !!useSessionAi();
  const results = useMemo(() => searchEntries(entries, query), [entries, query]);
  const byId = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const recents = recentIds
    .map((id) => byId.get(id))
    .filter((e): e is SearchEntry => !!e)
    .slice(0, 8);
  const favorites = entries.filter((e) => e.favorite).slice(0, 8);
  const tags = useMemo(() => allTags(selectNotes(items)).slice(0, 12), [items]);

  const grouped = useMemo(() => {
    const m = new Map<CategoryId, SearchEntry[]>();
    for (const e of results) m.set(e.section, [...(m.get(e.section) ?? []), e]);
    return CATEGORY_IDS.filter((c) => m.has(c)).map((c) => ({ section: c, list: m.get(c)! }));
  }, [results]);

  const open = (e: SearchEntry) => {
    useRecents.getState().record(e.id);
    router.push(e.href as never);
  };

  return (
    <View style={styles.root}>
      <AuroraBackground world="home" />
      <View style={[styles.bar, { paddingTop: insets.top + spacing.md }]}>
        <View style={styles.inputWrap}>
          <Search size={18} color={colors.textMuted} strokeWidth={2.2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('search.placeholder')}
            placeholderTextColor={colors.textFaint}
            autoFocus
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
            style={[styles.input, styles.noOutline]}
            accessibilityLabel={t('search.placeholder')}
          />
        </View>
        <PressableScale onPress={() => router.back()} scaleTo={0.92} accessibilityLabel={t('search.cancel')}>
          <Text variant="label" tone="accent">
            {t('search.cancel')}
          </Text>
        </PressableScale>
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.huge }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {aiOn && query.trim().length > 2 ? (
          <Animated.View entering={FadeIn} style={styles.group}>
            <PressableScale
              onPress={() => router.replace({ pathname: '/ask', params: { q: query.trim() } })}
              scaleTo={0.98}
              accessibilityRole="button"
              accessibilityLabel={`${t('home.actionAsk')}: ${query.trim()}`}
              style={styles.row}
            >
              <AiMark size={40} />
              <View style={styles.flex}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {t('home.actionAsk')}
                </Text>
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  “{query.trim()}”
                </Text>
              </View>
              <ChevronRight size={16} color={colors.textFaint} strokeWidth={2.2} />
            </PressableScale>
          </Animated.View>
        ) : null}
        {query.trim() ? (
          grouped.length === 0 ? (
            <Animated.View entering={FadeIn}>
              <Text variant="callout" tone="muted" align="center" style={styles.empty}>
                {t('search.empty', { query })}
              </Text>
            </Animated.View>
          ) : (
            grouped.map(({ section, list }, gi) => (
              <Animated.View
                key={section}
                entering={FadeInDown.delay(gi * 40)
                  .springify()
                  .damping(20)}
                style={styles.group}
              >
                <Text variant="overline" tone="muted" style={styles.groupTitle}>
                  {t(`search.sections.${section}`)} · {list.length}
                </Text>
                <View style={styles.list}>
                  {list.map((e, i) => (
                    <LivingItem key={e.id} index={i}>
                      <Row e={e} onPress={() => open(e)} />
                    </LivingItem>
                  ))}
                </View>
              </Animated.View>
            ))
          )
        ) : (
          <>
            <Text variant="callout" tone="secondary" style={styles.hint}>
              {t('search.hint')}
            </Text>
            {tags.length > 0 && (
              <View style={styles.group}>
                <Text variant="overline" tone="muted" style={styles.groupTitle}>
                  {t('search.tags')}
                </Text>
                <View style={styles.chips}>
                  {tags.map(({ tag }) => (
                    <ChoiceChip key={tag} label={`#${tag}`} onPress={() => setQuery(`#${tag}`)} />
                  ))}
                </View>
              </View>
            )}
            {recents.length > 0 && (
              <View style={styles.group}>
                <Text variant="overline" tone="muted" style={styles.groupTitle}>
                  {t('search.recent')}
                </Text>
                <View style={styles.list}>
                  {recents.map((e) => (
                    <Row key={e.id} e={e} onPress={() => open(e)} />
                  ))}
                </View>
              </View>
            )}
            {favorites.length > 0 && (
              <View style={styles.group}>
                <Text variant="overline" tone="muted" style={styles.groupTitle}>
                  {t('search.favorites')}
                </Text>
                <View style={styles.list}>
                  {favorites.map((e) => (
                    <Row key={e.id} e={e} onPress={() => open(e)} />
                  ))}
                </View>
              </View>
            )}
            <View style={styles.note}>
              <ShieldCheck size={14} color={colors.positive} strokeWidth={2.4} />
              <Text variant="caption" tone="muted" style={styles.flex}>
                {t('search.privacy')}
              </Text>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1, gap: 2 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.gutter,
    paddingBottom: spacing.sm,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    ...glassFace('strong', shadows.sm),
  },
  input: { flex: 1, height: '100%', fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  // The browser preview draws a focus ring; the field has its own frame.
  noOutline: { outlineWidth: 0, outlineStyle: 'none' } as object,
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.lg,
    maxWidth: layout.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  hint: { marginBottom: spacing.xl },
  empty: { marginTop: spacing.xxxl },
  group: { marginBottom: spacing.xl },
  groupTitle: { marginBottom: spacing.sm, marginLeft: spacing.xs },
  list: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    ...glassFace('strong'),
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shrink: { flexShrink: 1 },
  note: { flexDirection: 'row', gap: spacing.xs, alignItems: 'flex-start', marginTop: spacing.md },
});
