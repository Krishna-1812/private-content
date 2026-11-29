import { create } from 'zustand';

import type { AttachmentSource } from './attachments';
import type { DocData } from './model';

/**
 * Hands freshly scanned pages from "Scan a document" to the editor, in memory
 * only. Smart scan also hands over the fields the AI read, to check and save.
 */
interface DraftStore {
  pending: AttachmentSource[] | null;
  prefill: DocData | null;
  set(pages: AttachmentSource[] | null, prefill?: DocData | null): void;
  take(): AttachmentSource[] | null;
  /** What's waiting, without clearing it. */
  peek(): { pending: AttachmentSource[] | null; prefill: DocData | null };
}

export const useDocDraft = create<DraftStore>((set, get) => ({
  pending: null,
  prefill: null,
  set: (pending, prefill = null) => set({ pending, prefill }),
  take() {
    const { pending } = get();
    if (pending) set({ pending: null });
    return pending;
  },
  peek() {
    const { pending, prefill } = get();
    return { pending, prefill };
  },
}));
