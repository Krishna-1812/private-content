import type { VaultItem } from '@/features/vault/repository';

import {
  expiredTrash,
  exportName,
  extensionFor,
  formatBytes,
  formatDuration,
  libraryStats,
  selectTrash,
  trashDaysLeft,
  groupByMonth,
  isPhotoItem,
  parseExifDate,
  photoFiles,
  photosIn,
  selectAlbums,
  selectPhotos,
  takenAtFromExif,
  totalPhotoBytes,
  uniqueAlbumName,
  type AlbumItem,
  type MediaRef,
  type PhotoData,
  type PhotoItem,
} from '../model';
import { fitDisplay, fitThumb, needsDisplayCopy } from '../renditions';

const ref = (file: string, size = 100): MediaRef => ({
  file,
  size,
  width: 10,
  height: 10,
  mime: 'image/jpeg',
});

const photo = (id: string, takenAt: number, extra: Partial<PhotoData> = {}, favorite = false): PhotoItem => ({
  id,
  type: 'photo',
  favorite,
  createdAt: 1,
  updatedAt: 1,
  data: {
    kind: 'image',
    key: 'k',
    original: ref(`${id}o`, 1000),
    display: ref(`${id}o`, 1000),
    thumb: ref(`${id}t`, 50),
    takenAt,
    name: null,
    albumIds: [],
    source: 'library',
    ...extra,
  },
});

const album = (id: string, name: string, createdAt = 1): AlbumItem => ({
  id,
  type: 'album',
  createdAt,
  updatedAt: createdAt,
  data: { name, theme: 'lilac', coverPhotoId: null },
});

describe('photo model', () => {
  it('selects photos newest first and ignores other items', () => {
    const items: VaultItem[] = [
      photo('a', 100),
      photo('b', 300),
      { id: 'c', type: 'card', createdAt: 1, updatedAt: 1, data: {} },
      { id: 'd', type: 'photo', createdAt: 1, updatedAt: 1, data: { nope: true } },
    ];
    expect(selectPhotos(items).map((p) => p.id)).toEqual(['b', 'a']);
    expect(isPhotoItem(items[3]!)).toBe(false);
  });

  it('filters smart and real albums', () => {
    const all = selectPhotos([photo('a', 1, { albumIds: ['x'] }), photo('b', 2, {}, true)]);
    expect(photosIn('all', all)).toHaveLength(2);
    expect(photosIn('favorites', all).map((p) => p.id)).toEqual(['b']);
    expect(photosIn('x', all).map((p) => p.id)).toEqual(['a']);
  });

  it('keeps album names unique', () => {
    const albums = selectAlbums([album('1', 'Trips'), album('2', 'Trips 2', 2)]);
    expect(uniqueAlbumName('trips', albums)).toBe('trips 3');
    expect(uniqueAlbumName('Trips', albums, '1')).toBe('Trips');
    expect(uniqueAlbumName('Family', albums)).toBe('Family');
  });

  it('groups by month', () => {
    const sorted = selectPhotos([
      photo('a', new Date(2026, 10, 3).getTime()),
      photo('b', new Date(2026, 10, 20).getTime()),
      photo('c', new Date(2026, 8, 1).getTime()),
    ]);
    expect(groupByMonth(sorted).map((g) => [g.month, g.photos.map((p) => p.id)])).toEqual([
      [10, ['b', 'a']],
      [8, ['c']],
    ]);
  });

  it('counts shared rendition files once', () => {
    const p = photo('a', 1);
    expect(photoFiles(p.data)).toEqual(['ao', 'at']);
    expect(totalPhotoBytes([p])).toBe(1050);
    expect(formatBytes(1050)).toBe('1 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
    expect(formatBytes(300)).toBe('300 B');
  });

  it('reads the capture date from EXIF, ignoring garbage and the future', () => {
    expect(parseExifDate('2024:05:01 12:34:56')).toBe(new Date(2024, 4, 1, 12, 34, 56).getTime());
    expect(parseExifDate('0000:00:00 00:00:00')).toBeNull();
    expect(parseExifDate(42)).toBeNull();
    const now = new Date(2026, 0, 1).getTime();
    expect(takenAtFromExif({ '{Exif}': { DateTimeOriginal: '2020:01:02 03:04:05' } }, now)).toBe(
      new Date(2020, 0, 2, 3, 4, 5).getTime(),
    );
    expect(takenAtFromExif({ DateTimeOriginal: '2099:01:01 00:00:00' }, now)).toBe(now);
    expect(takenAtFromExif(null, now)).toBe(now);
  });
});

describe('renditions', () => {
  it('sizes thumbnails by the short edge without upscaling', () => {
    expect(fitThumb(4032, 3024)).toEqual({ width: 480, height: 360 });
    expect(fitThumb(200, 100)).toEqual({ width: 200, height: 100 });
    // Panoramas are capped on the long edge.
    expect(fitThumb(12000, 2000).width).toBe(1080);
  });

  it('makes a viewer copy only when needed', () => {
    expect(needsDisplayCopy(4032, 3024, 'image/jpeg')).toBe(true);
    expect(needsDisplayCopy(1200, 900, 'image/jpeg')).toBe(false);
    expect(needsDisplayCopy(1200, 900, 'image/heic')).toBe(true);
    expect(fitDisplay(4032, 3024)).toEqual({ width: 2560, height: 1920 });
  });
});

describe('trash, videos and stats', () => {
  const DAY = 24 * 3600 * 1000;
  const now = new Date(2026, 10, 28, 12).getTime();

  it('keeps trashed items out of the library and counts down 30 days', () => {
    const items = [
      photo('a', 1),
      photo('b', 2, { trashedAt: now - 3 * DAY }),
      photo('c', 3, { trashedAt: now - 31 * DAY }),
    ];
    expect(selectPhotos(items).map((p) => p.id)).toEqual(['a']);
    expect(selectTrash(items).map((p) => p.id)).toEqual(['b', 'c']);
    expect(trashDaysLeft(now - 3 * DAY, now)).toBe(27);
    expect(trashDaysLeft(now - 31 * DAY, now)).toBe(0);
    expect(expiredTrash(items, now).map((p) => p.id)).toEqual(['c']);
  });

  it('has a Videos smart album and library stats', () => {
    const items = [
      photo('a', 1),
      photo('v', 2, {
        kind: 'video',
        original: ref('vo', 5000),
        display: ref('vd', 200),
        durationMs: 12_000,
      }),
      photo('t', 3, { trashedAt: now }),
    ];
    expect(photosIn('videos', selectPhotos(items)).map((p) => p.id)).toEqual(['v']);
    const s = libraryStats(items);
    expect(s.photos).toEqual({ count: 1, bytes: 1050 });
    expect(s.videos).toEqual({ count: 1, bytes: 5250 });
    expect(s.trash.count).toBe(1);
    expect(s.total).toBe(1050 + 5250 + 1050);
  });

  it('formats durations and export names', () => {
    expect(formatDuration(72_000)).toBe('1:12');
    expect(formatDuration(3_723_000)).toBe('1:02:03');
    expect(formatDuration(null)).toBe('0:00');
    const base = photo('a', new Date(2026, 0, 2, 3, 4, 5).getTime()).data;
    expect(exportName({ ...base, name: 'IMG_1.HEIC' })).toBe('IMG_1.HEIC');
    expect(exportName({ ...base, name: '../../etc/passwd' })).toBe('etcpasswd.jpg');
    expect(exportName(base)).toBe('MyWallet-20260102-030405.jpg');
    expect(extensionFor('video/quicktime')).toBe('mov');
  });
});
