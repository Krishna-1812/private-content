import * as ImagePicker from 'expo-image-picker';

import { withAutoLockSuspended } from '@/features/security/session';

export interface PickedPhoto {
  uri: string;
  width: number;
  height: number;
  mime: string;
  size: number | null;
  name: string | null;
  /** Gallery id, used to offer deleting the original afterwards. */
  assetId: string | null;
  /** Read for the capture date only; never stored. */
  exif: Record<string, unknown> | null;
}

function guessMime(asset: ImagePicker.ImagePickerAsset): string {
  if (asset.mimeType) return asset.mimeType.toLowerCase();
  const ext = (asset.fileName ?? asset.uri).split('.').pop()?.toLowerCase();
  const byExt: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    heic: 'image/heic',
    heif: 'image/heif',
    webp: 'image/webp',
    gif: 'image/gif',
  };
  return (ext && byExt[ext]) || 'image/jpeg';
}

/**
 * Opens the system photo picker (no library permission needed). Returns
 * `null` if the person cancelled.
 */
export async function pickPhotos(): Promise<PickedPhoto[] | null> {
  const result = await withAutoLockSuspended(() =>
    ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 0,
      orderedSelection: true,
      quality: 1,
      exif: true,
      // Keep the original file (e.g. HEIC) instead of a re-encoded copy.
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    }),
  );
  if (result.canceled || !result.assets?.length) return null;
  return result.assets
    .filter((a) => a.type !== 'video')
    .map((a) => ({
      uri: a.uri,
      width: a.width,
      height: a.height,
      mime: guessMime(a),
      size: a.fileSize ?? null,
      name: a.fileName ?? null,
      assetId: a.assetId ?? null,
      exif: (a.exif as Record<string, unknown> | null | undefined) ?? null,
    }));
}
