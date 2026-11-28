import { create } from 'zustand';

import type { ScanResult } from './scanParser';

/** Hands a scan result from the camera screen to the card editor, in memory only. */
interface ScanStore {
  result: ScanResult | null;
  set(result: ScanResult): void;
  take(): ScanResult | null;
}

export const useScanStore = create<ScanStore>((set, get) => ({
  result: null,
  set: (result) => set({ result }),
  take() {
    const { result } = get();
    if (result) set({ result: null });
    return result;
  },
}));
