import { router } from 'expo-router';

import { toast } from '@/components/ui/Toast';

import { useImport } from './importer';
import { pickPhotos } from './picker';

/** Opens the photo picker, then encrypts the chosen photos with a progress screen. */
export async function startPhotoImport(albumId: string | null = null) {
  if (useImport.getState().phase === 'running') {
    router.push('/photos/import');
    return;
  }
  let picked;
  try {
    picked = await pickPhotos();
  } catch (e) {
    toast(e instanceof Error ? e.message : String(e));
    return;
  }
  if (!picked?.length) return;
  void useImport.getState().start(picked, albumId);
  router.push('/photos/import');
}
