import * as Sharing from 'expo-sharing';
import { Platform, Share } from 'react-native';

import { withAutoLockSuspended } from '@/features/security/session';

/**
 * Hands decrypted copies to the phone's share sheet. Every copy is a
 * short-lived temp file (see media/tempFiles) that the caller releases as
 * soon as the sheet closes; nothing here keeps anything around.
 */
export interface OutgoingFile {
  uri: string;
  name: string;
  mime: string;
}

export type ShareOutcome = 'shared' | 'downloaded' | 'copied' | 'cancelled';

const UTI: Record<string, string> = {
  'application/pdf': 'com.adobe.pdf',
  'image/jpeg': 'public.jpeg',
  'image/png': 'public.png',
  'image/heic': 'public.heic',
  'video/mp4': 'public.mpeg-4',
  'video/quicktime': 'com.apple.quicktime-movie',
};

const isAbort = (e: unknown) => (e as Error)?.name === 'AbortError';

function download(url: string, name: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
}

async function webShareFiles(files: OutgoingFile[], title?: string): Promise<ShareOutcome> {
  const blobs = await Promise.all(
    files.map(async (f) => new File([await (await fetch(f.uri)).blob()], f.name, { type: f.mime })),
  );
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: blobs })) {
    try {
      await navigator.share({ files: blobs, ...(title ? { title } : {}) });
      return 'shared';
    } catch (e) {
      if (isAbort(e)) return 'cancelled';
    }
  }
  for (const f of files) download(f.uri, f.name);
  return 'downloaded';
}

/**
 * Shares one or more files. Phones open one share sheet per file (the system
 * sheet takes a single file); `onEach` reports which one is up.
 */
export async function shareFiles(
  files: OutgoingFile[],
  opts: { title?: string; onEach?: (index: number) => void } = {},
): Promise<ShareOutcome> {
  if (!files.length) return 'cancelled';
  if (Platform.OS === 'web') return webShareFiles(files, opts.title);
  for (const [i, f] of files.entries()) {
    opts.onEach?.(i);
    await withAutoLockSuspended(() =>
      Sharing.shareAsync(f.uri, {
        mimeType: f.mime,
        dialogTitle: opts.title ?? f.name,
        ...(UTI[f.mime] ? { UTI: UTI[f.mime] } : {}),
      }),
    );
  }
  return 'shared';
}

/** Shares plain text. Browsers without a share sheet copy it instead. */
export async function shareText(text: string, title?: string): Promise<ShareOutcome> {
  if (Platform.OS === 'web') {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text, ...(title ? { title } : {}) });
        return 'shared';
      } catch (e) {
        if (isAbort(e)) return 'cancelled';
      }
    }
    await navigator.clipboard?.writeText(text).catch(() => {});
    return 'copied';
  }
  const r = await withAutoLockSuspended(() => Share.share({ message: text, ...(title ? { title } : {}) }));
  return r.action === Share.dismissedAction ? 'cancelled' : 'shared';
}
