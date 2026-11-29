import { Directory, File, FileMode, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { withAutoLockSuspended } from '@/features/security/session';

import { BACKUP_EXTENSION, type ByteSink, type ByteSource } from './format';

const DIR = 'hush-backup';

/** "My-Wallet-2026-11-29.mywallet" */
export function backupFileName(at: number) {
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `My-Wallet-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.${BACKUP_EXTENSION}`;
}

/** Deletes leftover backup copies in the cache (they're encrypted, but there's no reason to keep them). */
export function sweepBackupFiles() {
  if (Platform.OS === 'web') return;
  try {
    const dir = new Directory(Paths.cache, DIR);
    if (dir.exists) dir.delete();
  } catch {
    // best effort
  }
}

export interface OutgoingBackup {
  sink: ByteSink;
  /** Hands the finished file to the share sheet / browser download. */
  deliver(): Promise<void>;
  discard(): void;
}

/** A place to write a new backup: a cache file on device, memory on web. */
export function startBackupFile(name: string): OutgoingBackup {
  if (Platform.OS === 'web') {
    const parts: Uint8Array[] = [];
    return {
      sink: { write: async (b) => void parts.push(b.slice()) },
      async deliver() {
        const blob = new Blob(parts as BlobPart[], { type: 'application/octet-stream' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      },
      discard: () => void (parts.length = 0),
    };
  }
  sweepBackupFiles();
  const dir = new Directory(Paths.cache, DIR);
  dir.create({ intermediates: true, idempotent: true });
  const file = new File(dir, name);
  file.create();
  const handle = file.open(FileMode.WriteOnly);
  let open = true;
  const close = () => {
    if (open) handle.close();
    open = false;
  };
  return {
    sink: { write: async (b) => handle.writeBytes(b) },
    async deliver() {
      close();
      try {
        await withAutoLockSuspended(() =>
          Sharing.shareAsync(file.uri, {
            mimeType: 'application/octet-stream',
            UTI: 'public.data',
            dialogTitle: name,
          }),
        );
      } finally {
        sweepBackupFiles();
      }
    },
    discard() {
      close();
      sweepBackupFiles();
    },
  };
}

export interface PickedBackup {
  name: string;
  source: ByteSource;
}

function pickOnWeb(): Promise<PickedBackup | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = `.${BACKUP_EXTENSION},.hush,application/octet-stream`;
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      resolve({
        name: f.name,
        source: {
          size: f.size,
          read: async (offset, length) =>
            new Uint8Array(await f.slice(offset, offset + length).arrayBuffer()),
        },
      });
    };
    input.click();
  });
}

/** Lets the person choose a backup file from Files / iCloud Drive / Google Drive / Downloads. */
export async function pickBackupFile(): Promise<PickedBackup | null> {
  if (Platform.OS === 'web') return pickOnWeb();
  const res = await withAutoLockSuspended(() => File.pickFileAsync());
  if (!res || res.canceled || !res.result) return null;
  const file = new File(res.result.uri);
  const handle = file.open(FileMode.ReadOnly);
  return {
    name: res.result.name ?? file.name,
    source: {
      size: handle.size ?? file.size,
      async read(offset, length) {
        handle.offset = offset;
        return handle.readBytes(length);
      },
      close: () => handle.close(),
    },
  };
}
