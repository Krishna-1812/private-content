import { getMediaStore } from '@/features/media/mediaStore';
import { randomBytes, randomId } from '@/features/security/crypto/random';
import { useSession } from '@/features/security/session';
import { useItems } from '@/features/vault/items';

import {
  ALBUM_ITEM_TYPE,
  expiredTrash,
  normalizeAlbumName,
  photoFiles,
  selectAlbums,
  uniqueAlbumName,
  type AlbumData,
  type AlbumItem,
  type AlbumTheme,
  type PhotoData,
  type PhotoItem,
} from './model';
import { forgetPhoto } from './photoCache';

export function currentVaultId(): string {
  const { session, status } = useSession.getState();
  if (!session || status !== 'unlocked') throw new Error('Vault is locked');
  return session.vaultId;
}

export const newFileName = () => randomId();
export const newFileKey = () => randomBytes(32);

/** Removes the encrypted files; tolerant of files that are already gone. */
export async function removeFiles(vaultId: string, files: string[]) {
  const store = await getMediaStore(vaultId);
  await Promise.all(files.map((f) => store.remove(f).catch(() => {})));
}

/** Deletes photos for good: the record first (so they vanish at once), then their files. */
export async function deletePhotos(photos: PhotoItem[]) {
  const vaultId = currentVaultId();
  for (const photo of photos) {
    await useItems.getState().remove(photo.id);
    forgetPhoto(photo.id);
    await removeFiles(vaultId, photoFiles(photo.data));
  }
  // Albums that used one of these as their cover fall back to the newest photo.
  const gone = new Set(photos.map((p) => p.id));
  for (const album of selectAlbums(useItems.getState().items)) {
    if (album.data.coverPhotoId && gone.has(album.data.coverPhotoId)) {
      await useItems.getState().put<AlbumData>({ ...album, data: { ...album.data, coverPhotoId: null } });
    }
  }
}

export function setFavorite(photo: PhotoItem, favorite: boolean) {
  return useItems.getState().put<PhotoData>({ ...photo, favorite });
}

async function patchEach(photos: PhotoItem[], patch: (p: PhotoItem) => PhotoItem | null) {
  for (const p of photos) {
    const next = patch(p);
    if (next) await useItems.getState().put<PhotoData>(next);
  }
}

export const setFavoriteMany = (photos: PhotoItem[], favorite: boolean) =>
  patchEach(photos, (p) => (!!p.favorite === favorite ? null : { ...p, favorite }));

/** Moves items to Trash. They're erased for good after 30 days, or when Trash is emptied. */
export const trashPhotos = (photos: PhotoItem[], now = Date.now()) =>
  patchEach(photos, (p) => ({ ...p, data: { ...p.data, trashedAt: now } }));

export const restorePhotos = (photos: PhotoItem[]) =>
  patchEach(photos, (p) => ({ ...p, data: { ...p.data, trashedAt: null } }));

/** Adds items to an album (they can be in several). */
export const addToAlbum = (photos: PhotoItem[], albumId: string) =>
  patchEach(photos, (p) =>
    p.data.albumIds.includes(albumId)
      ? null
      : { ...p, data: { ...p.data, albumIds: [...p.data.albumIds, albumId] } },
  );

export const removeFromAlbum = (photos: PhotoItem[], albumId: string) =>
  patchEach(photos, (p) =>
    p.data.albumIds.includes(albumId)
      ? { ...p, data: { ...p.data, albumIds: p.data.albumIds.filter((a) => a !== albumId) } }
      : null,
  );

/** Moves items from one album to another. */
export const moveToAlbum = (photos: PhotoItem[], fromAlbumId: string, toAlbumId: string) =>
  patchEach(photos, (p) => {
    const ids = p.data.albumIds.filter((a) => a !== fromAlbumId);
    if (!ids.includes(toAlbumId)) ids.push(toAlbumId);
    return { ...p, data: { ...p.data, albumIds: ids } };
  });

/** Erases items whose 30 days in Trash are up. */
export async function purgeExpiredTrash(now = Date.now()) {
  const expired = expiredTrash(useItems.getState().items, now);
  if (expired.length) await deletePhotos(expired);
  return expired.length;
}

export async function createAlbum(name: string, theme: AlbumTheme): Promise<AlbumItem> {
  const albums = selectAlbums(useItems.getState().items);
  const clean = uniqueAlbumName(normalizeAlbumName(name), albums);
  if (!clean) throw new Error('Album name is empty');
  return (await useItems.getState().put<AlbumData>({
    type: ALBUM_ITEM_TYPE,
    data: { name: clean, theme, coverPhotoId: null },
  })) as AlbumItem;
}

export async function updateAlbum(album: AlbumItem, patch: Partial<AlbumData>): Promise<AlbumItem> {
  const albums = selectAlbums(useItems.getState().items);
  const name =
    patch.name !== undefined
      ? uniqueAlbumName(normalizeAlbumName(patch.name), albums, album.id)
      : album.data.name;
  if (!name) throw new Error('Album name is empty');
  return (await useItems
    .getState()
    .put<AlbumData>({ ...album, data: { ...album.data, ...patch, name } })) as AlbumItem;
}

/** Deletes an album. Its photos stay in your vault (in All Photos). */
export async function deleteAlbum(album: AlbumItem, photos: PhotoItem[]) {
  for (const p of photos) {
    if (!p.data.albumIds.includes(album.id)) continue;
    await useItems.getState().put<PhotoData>({
      ...p,
      data: { ...p.data, albumIds: p.data.albumIds.filter((a) => a !== album.id) },
    });
  }
  await useItems.getState().remove(album.id);
}
