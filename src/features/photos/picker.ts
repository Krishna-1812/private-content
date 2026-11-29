import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { withAutoLockSuspended } from '@/features/security/session';

export interface PickedPhoto {
  kind: 'image' | 'video';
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
  durationMs?: number | null;
  source?: 'library' | 'camera';
}

function guessMime(asset: ImagePicker.ImagePickerAsset): string {
  if (asset.mimeType) return asset.mimeType.toLowerCase();
  const ext = (asset.fileName ?? asset.uri).split('.').pop()?.toLowerCase();
  const byExt: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    heic: 'image/heic',
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    m4v: 'video/x-m4v',
    webm: 'video/webm',
    heif: 'image/heif',
    webp: 'image/webp',
    gif: 'image/gif',
  };
  return (ext && byExt[ext]) || (asset.type === 'video' ? 'video/mp4' : 'image/jpeg');
}

/**
 * Opens the system photo picker (no library permission needed). Returns
 * `null` if the person cancelled.
 */
export async function pickPhotos(): Promise<PickedPhoto[] | null> {
  const result = await withAutoLockSuspended(() =>
    ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      // Keep videos exactly as they are (no re-encoding).
      videoExportPreset: ImagePicker.VideoExportPreset.Passthrough,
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
    .filter((a) => a.type !== 'pairedVideo')
    .map((a) => ({
      kind: a.type === 'video' ? ('video' as const) : ('image' as const),
      // The web picker reports seconds; iOS and Android report milliseconds.
      durationMs:
        a.type === 'video' && a.duration ? (Platform.OS === 'web' ? a.duration * 1000 : a.duration) : null,
      source: 'library' as const,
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
