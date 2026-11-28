import { create } from 'zustand';

import type { AttachmentSource } from './attachments';

/** Hands freshly scanned pages from "Scan a document" to the editor, in memory only. */
interface DraftStore {
  pending: AttachmentSource[] | null;
  set(pages: AttachmentSource[] | null): void;
  take(): AttachmentSource[] | null;
}

export const useDocDraft = create<DraftStore>((set, get) => ({
  pending: null,
  set: (pending) => set({ pending }),
  take() {
    const { pending } = get();
    if (pending) set({ pending: null });
    return pending;
  },
}));
