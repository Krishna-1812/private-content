import { useItems } from '@/features/vault/items';

import { NOTE_ITEM_TYPE, normalizeNote, type NoteData, type NoteItem } from './model';

export async function saveNote(data: NoteData, existing?: NoteItem): Promise<NoteItem> {
  const clean = normalizeNote(data);
  return (await useItems
    .getState()
    .put<NoteData>(
      existing ? { ...existing, data: clean } : { type: NOTE_ITEM_TYPE, data: clean },
    )) as NoteItem;
}

export const deleteNote = (n: NoteItem) => useItems.getState().remove(n.id);
export const setNotePinned = (n: NoteItem, pinned: boolean) =>
  useItems.getState().put<NoteData>({ ...n, favorite: pinned });
