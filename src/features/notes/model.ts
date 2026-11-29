import type { VaultItem } from '@/features/vault/repository';

export const NOTE_ITEM_TYPE = 'note';

export const NOTE_THEMES = {
  paper: ['#FBFAF7', '#FBFAF7'],
  butter: ['#F3EBD3', '#F3EBD3'],
  peach: ['#F2E3D6', '#F2E3D6'],
  rose: ['#F0E0DF', '#F0E0DF'],
  lilac: ['#E8E2EB', '#E8E2EB'],
  sky: ['#E1E6EC', '#E1E6EC'],
  mint: ['#E1EAE1', '#E1EAE1'],
} as const satisfies Record<string, readonly [string, string]>;
export type NoteTheme = keyof typeof NOTE_THEMES;
export const NOTE_THEME_NAMES = Object.keys(NOTE_THEMES) as NoteTheme[];

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface NoteData {
  kind: 'text' | 'checklist';
  title: string;
  body: string;
  items: ChecklistItem[];
  theme: NoteTheme;
  tags: string[];
}

export type NoteItem = VaultItem<NoteData>;

export const emptyNote = (kind: NoteData['kind'] = 'text'): NoteData => ({
  kind,
  title: '',
  body: '',
  items: [],
  theme: 'paper',
  tags: [],
});

export function isNoteItem(item: VaultItem): item is NoteItem {
  const d = item.data as NoteData | undefined;
  return item.type === NOTE_ITEM_TYPE && !!d && (d.kind === 'text' || d.kind === 'checklist');
}

/** Pinned (favourite) first, then most recently edited. */
export const selectNotes = (items: VaultItem[]) =>
  items
    .filter(isNoteItem)
    .sort(
      (a, b) =>
        Number(!!b.favorite) - Number(!!a.favorite) || b.updatedAt - a.updatedAt || (a.id < b.id ? -1 : 1),
    );

export const normalizeTag = (t: string) =>
  t.trim().replace(/^#+/, '').replace(/\s+/g, '-').toLowerCase().slice(0, 24);

/** "#travel, Work  ideas" → ["travel", "work-ideas"]. */
export function parseTags(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/[,\n]+/)
        .map(normalizeTag)
        .filter(Boolean),
    ),
  ];
}

export function allTags(notes: NoteItem[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const n of notes) for (const t of n.data.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function isEmptyNote(d: NoteData): boolean {
  return !d.title.trim() && !d.body.trim() && !d.items.some((i) => i.text.trim());
}

export function normalizeNote(d: NoteData): NoteData {
  return {
    ...d,
    title: d.title.trim(),
    body: d.kind === 'text' ? d.body.replace(/\s+$/, '') : d.body,
    items: d.items.filter((i) => i.text.trim()).map((i) => ({ ...i, text: i.text.trim() })),
    tags: [...new Set(d.tags.map(normalizeTag).filter(Boolean))],
  };
}

/** First lines for the card preview. */
export function notePreview(d: NoteData, max = 160): string {
  if (d.kind === 'checklist')
    return d.items
      .slice(0, 5)
      .map((i) => `${i.done ? '☑' : '☐'} ${i.text}`)
      .join('\n');
  return d.body.length > max ? `${d.body.slice(0, max).trimEnd()}…` : d.body;
}

export const checklistProgress = (d: NoteData) => ({
  done: d.items.filter((i) => i.done).length,
  total: d.items.length,
});

/** Turning a text note into a checklist (and back) keeps every line. */
export function convertNote(d: NoteData, to: NoteData['kind'], newId: () => string): NoteData {
  if (d.kind === to) return d;
  if (to === 'checklist') {
    const items = d.body
      .split('\n')
      .map((l) => l.replace(/^\s*(?:[-*•]|\[[ xX]?\]|☐|☑)\s*/, '').trim())
      .filter(Boolean)
      .map((text) => ({ id: newId(), text, done: false }));
    return { ...d, kind: 'checklist', items, body: '' };
  }
  return {
    ...d,
    kind: 'text',
    body: d.items.map((i) => `${i.done ? '☑' : '☐'} ${i.text}`).join('\n'),
    items: [],
  };
}
