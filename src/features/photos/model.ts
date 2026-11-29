import type { VaultItem } from '@/features/vault/repository';

export const PHOTO_ITEM_TYPE = 'photo';
export const ALBUM_ITEM_TYPE = 'album';

/** One encrypted file in the media store. */
export interface MediaRef {
  /** File name in the vault's media store (also bound into its encryption). */
  file: string;
  /** Plaintext size in bytes. */
  size: number;
  width: number;
  height: number;
  mime: string;
}

/**
 * A private photo. The record (encrypted with the vault's records key) holds
 * the photo's own random file key, so every photo has its own key.
 */
export interface PhotoData {
  kind: 'image' | 'video';
  /** Base64 per-photo AES-256 key for its files. */
  key: string;
  original: MediaRef;
  /** A screen-sized JPEG for the viewer (same as `original` for small images; a poster frame for videos). */
  display: MediaRef;
  /** A small JPEG for grids. */
  thumb: MediaRef;
  /** When the photo was taken (from EXIF), else when it was imported. */
  takenAt: number;
  name: string | null;
  albumIds: string[];
  source: 'library' | 'camera' | 'files';
  /** Videos only. */
  durationMs?: number | null;
  /** Set while the item is in Trash. */
  trashedAt?: number | null;
}

export type PhotoItem = VaultItem<PhotoData>;

export const ALBUM_THEMES = {
  lilac: ['#C3B5FF', '#7FB8FF'],
  sky: ['#8ED2FF', '#3B98F0'],
  mint: ['#7BEBCB', '#2DC49D'],
  peach: ['#FFD0A8', '#FF9E8A'],
  rose: ['#FFB3C7', '#E97AA8'],
  ocean: ['#7FD9E8', '#3A7BD5'],
  sunset: ['#FFD27A', '#FF7E79'],
  dusk: ['#8E9BFF', '#4B4F9E'],
} as const satisfies Record<string, readonly [string, string]>;

export type AlbumTheme = keyof typeof ALBUM_THEMES;
export const ALBUM_THEME_NAMES = Object.keys(ALBUM_THEMES) as AlbumTheme[];
export const isAlbumTheme = (v: unknown): v is AlbumTheme => typeof v === 'string' && v in ALBUM_THEMES;

export interface AlbumData {
  name: string;
  theme: AlbumTheme;
  /** Chosen cover; falls back to the newest photo. */
  coverPhotoId: string | null;
}

export type AlbumItem = VaultItem<AlbumData>;

/** Built-in views that aren't stored albums. */
export const SMART_ALBUMS = ['all', 'favorites', 'videos', 'trash'] as const;
export type SmartAlbumId = (typeof SMART_ALBUMS)[number];
export const isSmartAlbum = (id: string): id is SmartAlbumId =>
  (SMART_ALBUMS as readonly string[]).includes(id);

export const ALBUM_NAME_MAX = 40;

export function isPhotoItem(item: VaultItem): item is PhotoItem {
  const d = item.data as PhotoData | undefined;
  return item.type === PHOTO_ITEM_TYPE && !!d && typeof d.key === 'string' && !!d.thumb?.file;
}

export function isAlbumItem(item: VaultItem): item is AlbumItem {
  return item.type === ALBUM_ITEM_TYPE && typeof (item.data as AlbumData | undefined)?.name === 'string';
}

/** Newest first (by when taken), stable for equal dates. */
export function sortPhotos(photos: PhotoItem[]): PhotoItem[] {
  return [...photos].sort(
    (a, b) => b.data.takenAt - a.data.takenAt || b.createdAt - a.createdAt || (a.id < b.id ? -1 : 1),
  );
}

export const isTrashed = (p: PhotoItem) => !!p.data.trashedAt;
export const isVideo = (p: PhotoItem) => p.data.kind === 'video';

/** Everything not in Trash, newest first. */
export const selectPhotos = (items: VaultItem[]) =>
  sortPhotos(items.filter((i): i is PhotoItem => isPhotoItem(i) && !isTrashed(i)));

/** Items in Trash, most recently deleted first. */
export const selectTrash = (items: VaultItem[]) =>
  items
    .filter((i): i is PhotoItem => isPhotoItem(i) && isTrashed(i))
    .sort((a, b) => (b.data.trashedAt ?? 0) - (a.data.trashedAt ?? 0) || (a.id < b.id ? -1 : 1));

export const TRASH_DAYS = 30;
const DAY = 24 * 3600 * 1000;

/** Whole days left before an item in Trash is erased (0 = today). */
export function trashDaysLeft(trashedAt: number, now = Date.now()): number {
  return Math.max(0, Math.ceil((trashedAt + TRASH_DAYS * DAY - now) / DAY));
}

export function expiredTrash(items: VaultItem[], now = Date.now()): PhotoItem[] {
  return selectTrash(items).filter((p) => (p.data.trashedAt ?? now) + TRASH_DAYS * DAY <= now);
}

export const selectAlbums = (items: VaultItem[]) =>
  items.filter(isAlbumItem).sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));

/** Photos in an album (or smart album), newest first. `photos` must already be sorted. */
export function photosIn(albumId: string, photos: PhotoItem[]): PhotoItem[] {
  if (albumId === 'all') return photos;
  if (albumId === 'favorites') return photos.filter((p) => p.favorite);
  if (albumId === 'videos') return photos.filter(isVideo);
  return photos.filter((p) => p.data.albumIds.includes(albumId));
}

export function albumCover(album: AlbumItem, inAlbum: PhotoItem[]): PhotoItem | null {
  return inAlbum.find((p) => p.id === album.data.coverPhotoId) ?? inAlbum[0] ?? null;
}

export function normalizeAlbumName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, ALBUM_NAME_MAX);
}

/** "Holiday" → "Holiday 2" if the name is taken (case-insensitive). */
export function uniqueAlbumName(name: string, albums: AlbumItem[], exceptId?: string): string {
  const taken = new Set(albums.filter((a) => a.id !== exceptId).map((a) => a.data.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  for (let n = 2; ; n++) {
    const candidate = `${name} ${n}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

/** Groups photos (sorted newest first) into month sections. */
export function groupByMonth(
  photos: PhotoItem[],
): { key: string; year: number; month: number; photos: PhotoItem[] }[] {
  const out: { key: string; year: number; month: number; photos: PhotoItem[] }[] = [];
  for (const p of photos) {
    const d = new Date(p.data.takenAt);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const last = out[out.length - 1];
    if (last?.key === key) last.photos.push(p);
    else out.push({ key, year: d.getFullYear(), month: d.getMonth(), photos: [p] });
  }
  return out;
}

/** Every encrypted file a photo owns (renditions may share one file). */
export function photoFiles(photo: PhotoData): string[] {
  return [...new Set([photo.original.file, photo.display.file, photo.thumb.file])];
}

/** Total bytes of private photos (plaintext sizes, each file once). */
export function totalPhotoBytes(photos: PhotoItem[]): number {
  let n = 0;
  for (const p of photos) {
    const seen = new Set<string>();
    for (const r of [p.data.original, p.data.display, p.data.thumb]) {
      if (seen.has(r.file)) continue;
      seen.add(r.file);
      n += r.size;
    }
  }
  return n;
}

export interface LibraryStats {
  photos: { count: number; bytes: number };
  videos: { count: number; bytes: number };
  trash: { count: number; bytes: number };
  total: number;
}

export function libraryStats(items: VaultItem[]): LibraryStats {
  const all = items.filter(isPhotoItem);
  const sum = (list: PhotoItem[]) => ({ count: list.length, bytes: totalPhotoBytes(list) });
  const live = all.filter((p) => !isTrashed(p));
  const stats = {
    photos: sum(live.filter((p) => !isVideo(p))),
    videos: sum(live.filter(isVideo)),
    trash: sum(all.filter(isTrashed)),
  };
  return { ...stats, total: stats.photos.bytes + stats.videos.bytes + stats.trash.bytes };
}

/** 72_000 → "1:12", 3_723_000 → "1:02:03". */
export function formatDuration(ms: number | null | undefined): string {
  const total = Math.max(0, Math.round((ms ?? 0) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** A safe file name for exporting, keeping the original name when there is one. */
export function exportName(photo: PhotoData, fallbackStem = 'MyWallet'): string {
  const ext = extensionFor(photo.original.mime);
  const raw = (photo.name ?? '')
    .replace(/[^\w .()-]/g, '')
    .replace(/^[.\s]+/, '')
    .trim();
  if (raw) return /\.[a-z0-9]{2,5}$/i.test(raw) ? raw : `${raw}.${ext}`;
  const d = new Date(photo.takenAt);
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`;
  return `${fallbackStem}-${stamp}.${ext}`;
}

export function extensionFor(mime: string): string {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/heic': 'heic',
    'image/heif': 'heif',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'video/mp4': 'mp4',
    'video/quicktime': 'mov',
    'video/webm': 'webm',
    'video/x-m4v': 'm4v',
  };
  return map[mime.toLowerCase()] ?? (mime.startsWith('video/') ? 'mp4' : 'jpg');
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}

/** EXIF "YYYY:MM:DD HH:MM:SS" (local time) → epoch ms. */
export function parseExifDate(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const m = /^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(value.trim());
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number) as [number, number, number, number, number, number];
  if (y < 1900 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const t = new Date(y, mo - 1, d, h, mi, s).getTime();
  return Number.isFinite(t) ? t : null;
}

export function takenAtFromExif(exif: Record<string, unknown> | null | undefined, fallback: number): number {
  if (!exif) return fallback;
  const nested = (exif['{Exif}'] ?? {}) as Record<string, unknown>;
  const t =
    parseExifDate(exif.DateTimeOriginal) ??
    parseExifDate(nested.DateTimeOriginal) ??
    parseExifDate(exif.DateTimeDigitized) ??
    parseExifDate(exif.DateTime) ??
    parseExifDate(((exif['{TIFF}'] ?? {}) as Record<string, unknown>).DateTime);
  // Ignore nonsense dates in the future.
  return t !== null && t <= fallback + 24 * 3600 * 1000 ? t : fallback;
}
