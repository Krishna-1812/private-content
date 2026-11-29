import { LinearGradient } from 'expo-linear-gradient';
import { CheckSquare, Pin, Square } from 'lucide-react-native';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { PressableScale, Text } from '@/components/ui';
import { NOTE_THEMES, checklistProgress, type NoteItem } from '@/features/notes/model';
import { colors, fonts, radii, shadows, spacing } from '@/theme';

/** A note on the board: its colour, title, the first lines or list items, tags. */
export const NoteCard = memo(function NoteCard({ note, onPress }: { note: NoteItem; onPress: () => void }) {
  const { t } = useTranslation();
  const d = note.data;
  const progress = checklistProgress(d);
  const title = d.title || (d.kind === 'text' ? '' : t('notes.untitled'));
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.97}
      accessibilityLabel={title || d.body.slice(0, 40) || t('notes.untitled')}
      style={styles.card}
    >
      <LinearGradient
        colors={NOTE_THEMES[d.theme] ?? NOTE_THEMES.paper}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {note.favorite && (
        <View style={styles.pin}>
          <Pin size={13} color={colors.textSecondary} fill={colors.textSecondary} strokeWidth={2} />
        </View>
      )}
      {title ? (
        <Text variant="bodyStrong" numberOfLines={2} style={styles.title}>
          {title}
        </Text>
      ) : null}
      {d.kind === 'text' ? (
        d.body ? (
          <Text variant="callout" tone="secondary" numberOfLines={9} style={styles.body}>
            {d.body}
          </Text>
        ) : null
      ) : (
        <View style={styles.items}>
          {d.items.slice(0, 6).map((i) => (
            <View key={i.id} style={styles.itemRow}>
              {i.done ? (
                <CheckSquare size={15} color={colors.positive} strokeWidth={2.2} />
              ) : (
                <Square size={15} color={colors.textMuted} strokeWidth={2.2} />
              )}
              <Text variant="callout" numberOfLines={1} style={[styles.flex, i.done && styles.done]}>
                {i.text}
              </Text>
            </View>
          ))}
          {progress.total > 0 && (
            <Text variant="caption" tone="muted">
              {t('notes.progress', progress)}
            </Text>
          )}
        </View>
      )}
      {d.tags.length > 0 && (
        <View style={styles.tags}>
          {d.tags.slice(0, 3).map((tag) => (
            <View key={tag} style={styles.tag}>
              <Text style={styles.tagText}>#{tag}</Text>
            </View>
          ))}
        </View>
      )}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    boxShadow: shadows.sm,
  },
  pin: { position: 'absolute', top: 10, right: 10 },
  title: { paddingRight: 14 },
  body: { lineHeight: 20 },
  items: { gap: 5 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  flex: { flex: 1 },
  done: { color: colors.textMuted, textDecorationLine: 'line-through' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  tag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(14,42,63,0.07)',
  },
  tagText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textSecondary },
});
