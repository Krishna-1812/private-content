import { create } from 'zustand';

/** Passes a generated password back to the editor, in memory only. */
interface Handoff {
  value: string | null;
  set(v: string): void;
  take(): string | null;
}

export const useGeneratedPassword = create<Handoff>((set, get) => ({
  value: null,
  set: (value) => set({ value }),
  take() {
    const { value } = get();
    if (value) set({ value: null });
    return value;
  },
}));
