import { create } from 'zustand';

/**
 * Hands the card picked on the design screen back to the card editor, in
 * memory only. `null` means "no specific card".
 */
interface DesignPick {
  picked: string | null | undefined;
  set(id: string | null): void;
  take(): string | null | undefined;
}

export const useDesignPick = create<DesignPick>((set, get) => ({
  picked: undefined,
  set: (picked) => set({ picked }),
  take() {
    const { picked } = get();
    if (picked !== undefined) set({ picked: undefined });
    return picked;
  },
}));
