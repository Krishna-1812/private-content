import { create } from 'zustand';

import { bytesReader, encryptToStore } from '@/features/media/fileCrypto';
import { getMediaStore, type MediaStore } from '@/features/media/mediaStore';
import { deletePlaintext, openSource, sweepPlaintextCaches } from '@/features/media/sources';
import { b64, wipe } from '@/features/security/crypto/bytes';
import { useSession } from '@/features/security/session';
import { useItems } from '@/features/vault/items';

import { currentVaultId, newFileKey, newFileName, removeFiles } from './library';
import { PHOTO_ITEM_TYPE, takenAtFromExif, type MediaRef, type PhotoData, type PhotoItem } from './model';
import { dataUri, primePhotoUri } from './photoCache';
import type { PickedPhoto } from './picker';
import { DecodedImage, fitDisplay, fitThumb, needsDisplayCopy } from './renditions';

export type ImportPhase = 'idle' | 'running' | 'done';

interface ImportState {
  phase: ImportPhase;
  total: number;
  done: number;
  failed: number;
  /** 0–1 within the photo currently being encrypted. */
  current: number;
  /** Thumbnail of the photo just secured (for the progress screen). */
  preview: string | null;
  imported: string[];
  /** Gallery ids of originals that are now safely in the vault. */
  originals: string[];
  albumId: string | null;
  stopped: 'cancelled' | 'locked' | null;
  start(picked: PickedPhoto[], albumId: string | null): Promise<void>;
  cancel(): void;
  reset(): void;
}

const signal = { aborted: false };

async function encryptBytes(store: MediaStore, key: Uint8Array, bytes: Uint8Array): Promise<string> {
  const file = newFileName();
  await encryptToStore({ store, name: file, fileId: file, key, source: bytesReader(bytes), signal });
  return file;
}

async function encryptUri(
  store: MediaStore,
  key: Uint8Array,
  uri: string,
  onProgress?: (fraction: number) => void,
): Promise<{ file: string; size: number }> {
  const file = newFileName();
  const { size } = await encryptToStore({
    store,
    name: file,
    fileId: file,
    key,
    source: await openSource(uri),
    signal,
    onProgress: (doneBytes, total) => total && onProgress?.(doneBytes / total),
  });
  return { file, size };
}

/** Encrypts one picked photo (original + viewer copy + thumbnail) and saves its record. */
async function importOne(
  picked: PickedPhoto,
  albumId: string | null,
  onProgress: (fraction: number) => void,
): Promise<{ item: PhotoItem; thumbUri: string }> {
  const vaultId = currentVaultId();
  const store = await getMediaStore(vaultId);
  const key = newFileKey();
  const written: string[] = [];
  const temps: string[] = [];
  let image: DecodedImage | null = null;
  try {
    const original = await encryptUri(store, key, picked.uri, (f) => onProgress(f * 0.7));
    written.push(original.file);

    image = await DecodedImage.load(picked.uri);
    const width = picked.width || image.width;
    const height = picked.height || image.height;
    const originalRef: MediaRef = { file: original.file, size: original.size, width, height, mime: picked.mime };

    let display = originalRef;
    if (needsDisplayCopy(width, height, picked.mime)) {
      const r = await image.render(fitDisplay(image.width, image.height), 0.86);
      temps.push(r.uri);
      const enc = await encryptUri(store, key, r.uri);
      written.push(enc.file);
      deletePlaintext(r.uri);
      display = { file: enc.file, size: enc.size, width: r.width, height: r.height, mime: 'image/jpeg' };
    }
    onProgress(0.85);

    const t = await image.render(fitThumb(image.width, image.height), 0.72, true);
    temps.push(t.uri);
    const thumbBytes = t.base64 ? b64.decode(t.base64) : new Uint8Array(await (await fetch(t.uri)).arrayBuffer());
    const thumbFile = await encryptBytes(store, key, thumbBytes);
    written.push(thumbFile);
    deletePlaintext(t.uri);
    const thumbUri = dataUri('image/jpeg', t.base64 ?? b64.encode(thumbBytes));

    const now = Date.now();
    const data: PhotoData = {
      kind: 'image',
      key: b64.encode(key),
      original: originalRef,
      display,
      thumb: { file: thumbFile, size: thumbBytes.length, width: t.width, height: t.height, mime: 'image/jpeg' },
      takenAt: takenAtFromExif(picked.exif, now),
      name: picked.name,
      albumIds: albumId ? [albumId] : [],
      source: 'library',
    };
    const item = (await useItems.getState().put<PhotoData>({ type: PHOTO_ITEM_TYPE, data })) as PhotoItem;
    onProgress(1);
    return { item, thumbUri };
  } catch (e) {
    await removeFiles(vaultId, written);
    throw e;
  } finally {
    image?.release();
    for (const uri of temps) deletePlaintext(uri);
    wipe(key);
  }
}

/**
 * Runs an import outside any screen, so it keeps going while you navigate.
 * Stops cleanly if cancelled or if the vault locks.
 */
export const useImport = create<ImportState>((set, get) => ({
  phase: 'idle',
  total: 0,
  done: 0,
  failed: 0,
  current: 0,
  preview: null,
  imported: [],
  originals: [],
  albumId: null,
  stopped: null,

  async start(picked, albumId) {
    if (get().phase === 'running') return;
    signal.aborted = false;
    const epoch = useSession.getState().lockEpoch;
    set({
      phase: 'running',
      total: picked.length,
      done: 0,
      failed: 0,
      current: 0,
      preview: null,
      imported: [],
      originals: [],
      albumId,
      stopped: null,
    });
    try {
      for (const p of picked) {
        const s = useSession.getState();
        if (s.status !== 'unlocked' || s.lockEpoch !== epoch) {
          set({ stopped: 'locked' });
          break;
        }
        if (signal.aborted) {
          set({ stopped: 'cancelled' });
          break;
        }
        try {
          const { item, thumbUri } = await importOne(p, albumId, (current) => set({ current }));
          primePhotoUri(item.id, 'thumb', thumbUri);
          set((st) => ({
            done: st.done + 1,
            current: 0,
            preview: thumbUri,
            imported: [...st.imported, item.id],
            originals: p.assetId ? [...st.originals, p.assetId] : st.originals,
          }));
        } catch {
          if (signal.aborted) {
            set({ stopped: 'cancelled' });
            break;
          }
          if (useSession.getState().status !== 'unlocked') {
            set({ stopped: 'locked' });
            break;
          }
          set((st) => ({ failed: st.failed + 1, current: 0 }));
        } finally {
          // The picker's plaintext copy goes as soon as it's handled.
          deletePlaintext(p.uri);
        }
      }
    } finally {
      for (const p of picked) deletePlaintext(p.uri);
      sweepPlaintextCaches();
      set({ phase: 'done', current: 0 });
    }
  },

  cancel() {
    signal.aborted = true;
  },

  reset() {
    if (get().phase === 'running') return;
    set({ phase: 'idle', total: 0, done: 0, failed: 0, current: 0, preview: null, imported: [], originals: [], stopped: null });
  },
}));
