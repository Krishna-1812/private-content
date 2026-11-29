import { useEffect, useState } from 'react';

import { decryptFromStoreBase64 } from '@/features/media/fileCrypto';
import { getMediaStore } from '@/features/media/mediaStore';
import { b64 } from '@/features/security/crypto/bytes';
import { useSession } from '@/features/security/session';

import type { MediaRef, PhotoItem } from './model';

export type PhotoVariant = 'thumb' | 'display' | 'original';

/**
 * Decrypted images as `data:` URIs, in memory only — never written to disk.
 * A small LRU per variant, wiped the moment the vault locks.
 */
const LIMITS: Record<PhotoVariant, number> = { thumb: 600, display: 7, original: 2 };
const caches: Record<PhotoVariant, Map<string, string>> = {
  thumb: new Map(),
  display: new Map(),
  original: new Map(),
};
const inflight = new Map<string, Promise<string>>();
let generation = 0;

const cacheKey = (id: string, variant: PhotoVariant) => `${variant}:${id}`;

function remember(variant: PhotoVariant, id: string, uri: string) {
  const map = caches[variant];
  map.delete(id);
  map.set(id, uri);
  while (map.size > LIMITS[variant]) map.delete(map.keys().next().value!);
}

export function peekPhotoUri(photo: PhotoItem, variant: PhotoVariant): string | undefined {
  const map = caches[variant];
  const hit = map.get(photo.id);
  if (hit) {
    map.delete(photo.id);
    map.set(photo.id, hit);
  }
  return hit;
}

/** Seeds the cache (e.g. with a thumbnail we just made during import). */
export function primePhotoUri(id: string, variant: PhotoVariant, uri: string) {
  remember(variant, id, uri);
}

// A small queue so a fast scroll doesn't start hundreds of decryptions at once.
const MAX_PARALLEL = 4;
let running = 0;
const waiting: (() => void)[] = [];
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= MAX_PARALLEL) await new Promise<void>((r) => waiting.push(r));
  running++;
  try {
    return await fn();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

export function dataUri(mime: string, base64: string) {
  return `data:${mime};base64,${base64}`;
}

function refFor(photo: PhotoItem, variant: PhotoVariant): MediaRef {
  return photo.data[variant];
}

export function loadPhotoUri(photo: PhotoItem, variant: PhotoVariant): Promise<string> {
  const hit = peekPhotoUri(photo, variant);
  if (hit) return Promise.resolve(hit);
  const k = cacheKey(photo.id, variant);
  const pending = inflight.get(k);
  if (pending) return pending;

  const gen = generation;
  const job = slot(async () => {
    const { session, status } = useSession.getState();
    if (!session || status !== 'unlocked') throw new Error('Vault is locked');
    const ref = refFor(photo, variant);
    const store = await getMediaStore(session.vaultId);
    const base64 = await decryptFromStoreBase64({
      store,
      name: ref.file,
      fileId: ref.file,
      key: b64.decode(photo.data.key),
    });
    const uri = dataUri(ref.mime, base64);
    if (gen === generation) remember(variant, photo.id, uri);
    return uri;
  }).finally(() => inflight.delete(k));
  inflight.set(k, job);
  return job;
}

/** Drops decrypted images: on lock, and when photos are deleted. */
export function forgetPhoto(id: string) {
  for (const map of Object.values(caches)) map.delete(id);
}

export function clearPhotoCache() {
  generation++;
  for (const map of Object.values(caches)) map.clear();
  inflight.clear();
}

/** Decrypts a photo for display. Returns `null` while loading or on failure. */
export function usePhotoUri(
  photo: PhotoItem | undefined,
  variant: PhotoVariant,
): { uri: string | null; failed: boolean } {
  const [state, setState] = useState<{ key: string; uri: string | null; failed: boolean }>({
    key: '',
    uri: null,
    failed: false,
  });
  const key = photo ? `${photo.id}:${variant}:${refFor(photo, variant).file}` : '';
  const cached = photo ? peekPhotoUri(photo, variant) : undefined;

  useEffect(() => {
    if (!photo || cached) return;
    let live = true;
    loadPhotoUri(photo, variant).then(
      (uri) => live && setState({ key, uri, failed: false }),
      () => live && setState({ key, uri: null, failed: true }),
    );
    return () => {
      live = false;
    };
  }, [photo, variant, key, cached]);

  if (cached) return { uri: cached, failed: false };
  return state.key === key ? { uri: state.uri, failed: state.failed } : { uri: null, failed: false };
}

let wired = false;
/** Wipes decrypted images whenever the vault locks. */
export function wirePhotoCacheToSession() {
  if (wired) return;
  wired = true;
  useSession.subscribe((state, prev) => {
    if (state.status !== 'unlocked' || state.lockEpoch !== prev.lockEpoch) clearPhotoCache();
  });
}
