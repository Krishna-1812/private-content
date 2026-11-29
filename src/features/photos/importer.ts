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
import { makeVideoPoster } from './videoPoster';

export type ImportPhase = 'idle' | 'running' | 'done';

interface ImportState {
  phase: ImportPhase;
  total: number;
  done: number;
  failed: number;
  /** 0–1 within the item currently being encrypted. */
  current: number;
  /** Thumbnail of the item just secured (for progress UI). */
  preview: string | null;
  imported: string[];
  /** Gallery ids of originals that are now safely in the vault. */
  originals: string[];
  albumId: string | null;
  stopped: 'cancelled' | 'locked' | null;
  /** Starts an import, or adds to the running one (e.g. camera shots). */
  start(picked: PickedPhoto[], albumId: string | null): Promise<void>;
  cancel(): void;
  reset(): void;
}

const signal = { aborted: false };
let queue: { picked: PickedPhoto; albumId: string | null }[] = [];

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

/**
 * Encrypts one picked photo or video (original + viewer copy/poster +
 * thumbnail) and saves its record.
 */
export async function importOne(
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
  const isVideo = picked.kind === 'video';
  try {
    const original = await encryptUri(store, key, picked.uri, (f) => onProgress(f * (isVideo ? 0.85 : 0.7)));
    written.push(original.file);

    // Photos are decoded directly; videos via a still frame.
    let source = picked.uri;
    let posterSize = { width: 0, height: 0 };
    let durationMs = picked.durationMs || null;
    if (isVideo) {
      const poster = await makeVideoPoster(picked.uri, picked.durationMs ?? null);
      temps.push(poster.uri);
      source = poster.uri;
      posterSize = { width: poster.width, height: poster.height };
      durationMs = durationMs || poster.durationMs || null;
    }
    image = await DecodedImage.load(source);
    const width = picked.width || posterSize.width || image.width;
    const height = picked.height || posterSize.height || image.height;
    const originalRef: MediaRef = {
      file: original.file,
      size: original.size,
      width,
      height,
      mime: picked.mime,
    };

    let display = originalRef;
    if (isVideo || needsDisplayCopy(width, height, picked.mime)) {
      const r = await image.render(fitDisplay(image.width, image.height), 0.86);
      temps.push(r.uri);
      const enc = await encryptUri(store, key, r.uri);
      written.push(enc.file);
      deletePlaintext(r.uri);
      display = { file: enc.file, size: enc.size, width: r.width, height: r.height, mime: 'image/jpeg' };
    }
    onProgress(0.9);

    const t = await image.render(fitThumb(image.width, image.height), 0.72, true);
    temps.push(t.uri);
    const thumbBytes = t.base64
      ? b64.decode(t.base64)
      : new Uint8Array(await (await fetch(t.uri)).arrayBuffer());
    const thumbFile = await encryptBytes(store, key, thumbBytes);
    written.push(thumbFile);
    deletePlaintext(t.uri);
    const thumbUri = dataUri('image/jpeg', t.base64 ?? b64.encode(thumbBytes));

    const now = Date.now();
    const data: PhotoData = {
      kind: isVideo ? 'video' : 'image',
      key: b64.encode(key),
      original: originalRef,
      display,
      thumb: {
        file: thumbFile,
        size: thumbBytes.length,
        width: t.width,
        height: t.height,
        mime: 'image/jpeg',
      },
      takenAt: takenAtFromExif(picked.exif, now),
      name: picked.name,
      albumIds: albumId ? [albumId] : [],
      source: picked.source ?? 'library',
      durationMs: isVideo ? durationMs : null,
      trashedAt: null,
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

const IDLE = {
  phase: 'idle' as ImportPhase,
  total: 0,
  done: 0,
  failed: 0,
  current: 0,
  preview: null,
  imported: [],
  originals: [],
  stopped: null,
};

/**
 * Runs imports outside any screen, so they keep going while you navigate.
 * New items (e.g. camera shots) join the running batch. Stops cleanly if
 * cancelled or if the vault locks.
 */
export const useImport = create<ImportState>((set, get) => ({
  ...IDLE,
  albumId: null,

  async start(picked, albumId) {
    if (picked.length === 0) return;
    queue.push(...picked.map((p) => ({ picked: p, albumId })));
    if (get().phase === 'running') {
      set((s) => ({ total: s.total + picked.length }));
      return;
    }
    signal.aborted = false;
    const epoch = useSession.getState().lockEpoch;
    set({ ...IDLE, phase: 'running', total: picked.length, albumId });
    try {
      while (queue.length) {
        const s = useSession.getState();
        if (s.status !== 'unlocked' || s.lockEpoch !== epoch) {
          set({ stopped: 'locked' });
          break;
        }
        if (signal.aborted) {
          set({ stopped: 'cancelled' });
          break;
        }
        const next = queue.shift()!;
        const p = next.picked;
        try {
          const { item, thumbUri } = await importOne(p, next.albumId, (current) => set({ current }));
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
          // The plaintext copy goes as soon as it's handled.
          deletePlaintext(p.uri);
        }
      }
    } finally {
      for (const q of queue) deletePlaintext(q.picked.uri);
      queue = [];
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
    set({ ...IDLE });
  },
}));
