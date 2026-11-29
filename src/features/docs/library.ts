import { getMediaStore } from '@/features/media/mediaStore';
import { currentVaultId } from '@/features/photos/library';
import { isPhotoItem, photoFiles } from '@/features/photos/model';
import { forgetPhoto } from '@/features/photos/photoCache';
import { useImport } from '@/features/photos/importer';
import { useItems } from '@/features/vault/items';

import { attachmentFiles, removeAttachmentFiles } from './attachments';
import { DOC_ITEM_TYPE, isDocItem, normalizeDoc, type DocData, type DocItem } from './model';

/** Saves a document; files of attachments that were removed are erased. */
export async function saveDoc(draft: DocData, existing?: DocItem): Promise<DocItem> {
  const data = normalizeDoc(draft);
  const saved = (await useItems
    .getState()
    .put<DocData>(existing ? { ...existing, data } : { type: DOC_ITEM_TYPE, data })) as DocItem;
  if (existing) {
    const keep = new Set(data.attachments.map((a) => a.id));
    const gone = existing.data.attachments.filter((a) => !keep.has(a.id));
    gone.forEach((a) => forgetPhoto(`att-${a.id}`));
    await removeAttachmentFiles(gone);
  }
  return saved;
}

export async function deleteDoc(doc: DocItem) {
  await useItems.getState().remove(doc.id);
  doc.data.attachments.forEach((a) => forgetPhoto(`att-${a.id}`));
  await removeAttachmentFiles(doc.data.attachments);
}

export const setDocFavorite = (doc: DocItem, favorite: boolean) =>
  useItems.getState().put<DocData>({ ...doc, favorite });

/**
 * Erases encrypted files no item refers to any more (e.g. attachments added
 * to a document that was never saved, or an import cut short by a crash).
 * Runs once per unlock, never while an import is writing files.
 */
export async function collectOrphanFiles(): Promise<number> {
  if (useImport.getState().phase === 'running') return 0;
  const { items, status } = useItems.getState();
  if (status !== 'ready') return 0;
  const used = new Set<string>();
  for (const item of items) {
    if (isPhotoItem(item)) photoFiles(item.data).forEach((f) => used.add(f));
    else if (isDocItem(item))
      item.data.attachments.forEach((a) => attachmentFiles(a).forEach((f) => used.add(f)));
  }
  // Safety: with no items at all, leave files alone rather than risk a wrong wipe.
  if (used.size === 0) return 0;
  const store = await getMediaStore(currentVaultId());
  const orphans = (await store.list()).filter((f) => !used.has(f));
  for (const f of orphans) await store.remove(f);
  return orphans.length;
}
