import { Download, Share2, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { ConfirmDialog, toast } from '@/components/ui';
import { saveToLibrary } from '@/features/photos/export';
import { sharePhotos } from '@/features/share/files';
import { logActivity } from '@/features/security/activity';
import {
  addToAlbum,
  createAlbum,
  deletePhotos,
  moveToAlbum,
  removeFromAlbum,
  restorePhotos,
  setFavoriteMany,
  trashPhotos,
} from '@/features/photos/library';
import { isSmartAlbum, type AlbumItem, type PhotoItem } from '@/features/photos/model';

import { AlbumPickerSheet } from './AlbumPickerSheet';

type Pending =
  | { kind: 'trash' | 'erase' | 'save' | 'share'; photos: PhotoItem[] }
  | { kind: 'album'; photos: PhotoItem[]; mode: 'add' | 'move' }
  | null;

export type MediaAction = 'trash' | 'erase' | 'restore' | 'save' | 'share' | 'album' | 'favorite';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Every action on selected photos/videos, with its confirmations and sheets.
 * Render `element` once; call the functions from buttons.
 */
export function useMediaActions(albumId: string, onDone?: (action: MediaAction) => void) {
  const { t } = useTranslation();
  const [pending, setPending] = useState<Pending>(null);
  const [working, setWorking] = useState(false);
  const realAlbum = !isSmartAlbum(albumId) ? albumId : null;

  const finish = (action: MediaAction) => {
    setPending(null);
    setWorking(false);
    onDone?.(action);
  };

  const run = async (action: MediaAction, fn: () => Promise<void>) => {
    setWorking(true);
    try {
      await fn();
      finish(action);
    } catch (e) {
      setWorking(false);
      toast(message(e));
    }
  };

  const favorite = (photos: PhotoItem[]) => {
    const makeFav = !photos.every((p) => p.favorite);
    void run('favorite', () => setFavoriteMany(photos, makeFav));
  };

  const restore = (photos: PhotoItem[]) =>
    void run('restore', async () => {
      await restorePhotos(photos);
      toast(t('photos.trash.restored', { count: photos.length }));
    });

  const pickAlbum = async (target: AlbumItem) => {
    if (pending?.kind !== 'album') return;
    const { photos, mode } = pending;
    await run('album', async () => {
      if (mode === 'move' && realAlbum) await moveToAlbum(photos, realAlbum, target.id);
      else await addToAlbum(photos, target.id);
      toast(
        t(mode === 'move' ? 'photos.pickAlbum.moved' : 'photos.pickAlbum.added', {
          count: photos.length,
          name: target.data.name,
        }),
      );
    });
  };

  const confirmProps = (() => {
    const n = pending?.photos.length ?? 0;
    switch (pending?.kind) {
      case 'trash':
        return {
          title: t('photos.trash.trashTitle', { count: n }),
          body: t('photos.trash.trashBody'),
          confirmLabel: t('photos.select.delete'),
          icon: Trash2,
          destructive: true,
          onConfirm: () =>
            void run('trash', async () => {
              await trashPhotos(pending.photos);
              toast(t('photos.trash.moved', { count: n }));
            }),
        };
      case 'erase':
        return {
          title: t('photos.trash.deleteTitle', { count: n }),
          body: t('photos.trash.deleteBody'),
          confirmLabel: t('photos.select.deleteForever'),
          icon: Trash2,
          destructive: true,
          onConfirm: () =>
            void run('erase', async () => {
              await deletePhotos(pending.photos);
              toast(t('photos.trash.erased', { count: n }));
            }),
        };
      case 'save':
        return {
          title: t('photos.exporting.title', { count: n }),
          body: t('photos.exporting.body'),
          confirmLabel:
            Platform.OS === 'web' ? t('photos.exporting.confirmDownload') : t('photos.exporting.confirmSave'),
          icon: Download,
          gradient: 'sky' as const,
          onConfirm: () =>
            void run('save', async () => {
              const r = await saveToLibrary(pending.photos);
              void logActivity('export', String(r.saved));
              if (r.denied) toast(t('photos.exporting.denied'));
              else if (r.failed) toast(t('photos.exporting.failed', { count: r.failed }));
              else
                toast(
                  Platform.OS === 'web'
                    ? t('photos.exporting.downloaded')
                    : t('photos.exporting.saved', { count: r.saved }),
                );
            }),
        };
      case 'share':
        return {
          title: t('photos.exporting.shareTitle', { count: n }),
          body: n > 1 ? t('photos.exporting.shareBodyMany') : t('photos.exporting.shareBody'),
          confirmLabel: t('photos.exporting.confirmShare'),
          icon: Share2,
          gradient: 'sky' as const,
          onConfirm: () =>
            void run('share', async () => {
              const outcome = await sharePhotos(pending.photos);
              if (outcome === 'downloaded') toast(t('photos.exporting.downloaded'));
              if (outcome !== 'cancelled') void logActivity('export', String(n));
            }),
        };
      default:
        return null;
    }
  })();

  const element = (
    <>
      <ConfirmDialog
        visible={!!confirmProps}
        title={confirmProps?.title ?? ''}
        body={confirmProps?.body ?? ''}
        confirmLabel={confirmProps?.confirmLabel ?? ''}
        cancelLabel={t('common.cancel')}
        icon={confirmProps?.icon}
        gradient={confirmProps?.gradient}
        destructive={confirmProps?.destructive}
        loading={working}
        onConfirm={() => confirmProps?.onConfirm()}
        onCancel={() => !working && setPending(null)}
      />
      <AlbumPickerSheet
        visible={pending?.kind === 'album'}
        mode={pending?.kind === 'album' ? pending.mode : 'add'}
        currentAlbumId={realAlbum}
        onClose={() => setPending(null)}
        onPick={(a) => void pickAlbum(a)}
        onCreate={(name) =>
          void (async () => {
            try {
              const album = await createAlbum(name, 'lilac');
              await pickAlbum(album);
            } catch (e) {
              toast(message(e));
            }
          })()
        }
        onRemove={
          realAlbum && pending?.kind === 'album'
            ? () =>
                void run('album', async () => {
                  await removeFromAlbum(pending.photos, realAlbum);
                  toast(t('photos.pickAlbum.removed', { count: pending.photos.length }));
                })
            : undefined
        }
      />
    </>
  );

  return {
    element,
    working,
    favorite,
    restore,
    trash: (photos: PhotoItem[]) => setPending({ kind: 'trash', photos }),
    erase: (photos: PhotoItem[]) => setPending({ kind: 'erase', photos }),
    save: (photos: PhotoItem[]) => setPending({ kind: 'save', photos }),
    share: (photos: PhotoItem[]) => setPending({ kind: 'share', photos }),
    album: (photos: PhotoItem[]) => setPending({ kind: 'album', photos, mode: realAlbum ? 'move' : 'add' }),
  };
}
