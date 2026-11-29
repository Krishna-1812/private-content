import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { bytesReader, encryptToStore, type SequentialReader } from '@/features/media/fileCrypto';
import { getMediaStore, type MediaStore } from '@/features/media/mediaStore';
import { deletePlaintext, openSource } from '@/features/media/sources';
import { decryptToTempFile } from '@/features/media/tempFiles';
import { b64, wipe } from '@/features/security/crypto/bytes';
import { randomId } from '@/features/security/crypto/random';
import { currentVaultId, newFileKey, newFileName, removeFiles } from '@/features/photos/library';
import type { MediaRef, PhotoItem } from '@/features/photos/model';
import { DecodedImage, fitDisplay, fitThumb, needsDisplayCopy } from '@/features/photos/renditions';

import type { DocAttachment } from './model';

/** Something to attach: a scan (base64, never written to disk), a photo file, or a PDF. */
export type AttachmentSource =
  | { kind: 'image'; base64: string; mime?: string; name?: string | null }
  | { kind: 'image'; uri: string; mime: string; name?: string | null }
  | { kind: 'pdf'; uri: string; name: string | null; size?: number | null };

async function encrypt(store: MediaStore, key: Uint8Array, source: SequentialReader) {
  const file = newFileName();
  const { size } = await encryptToStore({ store, name: file, fileId: file, key, source });
  return { file, size };
}

/** Encrypts an attachment (original + viewer copy + thumbnail for images). */
export async function encryptAttachment(
  src: AttachmentSource,
  side: DocAttachment['side'],
): Promise<DocAttachment> {
  const vaultId = currentVaultId();
  const store = await getMediaStore(vaultId);
  const key = newFileKey();
  const written: string[] = [];
  const temps: string[] = [];
  let image: DecodedImage | null = null;
  try {
    if (src.kind === 'pdf') {
      const enc = await encrypt(store, key, await openSource(src.uri));
      written.push(enc.file);
      return {
        id: randomId(),
        kind: 'pdf',
        side: 'page',
        key: b64.encode(key),
        original: { file: enc.file, size: enc.size, width: 0, height: 0, mime: 'application/pdf' },
        display: null,
        thumb: null,
        name: src.name,
        addedAt: Date.now(),
      };
    }

    const mime = (src.mime ?? 'image/jpeg').toLowerCase();
    const fromScan = 'base64' in src;
    const source = fromScan ? bytesReader(b64.decode(src.base64)) : await openSource(src.uri);
    const original = await encrypt(store, key, source);
    written.push(original.file);

    image = await DecodedImage.load(fromScan ? `data:${mime};base64,${src.base64}` : src.uri);
    const originalRef: MediaRef = {
      file: original.file,
      size: original.size,
      width: image.width,
      height: image.height,
      mime,
    };
    let display = originalRef;
    if (needsDisplayCopy(image.width, image.height, mime)) {
      const r = await image.render(fitDisplay(image.width, image.height), 0.88);
      temps.push(r.uri);
      const enc = await encrypt(store, key, await openSource(r.uri));
      written.push(enc.file);
      display = { file: enc.file, size: enc.size, width: r.width, height: r.height, mime: 'image/jpeg' };
    }
    const t = await image.render(fitThumb(image.width, image.height), 0.75, true);
    temps.push(t.uri);
    const thumbBytes = t.base64
      ? b64.decode(t.base64)
      : new Uint8Array(await (await fetch(t.uri)).arrayBuffer());
    const thumb = await encrypt(store, key, bytesReader(thumbBytes));
    written.push(thumb.file);

    return {
      id: randomId(),
      kind: 'image',
      side,
      key: b64.encode(key),
      original: originalRef,
      display,
      thumb: {
        file: thumb.file,
        size: thumbBytes.length,
        width: t.width,
        height: t.height,
        mime: 'image/jpeg',
      },
      name: src.name ?? null,
      addedAt: Date.now(),
    };
  } catch (e) {
    await removeFiles(vaultId, written);
    throw e;
  } finally {
    image?.release();
    for (const uri of temps) deletePlaintext(uri);
    if (!('base64' in src)) deletePlaintext(src.uri);
    wipe(key);
  }
}

export const attachmentFiles = (a: DocAttachment) => [
  ...new Set([a.original.file, a.display?.file, a.thumb?.file].filter((f): f is string => !!f)),
];

export async function removeAttachmentFiles(attachments: DocAttachment[]) {
  if (!attachments.length) return;
  await removeFiles(currentVaultId(), attachments.flatMap(attachmentFiles));
}

/** Lets photo components (thumbnails, zoomable viewer) show an image attachment. */
export function attachmentAsPhoto(a: DocAttachment): PhotoItem {
  return {
    id: `att-${a.id}`,
    type: 'photo',
    createdAt: a.addedAt,
    updatedAt: a.addedAt,
    data: {
      kind: 'image',
      key: a.key,
      original: a.original,
      display: a.display ?? a.original,
      thumb: a.thumb ?? a.display ?? a.original,
      takenAt: a.addedAt,
      name: a.name,
      albumIds: [],
      source: 'files',
    },
  };
}

/**
 * Opens a PDF in the system viewer (Quick Look on iPhone). It needs a real
 * file, so a decrypted copy is made in My Wallet's private cache; the caller
 * releases it when the screen closes, and it's wiped on lock regardless.
 */
export async function openPdf(a: DocAttachment): Promise<string> {
  const uri = await decryptToTempFile({
    store: await getMediaStore(currentVaultId()),
    name: a.original.file,
    fileId: a.original.file,
    key: b64.decode(a.key),
    fileName: a.name && /\.pdf$/i.test(a.name) ? a.name : `${a.name ?? 'Document'}.pdf`,
    mime: 'application/pdf',
  });
  if (Platform.OS === 'web') {
    window.open(uri, '_blank', 'noopener');
  } else {
    await new File(uri).preview();
  }
  return uri;
}
