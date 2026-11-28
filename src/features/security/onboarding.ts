import { create } from 'zustand';

import { generateRecoveryPhrase } from './crypto/recovery';

/** Choices collected during onboarding. Nothing is persisted until the vault is created. */
interface OnboardingState {
  pin: string | null;
  words: string[] | null;
  enableBiometrics: boolean;
  setPin(pin: string | null): void;
  ensureWords(): string[];
  setEnableBiometrics(v: boolean): void;
  reset(): void;
}

export const useOnboarding = create<OnboardingState>((set, get) => ({
  pin: null,
  words: null,
  enableBiometrics: false,
  setPin: (pin) => set({ pin }),
  ensureWords() {
    const existing = get().words;
    if (existing) return existing;
    const words = generateRecoveryPhrase();
    set({ words });
    return words;
  },
  setEnableBiometrics: (enableBiometrics) => set({ enableBiometrics }),
  reset: () => set({ pin: null, words: null, enableBiometrics: false }),
}));

export const ONBOARDING_STEPS = 5;
