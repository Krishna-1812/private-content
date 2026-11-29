import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform, TurboModuleRegistry } from 'react-native';

import { withAutoLockSuspended } from '@/features/security/session';

import type { AttachmentSource } from './attachments';

/** True when the system document scanner (VisionKit / ML Kit) is in this build. */
export const scannerAvailable = () =>
  Platform.OS !== 'web' && TurboModuleRegistry.get('DocumentScanner') != null;

/**
 * Opens the system document scanner: finds the edges, straightens the page
 * and returns it as base64 — no image file is ever written.
 */
export async function scanPages(maxPages?: number): Promise<AttachmentSource[] | null> {
  if (!scannerAvailable()) return pickImages(maxPages !== 1);
  // Loaded lazily: the module throws on import where the native side is missing.
  type Scanner = typeof import('react-native-document-scanner-plugin');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const scanner = require('react-native-document-scanner-plugin') as Scanner;
  const { default: DocumentScanner, ResponseType } = scanner;
  const res = await withAutoLockSuspended(() =>
    DocumentScanner.scanDocument({
      responseType: ResponseType.Base64,
      croppedImageQuality: 92,
      ...(maxPages ? { maxNumDocuments: maxPages } : {}),
    }),
  );
  const pages = res.scannedImages ?? [];
  if (!pages.length) return null;
  return pages.map((p) => ({
    kind: 'image' as const,
    base64: p.replace(/^data:image\/\w+;base64,/, ''),
    mime: 'image/jpeg',
  }));
}

export async function pickImages(multiple = true): Promise<AttachmentSource[] | null> {
  const result = await withAutoLockSuspended(() =>
    ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: multiple,
      selectionLimit: multiple ? 10 : 1,
      quality: 1,
    }),
  );
  if (result.canceled || !result.assets?.length) return null;
  return result.assets.map((a) => ({
    kind: 'image' as const,
    uri: a.uri,
    mime: (a.mimeType ?? 'image/jpeg').toLowerCase(),
    name: a.fileName ?? null,
  }));
}

/** One photo from the camera: the document scanner when it's in this build, else the camera. */
export async function takePhoto(): Promise<AttachmentSource | null> {
  if (scannerAvailable()) return (await scanPages(1))?.[0] ?? null;
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Allow camera access in Settings to take a photo');
  }
  const result = await withAutoLockSuspended(() =>
    ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 }),
  );
  const a = result.canceled ? null : result.assets?.[0];
  if (!a) return null;
  return { kind: 'image', uri: a.uri, mime: (a.mimeType ?? 'image/jpeg').toLowerCase(), name: a.fileName ?? null };
}

function pickPdfOnWeb(): Promise<AttachmentSource | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/pdf';
    input.onchange = () => {
      const f = input.files?.[0];
      resolve(f ? { kind: 'pdf', uri: URL.createObjectURL(f), name: f.name, size: f.size } : null);
    };
    input.click();
  });
}

/** Picks a PDF from Files. */
export async function pickPdf(): Promise<AttachmentSource | null> {
  if (Platform.OS === 'web') return pickPdfOnWeb();
  const res = await withAutoLockSuspended(() => File.pickFileAsync({ mimeTypes: ['application/pdf'] }));
  if (!res || res.canceled || !res.result) return null;
  return { kind: 'pdf', uri: res.result.uri, name: res.result.name, size: res.result.size };
}
