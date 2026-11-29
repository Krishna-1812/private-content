import { Platform } from 'react-native';

import type { DocAttachment } from '@/features/docs/model';
import { getMediaStore } from '@/features/media/mediaStore';
import { decryptToTempFile, releaseTempFile } from '@/features/media/tempFiles';
import { decryptOriginal } from '@/features/photos/export';
import { currentVaultId } from '@/features/photos/library';
import { exportName, extensionFor, type PhotoItem } from '@/features/photos/model';
import { b64 } from '@/features/security/crypto/bytes';

import { shareFiles, type OutgoingFile, type ShareOutcome } from './out';

type Make = () => Promise<OutgoingFile>;

/**
 * Decrypts and shares files. Phones get one sheet per file, each copy deleted
 * as soon as its sheet closes; browsers get them all at once.
 */
export async function shareDecrypted(
  makers: Make[],
  opts: { title?: string; onEach?: (index: number) => void } = {},
): Promise<ShareOutcome> {
  if (Platform.OS === 'web') {
    const files: OutgoingFile[] = [];
    try {
      for (const make of makers) files.push(await make());
      return await shareFiles(files, { title: opts.title });
    } finally {
      // Give the browser a moment to start any downloads before the URLs go.
      setTimeout(() => files.forEach((f) => releaseTempFile(f.uri)), 4000);
    }
  }
  let outcome: ShareOutcome = 'cancelled';
  for (const [i, make] of makers.entries()) {
    opts.onEach?.(i);
    const file = await make();
    try {
      outcome = await shareFiles([file], { title: opts.title });
    } finally {
      releaseTempFile(file.uri);
    }
  }
  return outcome;
}

/** Private photos and videos, as their original files. */
export function sharePhotos(photos: PhotoItem[], opts: { onEach?: (index: number) => void } = {}) {
  return shareDecrypted(
    photos.map((p) => async () => ({
      uri: await decryptOriginal(p),
      name: exportName(p.data),
      mime: p.data.original.mime,
    })),
    opts,
  );
}

const stem = (s: string) =>
  s
    .replace(/[^\w .()-]/g, '')
    .trim()
    .replace(/\s+/g, '-') || 'Document';

/** A document's scan or PDF, under a readable name ("Passport-Front.jpg"). */
export function attachmentFileName(a: DocAttachment, docTitle: string, label: string): string {
  const ext = a.kind === 'pdf' ? 'pdf' : extensionFor(a.original.mime);
  if (a.name && /\.[a-z0-9]{2,5}$/i.test(a.name)) return a.name;
  return `${stem(docTitle)}-${stem(label)}.${ext}`;
}

/** Shares a document's scans and PDFs as files. */
export async function shareAttachments(
  list: { a: DocAttachment; name: string }[],
  opts: { title?: string; onEach?: (index: number) => void } = {},
) {
  const store = await getMediaStore(currentVaultId());
  return shareDecrypted(
    list.map(({ a, name }) => async () => {
      const mime = a.kind === 'pdf' ? 'application/pdf' : a.original.mime;
      return {
        uri: await decryptToTempFile({
          store,
          name: a.original.file,
          fileId: a.original.file,
          key: b64.decode(a.key),
          fileName: name,
          mime,
        }),
        name,
        mime,
      };
    }),
    opts,
  );
}
